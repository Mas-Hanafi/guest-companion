import { PROPERTY_NAME } from '@/lib/constants';

/** Bilah kaca di atas halaman: nama properti, aksi opsional di kanan, dan benang songket di dasarnya. */
export function BrandBar({ children, wide = false }: { children?: React.ReactNode; wide?: boolean }) {
  return (
    <header className={`mx-auto mt-3 px-3 ${wide ? 'max-w-6xl' : 'max-w-xl'}`}>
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
