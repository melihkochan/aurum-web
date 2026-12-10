import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { motion } from 'motion/react';

interface SwarmQrCodeProps {
  value: string;
  size?: number;
  expired?: boolean;
}

export function SwarmQrCode({ value, size = 196, expired = false }: SwarmQrCodeProps) {
  const [modules, setModules] = useState<{ size: number; cells: boolean[] } | null>(null);

  useEffect(() => {
    try {
      const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
      const data = Array.from(qr.modules.data).map((b) => Boolean(b));
      setModules({ size: qr.modules.size, cells: data });
    } catch {
      setModules(null);
    }
  }, [value]);

  if (!modules) {
    return (
      <div
        className="rounded-2xl bg-white flex items-center justify-center text-xs text-black/50"
        style={{ width: size + 24, height: size + 24 }}
      >
        QR hazırlanıyor…
      </div>
    );
  }

  const gridSize = modules.size;
  const cell = size / gridSize;

  return (
    <div
      className={`p-3 rounded-2xl bg-white shadow-sm border border-black/10 transition-all ${
        expired ? 'opacity-20 blur-[1px]' : ''
      }`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Aurum Web QR Giriş Kodu">
        <rect x={0} y={0} width={size} height={size} fill="#FFFFFF" />
        {modules.cells.map((on, idx) => {
          if (!on) return null;
          const x = (idx % gridSize) * cell;
          const y = Math.floor(idx / gridSize) * cell;
          const delay = ((idx % gridSize) + Math.floor(idx / gridSize)) * 0.008;
          return (
            <motion.rect
              key={idx}
              x={x}
              y={y}
              width={cell + 0.15}
              height={cell + 0.15}
              rx={cell * 0.24}
              fill="#101113"
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.28, delay }}
            />
          );
        })}
      </svg>
    </div>
  );
}
