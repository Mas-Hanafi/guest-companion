import type { Metadata } from 'next';
import Link from 'next/link';
import QRCode from 'qrcode';
import { Suspense } from 'react';
import { PrintButton } from '@/components/admin/PrintButton';
import { BrandBar } from '@/components/guest/BrandBar';
import { PROPERTY_NAME } from '@/lib/constants';
import { requireAdmin } from '@/server/adminSession';
import { getContainer } from '@/server/container';

export const metadata: Metadata = {
  title: 'Admin · Cetak QR kamar',
  robots: { index: false, follow: false },
};

async function QrSheet() {
  await requireAdmin();
  const { deps, env } = getContainer();
  const base = env.appBaseUrl.replace(/\/+$/, '');
  const rooms = await deps.repo.listRooms();
  const items = await Promise.all(
    rooms.map(async (room) => ({
      room,
      dataUrl: await QRCode.toDataURL(`${base}/r/${room.qrToken}`, { width: 320, margin: 1, errorCorrectionLevel: 'M' }),
    })),
  );
  const isLocal = /localhost|127\.0\.0\.1/.test(base);

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-8">
      <div className="no-print flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[2rem] font-extrabold leading-tight">Cetak QR kamar</h1>
          <p className="mt-1 text-lg text-ink-soft">{items.length} kamar. Tempel satu QR di tiap kamar.</p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/admin"
            className="inline-flex min-h-12 items-center rounded-xl border border-control-border bg-control px-4 text-base font-bold"
          >
            Kembali ke log
          </Link>
          <PrintButton label="Cetak" />
        </div>
      </div>

      {isLocal && (
        <p role="note" className="no-print glass mt-5 rounded-2xl p-4 text-lg font-semibold text-madder">
          QR ini mengarah ke {base}, alamat lokal. Isi APP_BASE_URL dengan alamat publik sebelum mencetak.
        </p>
      )}

      {items.length === 0 ? (
        <p className="glass-strong mt-6 rounded-3xl p-6 text-xl text-ink-soft">Belum ada kamar. Jalankan skrip seed dulu.</p>
      ) : (
        <ul className="qr-grid mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(({ room, dataUrl }) => (
            <li key={room.id} className="qr-card glass-strong flex flex-col items-center gap-3 rounded-3xl p-6 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={dataUrl} width={240} height={240} alt={`Kode QR kamar ${room.number}`} className="rounded-xl bg-white p-2" />
              <p className="font-display text-3xl font-extrabold">Kamar {room.number}</p>
              <p className="text-base text-ink-soft">
                {PROPERTY_NAME}. Pindai untuk meminta layanan kamar.
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

export default function Page() {
  return (
    <>
      <div className="no-print">
        <BrandBar wide />
      </div>
      <Suspense fallback={<main className="mx-auto max-w-6xl px-4 pt-8 text-xl text-ink-soft">Memuat…</main>}>
        <QrSheet />
      </Suspense>
    </>
  );
}
