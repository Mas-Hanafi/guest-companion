import Link from 'next/link';
import { BrandBar } from '@/components/guest/BrandBar';
import { DEMO_ROOMS, isDemoModeEnabled } from '@/server/demo';

/** Beranda generik; di mode demo menampilkan tautan cepat kamar & portal admin. */
export default function Home() {
  const demo = isDemoModeEnabled();

  return (
    <>
      <BrandBar />
      <main className="mx-auto max-w-xl px-4 pb-16 pt-10">
        <div className="glass-strong rounded-3xl p-6">
          <h1 className="font-display text-[2rem] font-extrabold leading-tight">Pindai QR di kamar Anda</h1>
          <p className="mt-3 text-xl text-ink-soft">
            Scan the QR code in your room to request housekeeping or room service.
          </p>

          {demo && (
            <div className="mt-6 border-t border-(--divider) pt-5">
              <p className="text-sm font-bold uppercase tracking-wider text-ink-soft">
                Mode Demo Interaktif · Villa Senja
              </p>
              <p className="mt-1 text-base text-ink-soft">
                Pilih salah satu kamar untuk mencoba pengalaman tamu, lalu buka Portal Admin untuk menyimulasikan aksi staf.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {DEMO_ROOMS.map((room) => (
                  <Link
                    key={room.id}
                    href={`/r/${room.qrToken}`}
                    className="group overflow-hidden rounded-2xl border border-control-border bg-white/85 transition hover:shadow-md"
                  >
                    <img
                      src={`/demo-rooms/room-${room.number}.svg`}
                      alt={`Pratinjau Kamar ${room.number}`}
                      className="aspect-[5/3] w-full object-cover"
                    />
                    <span className="flex min-h-11 items-center justify-center px-3 font-display text-base font-bold text-ink group-hover:underline">
                      Kamar {room.number}
                    </span>
                  </Link>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-control-border bg-control px-4 py-3">
                <div className="text-sm">
                  <div className="font-bold text-ink">Portal Admin &amp; Cetak QR</div>
                  <div className="text-ink-soft">
                    Password demo: <code className="font-mono font-bold text-ink">demo-admin</code>
                  </div>
                </div>
                <Link
                  href="/admin"
                  className="inline-flex min-h-10 items-center rounded-xl border border-control-border bg-white/80 px-4 text-sm font-bold text-ink"
                >
                  Buka Admin →
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
