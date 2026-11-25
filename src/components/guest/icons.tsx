import type { RequestType } from '@/lib/types';

type IconProps = { size?: number; className?: string };

function Svg({ size = 32, className, children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {children}
    </svg>
  );
}

const TYPE_ICONS: Record<RequestType, (p: IconProps) => React.ReactElement> = {
  clean_room: (p) => (
    <Svg {...p}>
      <path d="M11 3l1.6 4.4L17 9l-4.4 1.6L11 15l-1.6-4.4L5 9l4.4-1.6z" />
      <path d="M18.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
      <path d="M3 21h9" />
    </Svg>
  ),
  change_linen: (p) => (
    <Svg {...p}>
      <path d="M3 19V7" />
      <path d="M3 14h18v5" />
      <path d="M21 14v-1.5A2.5 2.5 0 0 0 18.5 10H11v4" />
      <path d="M6.5 11.5h.01" />
    </Svg>
  ),
  extra_towel: (p) => (
    <Svg {...p}>
      <path d="M5 4h14a1 1 0 0 1 1 1v3H4V5a1 1 0 0 1 1-1z" />
      <path d="M4 8h16v4H4z" />
      <path d="M5 12h14v4H5z" />
      <path d="M8 16v3M12 16v3M16 16v3" />
    </Svg>
  ),
  extra_bed: (p) => (
    <Svg {...p}>
      <path d="M3 18V10" />
      <path d="M3 14h14a3 3 0 0 1 3 3v1" />
      <path d="M3 18h17" />
      <path d="M18 3v5M15.5 5.5h5" />
    </Svg>
  ),
  room_service: (p) => (
    <Svg {...p}>
      <path d="M3 18h18" />
      <path d="M5 18a7 7 0 0 1 14 0" />
      <path d="M12 8V6M10.5 6h3" />
    </Svg>
  ),
};

export function RequestIcon({ type, ...p }: IconProps & { type: RequestType }) {
  return TYPE_ICONS[type](p);
}

export const ChevronIcon = (p: IconProps) => (
  <Svg size={24} {...p}>
    <path d="M9 6l6 6-6 6" />
  </Svg>
);
export const CheckIcon = (p: IconProps) => (
  <Svg size={22} {...p}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Svg>
);
export const CrossIcon = (p: IconProps) => (
  <Svg size={22} {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
);
export const MinusIcon = (p: IconProps) => (
  <Svg size={24} {...p}>
    <path d="M6 12h12" />
  </Svg>
);
export const PlusIcon = (p: IconProps) => (
  <Svg size={24} {...p}>
    <path d="M12 6v12M6 12h12" />
  </Svg>
);
export const DotIcon = (p: IconProps) => (
  <Svg size={22} {...p}>
    <circle cx="12" cy="12" r="5" fill="currentColor" />
  </Svg>
);
export const RingIcon = (p: IconProps) => (
  <Svg size={22} {...p}>
    <circle cx="12" cy="12" r="6" />
  </Svg>
);

export const WarnIcon = (p: IconProps) => (
  <Svg size={20} {...p}>
    <path d="M12 4l9 16H3z" />
    <path d="M12 10v4M12 17.2h.01" />
  </Svg>
);
