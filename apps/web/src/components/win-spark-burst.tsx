'use client';

import type { CSSProperties } from 'react';

interface Props {
  active: boolean;
}

interface SparkSpec {
  id: number;
  x: string;
  y: string;
  tx: string;
  ty: string;
  size: number;
  color: string;
  delay: string;
  rot: string;
  shape: 'dot' | 'diamond';
}

const SPARKS: SparkSpec[] = [
  { id: 1, x: '22%', y: '72%', tx: '-26px', ty: '-68px', size: 6, color: 'var(--win)', delay: '0ms', rot: '25deg', shape: 'dot' },
  { id: 2, x: '30%', y: '66%', tx: '-14px', ty: '-88px', size: 8, color: 'var(--amber)', delay: '50ms', rot: '45deg', shape: 'diamond' },
  { id: 3, x: '38%', y: '76%', tx: '-20px', ty: '-54px', size: 5, color: 'var(--accent-text)', delay: '90ms', rot: '-30deg', shape: 'dot' },
  { id: 4, x: '45%', y: '62%', tx: '-8px', ty: '-96px', size: 7, color: 'var(--win)', delay: '20ms', rot: '60deg', shape: 'diamond' },
  { id: 5, x: '50%', y: '70%', tx: '4px', ty: '-104px', size: 9, color: 'var(--amber)', delay: '0ms', rot: '35deg', shape: 'diamond' },
  { id: 6, x: '56%', y: '64%', tx: '18px', ty: '-82px', size: 6, color: 'var(--win)', delay: '70ms', rot: '-40deg', shape: 'dot' },
  { id: 7, x: '63%', y: '74%', tx: '28px', ty: '-66px', size: 7, color: 'var(--accent-text)', delay: '40ms', rot: '50deg', shape: 'diamond' },
  { id: 8, x: '70%', y: '68%', tx: '36px', ty: '-90px', size: 5, color: 'var(--amber)', delay: '110ms', rot: '-25deg', shape: 'dot' },
  { id: 9, x: '76%', y: '76%', tx: '24px', ty: '-58px', size: 6, color: 'var(--win)', delay: '60ms', rot: '45deg', shape: 'dot' },
  { id: 10, x: '18%', y: '56%', tx: '-34px', ty: '-52px', size: 5, color: 'var(--accent-text)', delay: '120ms', rot: '30deg', shape: 'diamond' },
  { id: 11, x: '82%', y: '58%', tx: '34px', ty: '-48px', size: 6, color: 'var(--win)', delay: '80ms', rot: '-55deg', shape: 'diamond' },
  { id: 12, x: '42%', y: '54%', tx: '-22px', ty: '-74px', size: 5, color: 'var(--win)', delay: '140ms', rot: '20deg', shape: 'dot' },
  { id: 13, x: '58%', y: '52%', tx: '20px', ty: '-76px', size: 5, color: 'var(--amber)', delay: '130ms', rot: '-35deg', shape: 'dot' },
  { id: 14, x: '50%', y: '48%', tx: '0px', ty: '-70px', size: 6, color: 'var(--accent-text)', delay: '100ms', rot: '45deg', shape: 'diamond' },
];

export function WinSparkBurst({ active }: Props) {
  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden rounded-[inherit] pointer-events-none z-20"
    >
      {SPARKS.map((s) => {
        const style = {
          left: s.x,
          top: s.y,
          width: `${s.size}px`,
          height: `${s.size}px`,
          background: s.color,
          borderRadius: s.shape === 'dot' ? '9999px' : '2px',
          '--tx': s.tx,
          '--ty': s.ty,
          '--rot': s.rot,
          '--delay': s.delay,
        } as CSSProperties;

        return (
          <span
            key={s.id}
            style={style}
            className="spark-particle absolute"
          />
        );
      })}
    </div>
  );
}
