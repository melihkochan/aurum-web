import React from 'react';
import { motion } from 'motion/react';
import { ArrowDownLeft, ArrowUpRight, ChevronDown, Coins, Eye, EyeOff, HandCoins, TrendingDown, TrendingUp } from 'lucide-react';
import { AnimatedNumber } from './AnimatedNumber';
import type { Account } from '../../lib/types';

interface WalletCardProps {
  title: string;
  accounts: Account[];
  selectedAccountId: string;
  onSelectAccount: (id: string) => void;
  totalMinor: number;
  deltaMinor: number;
  deltaLabel: string;
  hidden: boolean;
  onToggleHidden: () => void;
  onQuickAction: (action: 'expense' | 'income' | 'assets' | 'debts') => void;
}

export function WalletCard({
  title,
  accounts,
  selectedAccountId,
  onSelectAccount,
  totalMinor,
  deltaMinor,
  deltaLabel,
  hidden,
  onToggleHidden,
  onQuickAction,
}: WalletCardProps) {
  const positive = deltaMinor >= 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="aurum-card p-6 relative overflow-hidden flex flex-col justify-between gap-5"
      style={{
        background:
          'radial-gradient(circle at 90% 10%, var(--gold-soft), transparent 55%), var(--surface)',
      }}
    >
      {/* Top Row: Wallet Selector + Hide Balance */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 rounded-full shrink-0"
            style={{
              background: 'linear-gradient(135deg, var(--gold), var(--pos))',
              boxShadow: '0 0 18px var(--gold-soft)',
            }}
          />
          <div className="relative inline-flex items-center">
            <select
              value={selectedAccountId}
              onChange={(e) => onSelectAccount(e.target.value)}
              aria-label="Cüzdan seç"
              className="appearance-none bg-transparent pr-6 font-bold text-sm cursor-pointer outline-none"
              style={{ color: 'var(--text)' }}
            >
              <option value="all" style={{ backgroundColor: 'var(--surface)', color: 'var(--text)' }}>
                {title} (Tümü)
              </option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id} style={{ backgroundColor: 'var(--surface)', color: 'var(--text)' }}>
                  {a.name}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-1" style={{ color: 'var(--muted)' }} />
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleHidden}
          className="aurum-btn-secondary w-9 h-9 flex items-center justify-center cursor-pointer"
          aria-label={hidden ? 'Bakiyeyi göster' : 'Bakiyeyi gizle'}
        >
          {hidden ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      </div>

      {/* Center: Hero Balance + Delta Pill */}
      <div className="flex flex-col items-center text-center gap-2 py-1">
        <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
          {selectedAccountId === 'all' ? 'Toplam Net Varlık' : 'Hesap Bakiyesi'}
        </span>
        <AnimatedNumber
          valueMinor={totalMinor}
          decimals
          hidden={hidden}
          className="text-3xl sm:text-4xl font-extrabold tracking-tight"
        />
        <div
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold"
          style={{
            backgroundColor: positive ? 'var(--pos-soft)' : 'var(--neg-soft)',
            color: positive ? 'var(--pos)' : 'var(--neg)',
          }}
        >
          {positive ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
          <AnimatedNumber valueMinor={deltaMinor} signed hidden={hidden} />
          <span className="font-medium opacity-80">· {deltaLabel}</span>
        </div>
      </div>

      {/* Bottom: 4 Tactile Circular Action Buttons */}
      <div className="grid grid-cols-4 gap-2 pt-1 max-w-md w-full mx-auto">
        {(
          [
            { key: 'expense', label: 'Gider', icon: <ArrowUpRight size={17} /> },
            { key: 'income', label: 'Gelir', icon: <ArrowDownLeft size={17} /> },
            { key: 'assets', label: 'Altın/FX', icon: <Coins size={17} /> },
            { key: 'debts', label: 'Borçlar', icon: <HandCoins size={17} /> },
          ] as const
        ).map((act) => (
          <motion.button
            key={act.key}
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.94 }}
            onClick={() => onQuickAction(act.key)}
            className="flex flex-col items-center gap-1.5 cursor-pointer group"
          >
            <div
              className="w-11 h-11 rounded-full flex items-center justify-center border transition-colors"
              style={{
                backgroundColor: 'var(--surface2)',
                borderColor: 'var(--border)',
                color: 'var(--gold)',
              }}
            >
              {act.icon}
            </div>
            <span className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
              {act.label}
            </span>
          </motion.button>
        ))}
      </div>
    </motion.div>
  );
}
