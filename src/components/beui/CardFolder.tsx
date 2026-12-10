import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Check, Copy, CreditCard, Eye, EyeOff, Landmark, Pencil, Wallet } from 'lucide-react';
import { formatMoney } from '../../lib/engine';
import type { Account } from '../../lib/types';
import { HoldActionButton } from './HoldActionButton';

interface CardFolderProps {
  accounts: Account[];
  balances: Record<string, number>;
  hidden: boolean;
  profileName?: string;
  onEditAccount?: (acc: Account) => void;
  onDeleteAccount?: (id: string) => Promise<void>;
}

const DEFAULT_PALETTE = ['#1E7A56', '#0F52BA', '#6E44FF', '#D6BD8A', '#D92D20'];

function EmvChipSvg() {
  return (
    <svg width="34" height="26" viewBox="0 0 38 28" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="aurumChipGrad" x1="0" y1="0" x2="38" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5EFE2" />
          <stop offset="50%" stopColor="#D6C29F" />
          <stop offset="100%" stopColor="#9E8963" />
        </linearGradient>
      </defs>
      <rect x="0.75" y="0.75" width="36.5" height="26.5" rx="5.25" fill="url(#aurumChipGrad)" stroke="#7A6845" strokeWidth="1.2" />
      <path d="M13 1V27M25 1V27M1 10H13M25 10H37M1 18H13M25 18H37M13 14H25" stroke="#6E5D40" strokeWidth="1" strokeOpacity="0.65" />
    </svg>
  );
}

function CardArcPattern({ color }: { color: string }) {
  return (
    <svg
      className="absolute inset-0 w-full h-full pointer-events-none opacity-25"
      viewBox="0 0 360 200"
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {[55, 85, 115, 145, 175, 205, 235, 265].map((r) => (
        <circle key={r} cx="42" cy="185" r={r} stroke={color} strokeWidth="1" strokeOpacity="0.45" />
      ))}
    </svg>
  );
}

function BankSleeveCard({
  acc,
  accent,
  balanceMinor,
  globalHidden,
  profileName,
  onEdit,
  onDelete,
}: {
  acc: Account;
  accent: string;
  balanceMinor: number;
  globalHidden: boolean;
  profileName?: string;
  onEdit?: (acc: Account) => void;
  onDelete?: (id: string) => Promise<void>;
}) {
  const [popped, setPopped] = useState(false);
  const [localMasked, setLocalMasked] = useState(false);
  const [copiedIban, setCopiedIban] = useState(false);

  const isHidden = globalHidden || localMasked;
  const holder = (acc.holderName || profileName || 'AURUM').toLocaleUpperCase('tr-TR');
  const bankLabel = acc.bankName || acc.name;
  const last4 = acc.last4?.replace(/\D/g, '').slice(-4) || '0000';
  const kindBadge = acc.kind === 'card' ? 'KREDİ KARTI' : acc.kind === 'bank' ? 'BANKA' : 'NAKİT';

  const copyIban = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!acc.iban) return;
    try {
      await navigator.clipboard.writeText(acc.iban);
      setCopiedIban(true);
      window.setTimeout(() => setCopiedIban(false), 1800);
    } catch {
      // yoksay
    }
  };

  return (
    <div className="pt-20 pb-2 select-none">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setPopped((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setPopped((v) => !v);
          }
        }}
        className="relative cursor-pointer group outline-none"
      >
        {/* Inner Physical Bank Card (glides smoothly up out of the stitched pocket) */}
        <motion.div
          initial={false}
          animate={{
            y: popped ? -86 : 0,
            scale: popped ? 1.015 : 1,
          }}
          whileHover={{ y: popped ? -90 : -8 }}
          transition={{ type: 'spring', stiffness: 300, damping: 24 }}
          className="relative z-10 mx-3 rounded-[20px] overflow-hidden border p-4 h-[202px] flex flex-col justify-between shadow-lg"
          style={{
            background: `linear-gradient(145deg, #16181D 0%, #232730 58%, ${accent}38 100%)`,
            borderColor: popped ? accent : 'rgba(255,255,255,0.12)',
            color: '#F6F4EF',
            boxShadow: popped ? `0 18px 34px -10px ${accent}55` : '0 10px 24px -12px rgba(0,0,0,0.6)',
          }}
        >
          <CardArcPattern color={accent === '#1F2937' ? '#D6BD8A' : accent} />

          {/* Top Row: Holder + Chip */}
          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: accent }} />
                <span className="text-[11px] font-bold tracking-[0.16em] uppercase text-white/75 truncate">
                  {holder}
                </span>
              </div>
              <div className="text-xs font-mono tracking-[0.2em] text-white/85 mt-1.5">
                {isHidden ? '•••• •••• •••• ••••' : `•••• •••• •••• ${last4}`}
              </div>
              <div className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/10 text-white/90">
                {acc.kind === 'card' ? <CreditCard size={11} /> : acc.kind === 'bank' ? <Landmark size={11} /> : <Wallet size={11} />}
                <span>{acc.name}</span>
              </div>
            </div>
            <EmvChipSvg />
          </div>

          {/* Lower Card Face (revealed cleanly only when slid upward out of sleeve) */}
          <motion.div
            initial={false}
            animate={{ opacity: popped ? 1 : 0 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 flex items-end justify-between gap-3 pt-2 border-t border-white/10"
          >
            <div className="min-w-0 flex-1 overflow-hidden">
              <div className="text-[10px] uppercase tracking-wider text-white/60">Güncel Bakiye · {acc.currency}</div>
              <div
                className="text-lg font-extrabold tabular leading-tight"
                style={{ color: balanceMinor < 0 ? '#FF8080' : '#FFFFFF' }}
              >
                {formatMoney(balanceMinor, { hidden: isHidden })}
              </div>
              {acc.iban ? (
                <button
                  type="button"
                  onClick={copyIban}
                  className="mt-1 inline-flex items-center gap-1 text-[10px] text-white/75 hover:text-white cursor-pointer max-w-full"
                  title="IBAN Kopyala"
                >
                  {copiedIban ? <Check size={10} className="text-emerald-400 shrink-0" /> : <Copy size={10} className="shrink-0" />}
                  <span className="font-mono truncate">
                    {copiedIban ? 'IBAN Kopyalandı' : isHidden ? 'TR•• •••• ••••' : acc.iban}
                  </span>
                </button>
              ) : null}
            </div>

            <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
              {onEdit ? (
                <button
                  type="button"
                  onClick={() => onEdit(acc)}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white/15 hover:bg-white/25 text-white flex items-center gap-1 cursor-pointer"
                >
                  <Pencil size={11} />
                  <span>Düzenle</span>
                </button>
              ) : null}
              {onDelete ? (
                <HoldActionButton label="Sil" holdingLabel="Siliniyor" onConfirm={() => onDelete(acc.id)} />
              ) : null}
            </div>
          </motion.div>
        </motion.div>

        {/* Front Stitched Wave-Cutout Pocket */}
        <div
          className="relative z-20 -mt-[92px] rounded-b-[24px] overflow-hidden shadow-md"
          style={{
            filter: 'drop-shadow(0 -6px 14px rgba(0,0,0,0.22))',
          }}
        >
          {/* SVG Pocket Shape + Dashed Stitch (wide flat shoulders so SKT/Eye sit cleanly on leather) */}
          <svg
            viewBox="0 0 400 128"
            preserveAspectRatio="none"
            className="block w-full h-[128px] pointer-events-none"
            aria-hidden="true"
          >
            <path
              d="M 0 22 C 0 12, 8 8, 18 8 L 104 8 C 148 8, 164 54, 200 54 C 236 54, 252 8, 296 8 L 382 8 C 392 8, 400 12, 400 22 L 400 128 L 0 128 Z"
              fill="var(--surface)"
              stroke="var(--border)"
              strokeWidth="1.5"
            />
            <path
              d="M 8 24 C 8 17, 13 15, 20 15 L 104 15 C 144 15, 161 61, 200 61 C 239 61, 256 15, 296 15 L 380 15 C 387 15, 392 17, 392 24 L 392 120 L 8 120 Z"
              fill="none"
              stroke="var(--muted)"
              strokeOpacity="0.45"
              strokeWidth="1.4"
              strokeDasharray="4 4"
            />
          </svg>

          {/* Pocket Overlaid Metadata (Eye, SKT, Tür, Banka & Son 4 Hane) */}
          <div className="absolute inset-0 px-5 pt-3.5 pb-4 flex flex-col justify-between pointer-events-none">
            {/* Top pocket shoulders */}
            <div className="flex items-start justify-between">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLocalMasked((m) => !m);
                }}
                className="pointer-events-auto w-7 h-7 rounded-full flex items-center justify-center cursor-pointer transition"
                style={{ backgroundColor: 'var(--surface2)', color: 'var(--muted)' }}
                title={isHidden ? 'Kart bilgilerini göster' : 'Kart bilgilerini gizle'}
                aria-label="Kart görünürlüğü"
              >
                {isHidden ? <EyeOff size={13} /> : <Eye size={13} />}
              </button>

              <div className="flex items-center gap-4 text-right">
                <div>
                  <div className="text-[9px] font-bold tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
                    SKT
                  </div>
                  <div className="text-xs font-extrabold tabular" style={{ color: 'var(--text)' }}>
                    {isHidden ? '••/••' : acc.expiry || '••/••'}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] font-bold tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
                    TÜR
                  </div>
                  <div className="text-[11px] font-extrabold" style={{ color: accent }}>
                    {kindBadge}
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom pocket stitched label row */}
            <div className="flex items-end justify-between gap-2 pt-2">
              <div className="min-w-0">
                <div className="text-sm font-extrabold truncate" style={{ color: 'var(--text)' }}>
                  {bankLabel}
                </div>
                <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                  {popped ? 'Kapatmak için dokun' : 'Detay & bakiye için karta dokun'}
                </div>
              </div>
              <div className="text-xs font-mono font-semibold shrink-0" style={{ color: 'var(--muted)' }}>
                {isHidden ? '•••• ••••' : `•••• ${last4}`}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CardFolder({
  accounts,
  balances,
  hidden,
  profileName,
  onEditAccount,
  onDeleteAccount,
}: CardFolderProps) {
  if (accounts.length === 0) return null;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-4">
        {accounts.map((acc, idx) => {
          const accent = acc.cardColor || DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length]!;
          return (
            <BankSleeveCard
              key={acc.id}
              acc={acc}
              accent={accent}
              balanceMinor={balances[acc.id] ?? 0}
              globalHidden={hidden}
              profileName={profileName}
              onEdit={onEditAccount}
              onDelete={onDeleteAccount}
            />
          );
        })}
      </div>
    </div>
  );
}
