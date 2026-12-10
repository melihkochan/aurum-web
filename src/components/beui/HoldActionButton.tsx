import React, { useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';

interface HoldActionButtonProps {
  label: string;
  holdingLabel?: string;
  onConfirm: () => void | Promise<void>;
  durationMs?: number;
  icon?: React.ReactNode;
  className?: string;
}

export function HoldActionButton({
  label,
  holdingLabel = 'Basılı tut…',
  onConfirm,
  durationMs = 850,
  icon,
  className = '',
}: HoldActionButtonProps) {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);

  const stop = () => {
    setHolding(false);
    setProgress(0);
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => () => stop(), []);

  const start = () => {
    stop();
    setHolding(true);
    startRef.current = performance.now();

    const step = (now: number) => {
      const pct = Math.min(1, (now - startRef.current) / durationMs);
      setProgress(pct);
      if (pct >= 1) {
        stop();
        void onConfirm();
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  };

  return (
    <button
      type="button"
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      className={`relative overflow-hidden px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer select-none border ${className}`}
      style={{
        backgroundColor: 'var(--neg-soft)',
        color: 'var(--neg)',
        borderColor: 'rgba(217, 107, 107, 0.3)',
      }}
      title="Onaylamak için basılı tut"
    >
      <span
        className="absolute inset-y-0 left-0 pointer-events-none"
        style={{
          width: `${Math.round(progress * 100)}%`,
          backgroundColor: 'rgba(217, 107, 107, 0.35)',
          transition: holding ? 'none' : 'width 150ms ease',
        }}
      />
      <span className="relative z-10 inline-flex items-center gap-1.5">
        {icon ?? <Trash2 size={13} />}
        <span>{holding ? holdingLabel : label}</span>
      </span>
    </button>
  );
}
