import type { Metadata } from 'next';
import { Suspense } from 'react';
import { BrandBar } from '@/components/guest/BrandBar';
import { isDemoModeEnabled } from '@/server/demo';

export const metadata: Metadata = {
  title: 'Admin · Masuk',
  robots: { index: false, follow: false },
};

async function LoginCard({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const hasError = (await searchParams).error === '1';
  const demo = isDemoModeEnabled();
  return (
    <form method="post" action="/api/admin/login" className="glass-strong flex flex-col gap-5 rounded-3xl p-6">
      <h1 className="font-display text-[2rem] font-extrabold leading-tight">Masuk admin</h1>
      {demo && (
        <p className="rounded-xl border border-control-border bg-control px-4 py-3 text-base text-ink-soft">
          Mode Demo aktif · Password admin: <code className="font-mono font-bold text-ink">demo-admin</code>
        </p>
      )}
      <div className="flex flex-col gap-2">
        <label htmlFor="password" className="text-lg font-bold">
          Password admin
        </label>
        <input
          id="password"
          name="password"
          type="password"
          defaultValue={demo ? 'demo-admin' : undefined}
          autoComplete="current-password"
          required
          maxLength={200}
          aria-invalid={hasError}
          aria-describedby={hasError ? 'login-error' : undefined}
          className="h-14 w-full rounded-xl border border-control-border bg-control px-4 text-lg text-ink focus:border-accent"
        />
        {hasError && (
          <p id="login-error" role="alert" className="text-lg font-semibold text-madder">
            Password salah. Coba lagi.
          </p>
        )}
      </div>
      <button type="submit" className="btn-primary h-14 w-full rounded-xl font-display text-xl font-bold">
        Masuk
      </button>
    </form>
  );
}

export default function Page({ searchParams }: PageProps<'/admin/login'>) {
  return (
    <>
      <BrandBar />
      <main className="mx-auto max-w-xl px-4 pb-16 pt-10">
        <Suspense fallback={null}>
          <LoginCard searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}
