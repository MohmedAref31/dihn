import Image from 'next/image';

type LogoVariant = 'lockup' | 'mark' | 'wordmark';
type LogoSize = 'sm' | 'md' | 'lg';

interface Props {
  variant?: LogoVariant;
  size?: LogoSize;
  className?: string;
}

const LOGO_ASSETS: Record<
  LogoVariant,
  { darkSrc: string; lightSrc: string; dims: Record<LogoSize, { w: number; h: number }> }
> = {
  lockup: {
    darkSrc: '/brand/lockup.svg',
    lightSrc: '/brand/lockup-light.svg',
    dims: {
      sm: { w: 77, h: 36 },
      md: { w: 94, h: 44 },
      lg: { w: 132, h: 62 },
    },
  },
  mark: {
    darkSrc: '/brand/icon-mark.svg',
    lightSrc: '/brand/icon-mark-light.svg',
    dims: {
      sm: { w: 28, h: 28 },
      md: { w: 36, h: 36 },
      lg: { w: 48, h: 48 },
    },
  },
  wordmark: {
    darkSrc: '/brand/wordmark.svg',
    lightSrc: '/brand/wordmark-light.svg',
    dims: {
      sm: { w: 46, h: 36 },
      md: { w: 56, h: 44 },
      lg: { w: 79, h: 62 },
    },
  },
};

export function DihnLogo({
  variant = 'lockup',
  size = 'md',
  className = '',
}: Props) {
  const asset = LOGO_ASSETS[variant];
  const { w, h } = asset.dims[size];

  return (
    <span
      role="img"
      aria-label="ذِهن"
      className={`inline-flex items-center shrink-0 select-none ${className}`.trim()}
    >
      <Image
        src={asset.darkSrc}
        alt=""
        width={w}
        height={h}
        unoptimized
        priority
        className="brand-logo-dark h-auto w-auto"
        style={{ width: w, height: h }}
      />
      <Image
        src={asset.lightSrc}
        alt=""
        width={w}
        height={h}
        unoptimized
        priority
        className="brand-logo-light h-auto w-auto"
        style={{ width: w, height: h }}
      />
    </span>
  );
}
