import React, { useRef } from 'react';
import { motion } from 'motion/react';

interface OtpInputProps {
  value: string;
  onChange: (val: string) => void;
  length?: number;
  masked?: boolean;
  autoFocus?: boolean;
  status?: 'idle' | 'success' | 'error';
  onComplete?: (val: string) => void;
}

export function OtpInput({
  value,
  onChange,
  length = 6,
  masked = false,
  autoFocus = false,
  status = 'idle',
  onComplete,
}: OtpInputProps) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? '');

  const updateAt = (idx: number, char: string) => {
    const clean = char.replace(/[^0-9]/g, '');
    if (!clean) {
      const nextArr = [...digits];
      nextArr[idx] = '';
      onChange(nextArr.join(''));
      return;
    }

    if (clean.length > 1) {
      const pasted = clean.slice(0, length);
      onChange(pasted);
      const focusIdx = Math.min(length - 1, pasted.length - 1);
      refs.current[focusIdx]?.focus();
      if (pasted.length === length) onComplete?.(pasted);
      return;
    }

    const nextArr = [...digits];
    nextArr[idx] = clean;
    const joined = nextArr.join('');
    onChange(joined);
    if (idx < length - 1) refs.current[idx + 1]?.focus();
    if (joined.length === length) onComplete?.(joined);
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      refs.current[idx - 1]?.focus();
    }
  };

  return (
    <motion.div
      animate={
        status === 'error'
          ? { x: [0, -7, 7, -5, 5, 0] }
          : status === 'success'
            ? { scale: [1, 1.06, 1] }
            : { x: 0, scale: 1 }
      }
      transition={{ duration: 0.3 }}
      className="flex items-center justify-center gap-2"
    >
      {digits.map((d, idx) => (
        <motion.input
          key={idx}
          ref={(el) => {
            refs.current[idx] = el;
          }}
          type={masked ? 'password' : 'text'}
          inputMode="numeric"
          maxLength={length}
          autoFocus={autoFocus && idx === 0}
          value={d}
          onChange={(e) => updateAt(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          whileFocus={{ scale: 1.06 }}
          className="w-10 h-12 text-center text-base font-extrabold rounded-xl border outline-none tabular transition-colors"
          style={{
            backgroundColor:
              status === 'success'
                ? 'var(--pos-soft)'
                : status === 'error'
                  ? 'var(--neg-soft)'
                  : 'var(--surface2)',
            color: status === 'success' ? 'var(--pos)' : status === 'error' ? 'var(--neg)' : 'var(--text)',
            borderColor:
              status === 'success'
                ? 'var(--pos)'
                : status === 'error'
                  ? 'var(--neg)'
                  : d
                    ? 'var(--gold)'
                    : 'var(--border)',
          }}
          aria-label={`Hane ${idx + 1}`}
        />
      ))}
    </motion.div>
  );
}
