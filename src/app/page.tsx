import { BrandBar } from '@/components/guest/BrandBar';

/** Beranda generik. Tamu masuk lewat QR kamar (/r/<token>), bukan lewat halaman ini. */
export default function Home() {
  return (
    <>
      <BrandBar />
      <main className="mx-auto max-w-xl px-4 pb-16 pt-10">
        <div className="glass-strong rounded-3xl p-6">
          <h1 className="font-display text-[2rem] font-extrabold leading-tight">Pindai QR di kamar Anda</h1>
          <p className="mt-3 text-xl text-ink-soft">
            Scan the QR code in your room to request housekeeping or room service.
          </p>
        </div>
      </main>
    </>
  );
}
