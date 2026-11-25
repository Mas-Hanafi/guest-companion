'use client';

export function PrintButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="btn-primary min-h-12 rounded-xl px-5 font-display text-lg font-bold"
    >
      {label}
    </button>
  );
}
