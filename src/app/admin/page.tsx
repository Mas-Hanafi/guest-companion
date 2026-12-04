import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { CheckIcon, CrossIcon, DotIcon, RingIcon, WarnIcon } from '@/components/guest/icons';
import { BrandBar } from '@/components/guest/BrandBar';
import { messages } from '@/i18n/messages';
import { formatWib, parseLogFilter, summarizeForLog } from '@/lib/admin';
import type { MessageKey } from '@/i18n/messages';
import type { Department, Status } from '@/lib/types';
import { requireAdmin } from '@/server/adminSession';
import { getContainer } from '@/server/container';
import { isDemoModeEnabled } from '@/server/demo';

export const metadata: Metadata = {
  title: 'Admin · Log permintaan',
  robots: { index: false, follow: false },
};

const DEPARTMENT_LABEL: Record<Department, string> = { housekeeping: 'Housekeeping', fbs: 'FBS' };
const t = messages.id;

const cell =
  'px-3 py-3 align-top text-base max-sm:block max-sm:py-1 max-sm:before:mr-2 max-sm:before:font-bold max-sm:before:text-ink-soft max-sm:before:content-[attr(data-label)]';

const select =
  'h-12 w-full rounded-xl border border-control-border bg-control px-3 text-base text-ink focus:border-accent';

function StatusMark({ status }: { status: Status }) {
  const Icon = status === 'done' ? CheckIcon : status === 'failed' ? CrossIcon : status === 'accepted' ? DotIcon : RingIcon;
  return (
    <span className={`inline-flex items-center gap-2 ${status === 'failed' ? 'text-madder' : ''}`}>
      <Icon />
      <span>{t[`status_${status}` as MessageKey]}</span>
    </span>
  );
}

async function AdminLog({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const { deps } = getContainer();
  const now = deps.now();
  const filter = parseLogFilter(params, now);
  const items = summarizeForLog(await deps.repo.listForAdmin(filter), now);
  const lateCount = items.filter((i) => i.late).length;
  const days = [1, 7, 30].find((d) => Date.parse(filter.sinceIso) === now.getTime() - d * 86_400_000) ?? 7;
  const demo = isDemoModeEnabled();

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[2rem] font-extrabold leading-tight">Log permintaan</h1>
          <p className="mt-1 text-lg text-ink-soft" role="status">
            {items.length} permintaan · {lateCount} telat
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/admin/qr"
            className="inline-flex min-h-12 items-center rounded-xl border border-control-border bg-control px-4 text-base font-bold"
          >
            Cetak QR
          </Link>
          <form method="post" action="/api/admin/logout">
            <button
              type="submit"
              className="min-h-12 rounded-xl border border-control-border bg-control px-4 text-base font-bold"
            >
              Keluar
            </button>
          </form>
        </div>
      </div>

      <form method="get" className="glass mt-6 grid gap-4 rounded-2xl p-4 sm:grid-cols-4 sm:items-end">
        <label className="flex flex-col gap-1.5 text-base font-bold">
          Departemen
          <select name="department" defaultValue={filter.department ?? ''} className={select}>
            <option value="">Semua</option>
            <option value="housekeeping">Housekeeping</option>
            <option value="fbs">FBS</option>
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-base font-bold">
          Status
          <select name="status" defaultValue={filter.status ?? ''} className={select}>
            <option value="">Semua</option>
            <option value="sent">{t.status_sent}</option>
            <option value="accepted">{t.status_accepted}</option>
            <option value="done">{t.status_done}</option>
            <option value="failed">{t.status_failed}</option>
            <option value="expired">{t.status_expired}</option>
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-base font-bold">
          Rentang
          <select name="days" defaultValue={String(days)} className={select}>
            <option value="1">24 jam terakhir</option>
            <option value="7">7 hari terakhir</option>
            <option value="30">30 hari terakhir</option>
          </select>
        </label>
        <button type="submit" className="btn-primary h-12 rounded-xl font-display text-lg font-bold">
          Terapkan
        </button>
      </form>

      <div className="glass-strong mt-6 overflow-hidden rounded-3xl p-2 sm:p-4">
        {items.length === 0 ? (
          <p className="p-6 text-xl text-ink-soft">Belum ada permintaan pada rentang ini. Coba perluas rentang waktu.</p>
        ) : (
          <table className="w-full border-collapse text-left">
            <thead className="max-sm:sr-only">
              <tr className="text-sm text-ink-soft">
                {[
                  'Waktu (WIB)',
                  'Kamar',
                  'Permintaan',
                  'Departemen',
                  'Status',
                  'Menunggu',
                  'Diterima oleh',
                  'Catatan',
                  ...(demo ? ['Aksi Demo'] : []),
                ].map((h) => (
                  <th key={h} scope="col" className="px-3 py-3 font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map(({ row, waitMin, late }) => (
                <tr key={row.id} className="border-t border-(--divider) max-sm:block max-sm:py-3">
                  <td data-label="Waktu" className={`${cell} whitespace-nowrap tabular-nums`}>
                    {formatWib(row.createdAt)}
                  </td>
                  <td data-label="Kamar" className={`${cell} font-bold`}>
                    {row.roomNumber}
                  </td>
                  <td data-label="Permintaan" className={cell}>
                    {t[`type_${row.type}` as MessageKey]}
                    {row.quantity ? ` ×${row.quantity}` : ''}
                  </td>
                  <td data-label="Departemen" className={cell}>
                    {DEPARTMENT_LABEL[row.department]}
                  </td>
                  <td data-label="Status" className={cell}>
                    <StatusMark status={row.status} />
                  </td>
                  <td data-label="Menunggu" className={`${cell} tabular-nums`}>
                    {waitMin === null ? '—' : `${waitMin} mnt`}
                    {late && (
                      <span className="ml-2 inline-flex items-center gap-1 font-bold text-madder">
                        <WarnIcon />
                        Telat
                      </span>
                    )}
                  </td>
                  <td data-label="Diterima oleh" className={cell}>
                    {row.acceptedBy ?? '—'}
                  </td>
                  <td data-label="Catatan" className={`${cell} max-w-xs break-words`}>
                    {row.note ?? '—'}
                  </td>
                  {demo && (
                    <td data-label="Aksi Demo" className={`${cell} whitespace-nowrap`}>
                      {row.status === 'sent' && (
                        <form method="post" action="/api/admin/demo-action">
                          <input type="hidden" name="id" value={row.id} />
                          <input type="hidden" name="action" value="accept" />
                          <button type="submit" className="btn-primary rounded-lg px-3 py-1.5 text-sm font-bold">
                            Terima
                          </button>
                        </form>
                      )}
                      {row.status === 'accepted' && (
                        <form method="post" action="/api/admin/demo-action">
                          <input type="hidden" name="id" value={row.id} />
                          <input type="hidden" name="action" value="done" />
                          <button
                            type="submit"
                            className="rounded-lg border border-control-border bg-control px-3 py-1.5 text-sm font-bold text-ink"
                          >
                            Selesai
                          </button>
                        </form>
                      )}
                      {row.status !== 'sent' && row.status !== 'accepted' && '—'}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </main>
  );
}

export default function Page({ searchParams }: PageProps<'/admin'>) {
  return (
    <>
      <BrandBar wide />
      <Suspense fallback={<main className="mx-auto max-w-6xl px-4 pt-8 text-xl text-ink-soft">Memuat…</main>}>
        <AdminLog searchParams={searchParams} />
      </Suspense>
    </>
  );
}
