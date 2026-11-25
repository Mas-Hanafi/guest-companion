import { messages, type Lang } from '@/i18n/messages';
import { BrandBar } from './BrandBar';

/** Halaman generik untuk semua QR yang tidak sah. Tidak membocorkan apakah kamar ada. */
export function InvalidQr({ lang }: { lang: Lang }) {
  const t = messages[lang];
  return (
    <>
      <BrandBar />
      <main className="mx-auto max-w-xl px-4 pb-16 pt-10">
        <div className="glass-strong rounded-3xl p-6">
          <h1 className="font-display text-[2rem] font-extrabold leading-tight">{t.invalidQrTitle}</h1>
          <p className="mt-3 text-xl text-ink-soft">{t.invalidQrBody}</p>
        </div>
      </main>
    </>
  );
}
