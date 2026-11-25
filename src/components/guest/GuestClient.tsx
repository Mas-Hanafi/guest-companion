'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { messages, type Lang, type MessageKey } from '@/i18n/messages';
import { POLL_INTERVAL_MS, REQUEST_TYPES } from '@/lib/constants';
import { recentRequestIds, rememberRequest } from '@/lib/guestStorage';
import { isFinal, nextPollDelay } from '@/lib/tracker';
import type { RequestType, Status } from '@/lib/types';
import { BrandBar } from './BrandBar';
import { RequestRow, type SubmitInput } from './RequestRow';
import { StatusTracker } from './StatusTracker';

type Props = { token: string; roomNumber: string; initialLang: Lang };

type View =
  | { kind: 'list' }
  | { kind: 'status'; id: string; type: RequestType | null; quantity: number | null; status: Status };

const ERROR_KEY: Record<string, MessageKey> = {
  invalid_input: 'err_invalid_input',
  invalid_token: 'err_invalid_token',
  rate_limited: 'err_rate_limited',
  telegram_failed: 'err_telegram_failed',
};

const REQUEST_TIMEOUT_MS = 15_000;

export function GuestClient({ token, roomNumber, initialLang }: Props) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [view, setView] = useState<View>({ kind: 'list' });
  const [openType, setOpenType] = useState<RequestType | null>(null);
  const [hasNetworkError, setHasNetworkError] = useState(false);
  const statusHeadingRef = useRef<HTMLHeadingElement>(null);

  const t = useCallback((key: MessageKey) => messages[lang][key], [lang]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Pulihkan status permintaan terbuka milik perangkat ini setelah halaman dimuat ulang.
  useEffect(() => {
    const newest = recentRequestIds()[0];
    if (!newest) return;
    const controller = new AbortController();
    fetch(`/api/requests/${encodeURIComponent(newest)}`, { cache: 'no-store', signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { status?: Status } | null) => {
        if (data?.status && !isFinal(data.status)) {
          setView({ kind: 'status', id: newest, type: null, quantity: null, status: data.status });
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  // Polling status sampai permintaan selesai atau gagal.
  const pollingId = view.kind === 'status' && !isFinal(view.status) ? view.id : null;
  useEffect(() => {
    if (!pollingId) return;
    let cancelled = false;
    let failures = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const tick = async () => {
      try {
        const res = await fetch(`/api/requests/${encodeURIComponent(pollingId)}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`status ${res.status}`);
        const data = (await res.json()) as { status: Status };
        failures = 0;
        if (cancelled) return;
        setHasNetworkError(false);
        setView((v) => (v.kind === 'status' && v.id === pollingId ? { ...v, status: data.status } : v));
        if (isFinal(data.status)) return;
      } catch {
        failures += 1;
        if (!cancelled) setHasNetworkError(true);
      }
      if (!cancelled) timer = setTimeout(tick, nextPollDelay(failures));
    };

    timer = setTimeout(tick, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pollingId]);

  const isStatusView = view.kind === 'status';
  useEffect(() => {
    if (isStatusView) statusHeadingRef.current?.focus();
  }, [isStatusView]);

  async function submit(input: SubmitInput): Promise<string | null> {
    try {
      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token, ...input }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      const data = (await res.json().catch(() => null)) as { id?: string; status?: Status; code?: string } | null;
      if (res.ok && data?.id) {
        rememberRequest(data.id);
        setHasNetworkError(false);
        setOpenType(null);
        setView({ kind: 'status', id: data.id, type: input.type, quantity: input.quantity ?? null, status: data.status ?? 'sent' });
        return null;
      }
      return t((data?.code && ERROR_KEY[data.code]) || 'err_network');
    } catch {
      return t('err_network');
    }
  }

  const sentLabel =
    view.kind === 'status' && view.type
      ? `${t(`type_${view.type}` as MessageKey)}${view.quantity ? ` ×${view.quantity}` : ''}`
      : null;

  return (
    <>
      <BrandBar>
        <button
          type="button"
          lang={lang === 'id' ? 'en' : 'id'}
          aria-label={t('switchLangLabel')}
          onClick={() => setLang((l) => (l === 'id' ? 'en' : 'id'))}
          className="min-h-12 min-w-14 rounded-full border border-control-border bg-control px-4 font-display text-lg font-bold"
        >
          {t('switchLang')}
        </button>
      </BrandBar>

      <main className="mx-auto max-w-xl px-4 pb-16 pt-8">
        <p className="font-display text-[2.5rem] font-extrabold leading-none">
          {t('roomLabel')} {roomNumber}
        </p>

        {view.kind === 'list' ? (
          <>
            <h1 className="mt-4 font-display text-[2rem] font-extrabold leading-tight text-ink-soft">{t('heading')}</h1>
            <div className="glass-strong mt-5 rounded-3xl px-4">
              <ul className="rows">
                {REQUEST_TYPES.map((type) => (
                  <RequestRow
                    key={type}
                    type={type}
                    isOpen={openType === type}
                    onToggle={() => setOpenType((cur) => (cur === type ? null : type))}
                    onSubmit={submit}
                    t={t}
                  />
                ))}
              </ul>
            </div>
          </>
        ) : (
          <section aria-labelledby="status-title" className="glass-strong mt-5 rounded-3xl p-6">
            <h1
              id="status-title"
              ref={statusHeadingRef}
              tabIndex={-1}
              className="font-display text-[2rem] font-extrabold leading-tight outline-none"
            >
              {t('statusTitle')}
            </h1>
            {sentLabel && <p className="mt-2 text-xl text-ink-soft">{sentLabel}</p>}
            <div className="mt-7">
              <StatusTracker status={view.status} t={t} />
            </div>
            <p role="status" className="mt-6 text-xl font-semibold">
              {t(`statusHint_${view.status}` as MessageKey)}
            </p>
            {hasNetworkError && !isFinal(view.status) && (
              <p role="alert" className="mt-3 text-lg font-semibold text-madder">
                {t('err_network')}
              </p>
            )}
            {!isFinal(view.status) && (
              <button
                type="button"
                onClick={() => setView({ kind: 'list' })}
                className="mt-8 min-h-12 w-full rounded-xl text-lg font-semibold underline underline-offset-4"
              >
                {t('anotherRequest')}
              </button>
            )}
            {isFinal(view.status) && (
              <button
                type="button"
                onClick={() => setView({ kind: 'list' })}
                className="btn-primary mt-8 h-14 w-full rounded-xl font-display text-xl font-bold"
              >
                {t('newRequest')}
              </button>
            )}
          </section>
        )}
      </main>
    </>
  );
}
