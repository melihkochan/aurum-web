import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, Check, CheckCircle2, Copy, Loader2, X } from 'lucide-react';

export function AvatarGroup({
  members,
  max = 4,
}: {
  members: Array<{ id: string; name: string; status?: string }>;
  max?: number;
}) {
  const shown = members.slice(0, max);
  const rest = Math.max(0, members.length - max);
  const palette = ['#D6BD8A', '#4DB68A', '#6A9FD8', '#C98BB9', '#D99B66'];

  return (
    <div className="flex items-center -space-x-2">
      {shown.map((m, idx) => (
        <div
          key={m.id}
          title={m.name}
          className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-extrabold border-2"
          style={{
            backgroundColor: palette[idx % palette.length],
            color: '#14120E',
            borderColor: 'var(--surface)',
          }}
        >
          {m.name.trim().slice(0, 1).toUpperCase() || 'A'}
        </div>
      ))}
      {rest > 0 ? (
        <div
          className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold border-2"
          style={{
            backgroundColor: 'var(--surface2)',
            color: 'var(--text)',
            borderColor: 'var(--surface)',
          }}
        >
          +{rest}
        </div>
      ) : null}
    </div>
  );
}

export function ActionSwap({
  label,
  doneLabel = 'Kopyalandı',
  onAction,
  icon,
}: {
  label: string;
  doneLabel?: string;
  onAction: () => void | Promise<void>;
  icon?: React.ReactNode;
}) {
  const [swapped, setSwapped] = useState(false);

  const click = async () => {
    await onAction();
    setSwapped(true);
    window.setTimeout(() => setSwapped(false), 1800);
  };

  return (
    <button
      type="button"
      onClick={click}
      className="aurum-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
      style={swapped ? { borderColor: 'var(--pos)', color: 'var(--pos)' } : undefined}
    >
      <AnimatePresence mode="wait" initial={false}>
        {swapped ? (
          <motion.span
            key="done"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="inline-flex items-center gap-1.5"
          >
            <Check size={13} />
            <span>{doneLabel}</span>
          </motion.span>
        ) : (
          <motion.span
            key="idle"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="inline-flex items-center gap-1.5"
          >
            {icon ?? <Copy size={13} />}
            <span>{label}</span>
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}

export function AlertBanner({
  tone = 'success',
  message,
  onClose,
}: {
  tone?: 'success' | 'error' | 'info';
  message: string | null;
  onClose?: () => void;
}) {
  return (
    <AnimatePresence>
      {message ? (
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          className="fixed bottom-5 right-5 z-50 max-w-sm aurum-card px-4 py-3 flex items-center gap-2.5 text-xs font-semibold shadow-xl"
          style={{
            borderColor:
              tone === 'error' ? 'var(--neg)' : tone === 'success' ? 'var(--pos)' : 'var(--gold-border)',
            color: tone === 'error' ? 'var(--neg)' : tone === 'success' ? 'var(--pos)' : 'var(--gold)',
          }}
        >
          {tone === 'error' ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
          <span className="flex-1">{message}</span>
          {onClose ? (
            <button type="button" onClick={onClose} className="cursor-pointer opacity-75">
              <X size={13} />
            </button>
          ) : null}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export function AurumLoader({ label = 'Yükleniyor…' }: { label?: string }) {
  return (
    <div className="py-16 flex flex-col items-center justify-center gap-3 text-xs" style={{ color: 'var(--muted)' }}>
      <Loader2 size={24} className="animate-spin" style={{ color: 'var(--gold)' }} />
      <span className="font-semibold">{label}</span>
    </div>
  );
}

export function GlitchNotFound({ onBack }: { onBack: () => void }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center gap-4">
      <div className="text-5xl font-extrabold tracking-widest" style={{ color: 'var(--gold)' }}>
        404
      </div>
      <h2 className="text-lg font-bold">Aradığın sayfa veya ortak alan bulunamadı</h2>
      <p className="text-xs max-w-md" style={{ color: 'var(--muted)' }}>
        Bağlantı süresi dolmuş ya da adres yanlış yazılmış olabilir.
      </p>
      <button type="button" onClick={onBack} className="aurum-btn-gold px-5 py-2 text-xs cursor-pointer">
        Ana Panele Dön
      </button>
    </div>
  );
}
