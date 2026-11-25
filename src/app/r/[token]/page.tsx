import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { Suspense } from 'react';
import { BrandBar } from '@/components/guest/BrandBar';
import { GuestClient } from '@/components/guest/GuestClient';
import { InvalidQr } from '@/components/guest/InvalidQr';
import { getInitialLang, messages } from '@/i18n/messages';
import { isPlausibleToken } from '@/lib/auth';
import { PROPERTY_NAME } from '@/lib/constants';
import { getContainer } from '@/server/container';

export const metadata: Metadata = {
  title: `${PROPERTY_NAME} · Layanan kamar`,
  robots: { index: false, follow: false },
};

function PageSkeleton() {
  return (
    <>
      <BrandBar />
      <main className="mx-auto max-w-xl px-4 pt-8" aria-busy="true">
        <p className="text-xl text-ink-soft">{messages.id.loadingPage}</p>
      </main>
    </>
  );
}

async function GuestGate({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const lang = getInitialLang((await headers()).get('accept-language'));

  if (!isPlausibleToken(token)) return <InvalidQr lang={lang} />;
  const room = await getContainer().deps.repo.findRoomByToken(token);
  if (!room) return <InvalidQr lang={lang} />;

  return <GuestClient token={token} roomNumber={room.number} initialLang={lang} />;
}

export default function Page({ params }: PageProps<'/r/[token]'>) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <GuestGate params={params} />
    </Suspense>
  );
}
