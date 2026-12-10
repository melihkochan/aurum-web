import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';
import type { ThemePref } from '../../lib/types';

interface BlindsThemeToggleProps {
  theme: ThemePref;
  onToggle: () => void;
  className?: string;
}

export function BlindsThemeToggle({ theme, onToggle, className = '' }: BlindsThemeToggleProps) {
  const [animating, setAnimating] = useState(false);

  const handleClick = () => {
    setAnimating(true);
    window.setTimeout(() => onToggle(), 130);
    window.setTimeout(() => setAnimating(false), 450);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`aurum-btn-secondary p-2 cursor-pointer flex items-center gap-1.5 ${className}`}
        title="Temayı değiştir"
        aria-label="Temayı değiştir"
      >
        <motion.span
          key={theme}
          initial={{ rotate: -60, opacity: 0 }}
          animate={{ rotate: 0, opacity: 1 }}
          transition={{ duration: 0.25 }}
          className="flex items-center justify-center"
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </motion.span>
      </button>

      {/* Subtle Blinds Sweep Overlay */}
      <AnimatePresence>
        {animating ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-0 z-[100] pointer-events-none grid grid-rows-6"
          >
            {Array.from({ length: 6 }).map((_, i) => (
              <motion.div
                key={i}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: [0, 1, 0] }}
                transition={{ duration: 0.42, delay: i * 0.025, ease: 'easeInOut' }}
                style={{
                  backgroundColor: theme === 'dark' ? '#F7EFE2' : '#101113',
                  opacity: 0.16,
                  transformOrigin: 'top',
                }}
              />
            ))}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
