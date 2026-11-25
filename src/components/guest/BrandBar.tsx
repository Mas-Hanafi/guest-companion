import { PROPERTY_NAME } from '@/lib/constants';

/** Bilah kaca di atas halaman: nama properti, aksi opsional di kanan, dan benang songket di dasarnya. */
export function BrandBar({ children }: { children?: React.ReactNode }) {
  return (
    <header className="mx-auto mt-3 max-w-xl px-3">
      <div className="glass overflow-hidden rounded-2xl">
        <div className="flex min-h-16 items-center justify-between gap-3 px-4 py-2">
          <p className="font-display text-lg font-semibold">{PROPERTY_NAME}</p>
          {children}
        </div>
        <div className="weave" aria-hidden="true" />
      </div>
    </header>
  );
}
