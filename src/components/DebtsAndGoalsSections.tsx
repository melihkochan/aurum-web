import React, { useMemo, useState } from 'react';
import { Check, Coins, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  computeHoldings,
  formatDateTR,
  formatMoney,
  formatQuantity,
  minorToInput,
  parseAmountToMinor,
  summarizeDebt,
  todayISO,
  valueHoldings,
} from '../lib/engine';
import { uid } from '../lib/dataService';
import { ASSET_ORDER, ASSETS, type MarketSnapshot } from '../lib/market';
import type {
  AurumSnapshot,
  DebtDirection,
  DebtPayment,
  DebtPaymentSource,
  DebtRecord,
  DebtUnit,
  Goal,
} from '../lib/types';
import { Modal } from './Modal';

export function DebtsSection({
  data,
  market,
  hidden,
  onSaveDebt,
  onDeleteDebt,
  onAddPayment,
  onDeletePayment,
}: {
  data: AurumSnapshot;
  market: MarketSnapshot;
  hidden: boolean;
  onSaveDebt: (debt: DebtRecord) => Promise<void>;
  onDeleteDebt: (debtId: string) => Promise<void>;
  onAddPayment: (debtId: string, payment: DebtPayment) => Promise<void>;
  onDeletePayment: (debtId: string, paymentId: string) => Promise<void>;
}) {
  const valuedPortfolio = useMemo(
    () =>
      valueHoldings(
        computeHoldings(data.lots).filter((h) => h.quantity > 1e-6),
        market.prices,
      ),
    [data.lots, market.prices],
  );
  const holdingsMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const h of valuedPortfolio) m.set(h.assetKey, h.quantity);
    return m;
  }, [valuedPortfolio]);
  const totalPortfolioMinor = useMemo(
    () => valuedPortfolio.reduce((s, h) => s + h.marketValueMinor, 0),
    [valuedPortfolio],
  );

  const [debtModal, setDebtModal] = useState(false);
  const [editingDebt, setEditingDebt] = useState<DebtRecord | null>(null);
  const [direction, setDirection] = useState<DebtDirection>('owe');
  const [personName, setPersonName] = useState('');
  const [unit, setUnit] = useState<DebtUnit>('quarterGold');
  const [totalInput, setTotalInput] = useState('');
  const [dueOn, setDueOn] = useState('');
  const [note, setNote] = useState('');
  const [debtErr, setDebtErr] = useState('');

  const [payDebt, setPayDebt] = useState<DebtRecord | null>(null);
  const [payQty, setPayQty] = useState('1');
  const [payPrice, setPayPrice] = useState('');
  const [payDate, setPayDate] = useState(todayISO());
  const [paySource, setPaySource] = useState<DebtPaymentSource>('portfolio');
  const [payAccount, setPayAccount] = useState(data.accounts[0]?.id ?? '');
  const [payNote, setPayNote] = useState('');
  const [selectedLotId, setSelectedLotId] = useState<string | null>(null);
  const [payErr, setPayErr] = useState('');

  const matchingBuyLots = useMemo(() => {
    if (!payDebt || payDebt.unit === 'TRY') return [];
    return [...data.lots]
      .filter((l) => l.assetKey === payDebt.unit && l.side === 'buy')
      .sort((a, b) => (a.occurredOn === b.occurredOn ? b.createdAt.localeCompare(a.createdAt) : b.occurredOn.localeCompare(a.occurredOn)));
  }, [data.lots, payDebt]);

  const openNewDebt = () => {
    setEditingDebt(null);
    setDirection('owe');
    setPersonName('');
    setUnit('quarterGold');
    setTotalInput('');
    setDueOn('');
    setNote('');
    setDebtErr('');
    setDebtModal(true);
  };

  const openEditDebt = (d: DebtRecord) => {
    setEditingDebt(d);
    setDirection(d.direction);
    setPersonName(d.personName);
    setUnit(d.unit);
    setTotalInput(d.unit === 'TRY' ? minorToInput(d.totalAmount) : String(d.totalAmount).replace('.', ','));
    setDueOn(d.dueOn ?? '');
    setNote(d.note ?? '');
    setDebtErr('');
    setDebtModal(true);
  };

  const submitDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    const totalAmount = unit === 'TRY' ? parseAmountToMinor(totalInput) : Number(totalInput.replace(',', '.'));
    if (!personName.trim() || !Number.isFinite(totalAmount) || totalAmount <= 0) {
      setDebtErr('Kişi adı ve geçerli miktar girin.');
      return;
    }
    await onSaveDebt({
      id: editingDebt?.id ?? uid('debt'),
      dbId: editingDebt?.dbId,
      direction,
      personName: personName.trim(),
      unit,
      totalAmount,
      dueOn: dueOn || undefined,
      note: note.trim() || undefined,
      payments: editingDebt?.payments ?? [],
      createdAt: editingDebt?.createdAt ?? new Date().toISOString(),
    });
    setDebtModal(false);
  };

  const openPaymentModal = (d: DebtRecord) => {
    setPayDebt(d);
    setPayQty('1');
    const unitPx = d.unit === 'TRY' ? 0 : market.prices[d.unit] ?? 0;
    setPayPrice(unitPx > 0 ? minorToInput(unitPx) : '');
    setPayDate(todayISO());
    setPaySource(d.unit !== 'TRY' && (holdingsMap.get(d.unit) ?? 0) > 0 ? 'portfolio' : 'account');
    setPayAccount(data.accounts[0]?.id ?? '');
    setPayNote('');
    setSelectedLotId(null);
    setPayErr('');
  };

  const submitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payDebt) return;
    const isTry = payDebt.unit === 'TRY';
    const q = isTry ? 1 : Number(payQty.replace(',', '.'));
    const unitPx = parseAmountToMinor(payPrice);
    if (!Number.isFinite(q) || q <= 0 || unitPx <= 0) {
      setPayErr('Geçerli miktar ve tutar/birim fiyat girin.');
      return;
    }
    const totalPaidMinor = isTry ? unitPx : Math.round(q * unitPx);
    if (paySource === 'portfolio' && payDebt.unit !== 'TRY') {
      const avail = holdingsMap.get(payDebt.unit) ?? 0;
      if (payDebt.direction === 'owe' && avail < q - 1e-6) {
        setPayErr(`Portföyde ${formatQuantity(avail)} ${ASSETS[payDebt.unit].unit} var, ${formatQuantity(q)} düşülemez.`);
        return;
      }
    }
    await onAddPayment(payDebt.id, {
      id: uid('dp'),
      quantity: q,
      unitPriceMinor: unitPx,
      totalPaidMinor,
      occurredOn: payDate,
      paymentSource: paySource,
      fundingAccountId: paySource === 'account' ? payAccount : undefined,
      note: payNote.trim() || undefined,
      createdAt: new Date().toISOString(),
    });
    setPayDebt(null);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold">Borç & Alacak Takibi ({data.debts.length})</h2>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Altın borcu ödemelerinde &ldquo;Portföyden düş&rdquo; seçeneği mevcut altınızdan düşer, bankadan çift düşmez
          </p>
        </div>
        <button type="button" onClick={openNewDebt} className="aurum-btn-gold px-3.5 py-2 text-xs flex items-center gap-1.5 cursor-pointer">
          <Plus size={14} />
          <span>Borç / Alacak Ekle</span>
        </button>
      </div>

      {data.debts.length === 0 ? (
        <div className="aurum-card p-10 text-center text-xs" style={{ color: 'var(--muted)' }}>
          Henüz borç veya alacak kaydı yok.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {data.debts.map((debt) => {
            const s = summarizeDebt(debt, market.prices);
            const meta = debt.unit === 'TRY' ? null : ASSETS[debt.unit];
            const isOwe = debt.direction === 'owe';
            return (
              <div key={debt.id} className="aurum-card p-5 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold">{debt.personName}</span>
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px] font-bold"
                        style={{
                          backgroundColor: isOwe ? 'var(--neg-soft)' : 'var(--pos-soft)',
                          color: isOwe ? 'var(--neg)' : 'var(--pos)',
                        }}
                      >
                        {isOwe ? 'Verecek' : 'Alacak'}
                      </span>
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                      Toplam:{' '}
                      {debt.unit === 'TRY'
                        ? formatMoney(debt.totalAmount, { hidden })
                        : `${formatQuantity(debt.totalAmount)} ${meta!.unit} ${meta!.name}`}
                      {debt.dueOn ? ` · Vade: ${formatDateTR(debt.dueOn)}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditDebt(debt)}
                      className="p-1.5 rounded-lg cursor-pointer"
                      style={{ backgroundColor: 'var(--surface2)' }}
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteDebt(debt.id)}
                      className="p-1.5 rounded-lg cursor-pointer"
                      style={{ backgroundColor: 'var(--neg-soft)', color: 'var(--neg)' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--surface2)' }}>
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.round(s.progressPct * 100)}%`,
                      backgroundColor: s.settled ? 'var(--pos)' : isOwe ? 'var(--gold)' : 'var(--pos)',
                    }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs font-semibold tabular">
                  <span>
                    Ödenen: {debt.unit === 'TRY' ? formatMoney(s.paidAmount, { hidden }) : `${formatQuantity(s.paidAmount)} ${meta!.unit}`} (%{Math.round(s.progressPct * 100)})
                  </span>
                  <span style={{ color: s.settled ? 'var(--pos)' : isOwe ? 'var(--neg)' : 'var(--pos)' }}>
                    {s.settled ? 'Tamamlandı' : `Kalan ≈ ${formatMoney(s.remainingTryMinor, { hidden })}`}
                  </span>
                </div>

                {!s.settled ? (
                  <button
                    type="button"
                    onClick={() => openPaymentModal(debt)}
                    className="aurum-btn-secondary py-2 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus size={14} style={{ color: 'var(--gold)' }} />
                    <span>{isOwe ? 'Ödeme / Teslimat Gir' : 'Tahsilat Gir'}</span>
                  </button>
                ) : null}

                {debt.payments.length > 0 ? (
                  <div className="pt-2 border-t flex flex-col gap-1.5" style={{ borderColor: 'var(--border)' }}>
                    {debt.payments.map((p) => (
                      <div
                        key={p.id}
                        className="px-3 py-2 rounded-lg flex items-center justify-between text-xs"
                        style={{ backgroundColor: 'var(--surface2)' }}
                      >
                        <div>
                          <span className="font-semibold">
                            {debt.unit === 'TRY'
                              ? formatMoney(p.totalPaidMinor, { hidden })
                              : `${formatQuantity(p.quantity)} ${meta!.unit} × ${formatMoney(p.unitPriceMinor, { hidden })}`}
                          </span>
                          <span className="ml-2" style={{ color: 'var(--muted)' }}>
                            {formatDateTR(p.occurredOn)}
                            {p.paymentSource === 'portfolio' ? ' · Portföyden' : ''}
                            {p.note ? ` · ${p.note}` : ''}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeletePayment(debt.id, p.id)}
                          className="p-1 cursor-pointer"
                          style={{ color: 'var(--neg)' }}
                          title="Ödemeyi sil"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {/* Debt Create/Edit Modal */}
      <Modal open={debtModal} title={editingDebt ? 'Borcu Düzenle' : 'Yeni Borç / Alacak'} onClose={() => setDebtModal(false)}>
        <form onSubmit={submitDebt} className="flex flex-col gap-3.5 text-xs">
          <div className="grid grid-cols-2 gap-2">
            {(['owe', 'owed'] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => setDirection(dir)}
                className="py-2 rounded-lg font-bold cursor-pointer"
                style={{
                  backgroundColor: direction === dir ? 'var(--gold-soft)' : 'var(--surface2)',
                  color: direction === dir ? 'var(--gold)' : 'var(--muted)',
                  border: `1px solid ${direction === dir ? 'var(--gold-border)' : 'var(--border)'}`,
                }}
              >
                {dir === 'owe' ? 'Borçluyum (Verecek)' : 'Alacaklıyım'}
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-semibold" style={{ color: 'var(--muted)' }}>
              Kişi / Kurum Adı
            </span>
            <input type="text" value={personName} onChange={(e) => setPersonName(e.target.value)} placeholder="ör. Abim" className="aurum-input" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                Cinsi
              </span>
              <select value={unit} onChange={(e) => setUnit(e.target.value as DebtUnit)} className="aurum-input">
                <option value="TRY">Türk Lirası (₺)</option>
                {ASSET_ORDER.map((k) => (
                  <option key={k} value={k}>
                    {ASSETS[k].name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                Miktar ({unit === 'TRY' ? '₺' : ASSETS[unit].unit})
              </span>
              <input type="text" value={totalInput} onChange={(e) => setTotalInput(e.target.value)} className="aurum-input" />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                Vade (Opsiyonel)
              </span>
              <input type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} className="aurum-input" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                Not
              </span>
              <input type="text" value={note} onChange={(e) => setNote(e.target.value)} className="aurum-input" />
            </label>
          </div>
          {debtErr ? (
            <div className="p-2 rounded-lg font-semibold" style={{ backgroundColor: 'var(--neg-soft)', color: 'var(--neg)' }}>
              {debtErr}
            </div>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setDebtModal(false)} className="aurum-btn-secondary px-4 py-2 cursor-pointer">
              İptal
            </button>
            <button type="submit" className="aurum-btn-gold px-5 py-2 cursor-pointer">
              Kaydet
            </button>
          </div>
        </form>
      </Modal>

      {/* Payment Modal */}
      <Modal
        open={Boolean(payDebt)}
        title={payDebt ? `${payDebt.personName} — Ödeme Gir` : 'Ödeme'}
        onClose={() => setPayDebt(null)}
      >
        {payDebt ? (
          <form onSubmit={submitPayment} className="flex flex-col gap-3.5 text-xs">
            <div className="grid grid-cols-2 gap-3">
              {payDebt.unit !== 'TRY' ? (
                <label className="flex flex-col gap-1">
                  <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                    Adet / Miktar ({ASSETS[payDebt.unit].unit})
                  </span>
                  <input type="text" value={payQty} onChange={(e) => setPayQty(e.target.value)} className="aurum-input" />
                </label>
              ) : null}
              <label className="flex flex-col gap-1">
                <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                  {payDebt.unit === 'TRY' ? 'Tutar (₺)' : 'Birim Fiyat (₺)'}
                </span>
                <input type="text" value={payPrice} onChange={(e) => setPayPrice(e.target.value)} className="aurum-input" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                  Tarih
                </span>
                <input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} className="aurum-input" />
              </label>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                Ödeme Kaynağı
              </span>
              <div className="grid grid-cols-3 gap-2">
                {payDebt.unit !== 'TRY' ? (
                  <button
                    type="button"
                    onClick={() => setPaySource('portfolio')}
                    className="py-2 rounded-lg font-bold cursor-pointer"
                    style={{
                      backgroundColor: paySource === 'portfolio' ? 'var(--gold-soft)' : 'var(--surface2)',
                      color: paySource === 'portfolio' ? 'var(--gold)' : 'var(--muted)',
                      border: `1px solid ${paySource === 'portfolio' ? 'var(--gold-border)' : 'var(--border)'}`,
                    }}
                  >
                    Portföyden düş
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setPaySource('account')}
                  className="py-2 rounded-lg font-bold cursor-pointer"
                  style={{
                    backgroundColor: paySource === 'account' ? 'var(--gold-soft)' : 'var(--surface2)',
                    color: paySource === 'account' ? 'var(--gold)' : 'var(--muted)',
                    border: `1px solid ${paySource === 'account' ? 'var(--gold-border)' : 'var(--border)'}`,
                  }}
                >
                  Hesaptan öde
                </button>
                <button
                  type="button"
                  onClick={() => setPaySource('none')}
                  className="py-2 rounded-lg font-bold cursor-pointer"
                  style={{
                    backgroundColor: paySource === 'none' ? 'var(--gold-soft)' : 'var(--surface2)',
                    color: paySource === 'none' ? 'var(--gold)' : 'var(--muted)',
                    border: `1px solid ${paySource === 'none' ? 'var(--gold-border)' : 'var(--border)'}`,
                  }}
                >
                  Hesaba işleme
                </button>
              </div>
              {paySource === 'portfolio' && payDebt.unit !== 'TRY' ? (
                <div
                  className="mt-1 p-3 rounded-xl flex flex-col gap-2.5 border"
                  style={{ backgroundColor: 'var(--surface2)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold flex items-center gap-1.5">
                      <Coins size={14} style={{ color: 'var(--gold)' }} />
                      <span>Portföyündeki Varlıklar</span>
                    </span>
                    <span className="font-bold tabular" style={{ color: 'var(--gold)' }}>
                      Toplam {formatMoney(totalPortfolioMinor, { hidden })}
                    </span>
                  </div>

                  {valuedPortfolio.length === 0 ? (
                    <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                      Portföyünde henüz aktif altın veya döviz yok.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {valuedPortfolio.map((h) => {
                        const hm = ASSETS[h.assetKey];
                        const isTarget = h.assetKey === payDebt.unit;
                        return (
                          <div
                            key={h.assetKey}
                            className="px-2.5 py-1.5 rounded-lg border text-[11px]"
                            style={{
                              backgroundColor: isTarget ? 'var(--gold-soft)' : 'var(--surface)',
                              borderColor: isTarget ? 'var(--gold-border)' : 'var(--border)',
                              color: isTarget ? 'var(--gold)' : 'var(--text)',
                            }}
                          >
                            <span className="font-bold">
                              {hm.name}: {formatQuantity(h.quantity)} {hm.unit}
                            </span>{' '}
                            <span style={{ color: 'var(--muted)' }}>({formatMoney(h.marketValueMinor, { hidden })})</span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {payDebt.direction === 'owe' && (holdingsMap.get(payDebt.unit) ?? 0) > 0 ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        Bankadan tekrar düşülmez.
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const rem = summarizeDebt(payDebt, market.prices).remainingAmount;
                          const fill = Math.min(rem, holdingsMap.get(payDebt.unit) ?? 0);
                          setPayQty(String(fill).replace('.', ','));
                        }}
                        className="px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer"
                        style={{ backgroundColor: 'var(--gold-soft)', color: 'var(--gold)', border: '1px solid var(--gold-border)' }}
                      >
                        Kalanı Doldur
                      </button>
                    </div>
                  ) : null}

                  {payDebt.direction === 'owe' && matchingBuyLots.length > 0 ? (
                    <div className="flex flex-col gap-1.5 pt-1 border-t" style={{ borderColor: 'var(--border)' }}>
                      <span className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        Alış Kayıtlarından Seç (Tıkla → Doldur)
                      </span>
                      <div className="flex flex-col gap-1 max-h-32 overflow-y-auto">
                        {matchingBuyLots.slice(0, 6).map((l) => {
                          const selected = selectedLotId === l.id;
                          const lm = ASSETS[l.assetKey];
                          const accName = l.fundingAccountId
                            ? data.accounts.find((a) => a.id === l.fundingAccountId)?.name
                            : undefined;
                          return (
                            <button
                              key={l.id}
                              type="button"
                              onClick={() => {
                                setSelectedLotId(l.id);
                                const rem = summarizeDebt(payDebt, market.prices).remainingAmount;
                                const avail = holdingsMap.get(payDebt.unit) ?? l.quantity;
                                const fillQty = Math.min(l.quantity, Math.max(0.0001, avail), rem || l.quantity);
                                setPayQty(String(Number(fillQty.toFixed(4))).replace('.', ','));
                                setPayPrice(minorToInput(l.unitPriceMinor));
                                if (l.note && !payNote.trim()) setPayNote(`${l.note} portföyünden`);
                              }}
                              className="px-2.5 py-2 rounded-lg text-left flex items-center justify-between gap-2 border cursor-pointer"
                              style={{
                                backgroundColor: selected ? 'var(--gold-soft)' : 'var(--surface)',
                                borderColor: selected ? 'var(--gold-border)' : 'var(--border)',
                              }}
                            >
                              <div className="text-[11px]">
                                <span className="font-bold">
                                  {formatQuantity(l.quantity)} {lm.unit} · {formatMoney(l.unitPriceMinor)}
                                </span>
                                <span className="ml-2" style={{ color: 'var(--muted)' }}>
                                  {formatDateTR(l.occurredOn)}
                                  {accName ? ` · ${accName}` : ''}
                                  {l.note ? ` · ${l.note}` : ''}
                                </span>
                              </div>
                              {selected ? <Check size={14} style={{ color: 'var(--gold)' }} /> : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
              {paySource === 'account' ? (
                <select value={payAccount} onChange={(e) => setPayAccount(e.target.value)} className="aurum-input mt-1">
                  {data.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                Not
              </span>
              <input type="text" value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder="ör. Elden teslim" className="aurum-input" />
            </label>

            {payErr ? (
              <div className="p-2 rounded-lg font-semibold" style={{ backgroundColor: 'var(--neg-soft)', color: 'var(--neg)' }}>
                {payErr}
              </div>
            ) : null}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPayDebt(null)} className="aurum-btn-secondary px-4 py-2 cursor-pointer">
                İptal
              </button>
              <button type="submit" className="aurum-btn-gold px-5 py-2 cursor-pointer">
                Kaydet
              </button>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}

export function GoalsSection({
  data,
  hidden,
  onSaveGoal,
  onDeleteGoal,
}: {
  data: AurumSnapshot;
  hidden: boolean;
  onSaveGoal: (goal: Goal) => Promise<void>;
  onDeleteGoal: (id: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('');
  const [saved, setSaved] = useState('');
  const [targetOn, setTargetOn] = useState('');
  const [err, setErr] = useState('');

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setTarget('');
    setSaved('');
    setTargetOn('');
    setErr('');
    setOpen(true);
  };

  const openEdit = (g: Goal) => {
    setEditing(g);
    setTitle(g.title);
    setTarget(minorToInput(g.targetMinor));
    setSaved(minorToInput(g.savedMinor));
    setTargetOn(g.targetOn ?? '');
    setErr('');
    setOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetMinor = parseAmountToMinor(target);
    if (!title.trim() || targetMinor <= 0) {
      setErr('Hedef adı ve geçerli hedef tutar girin.');
      return;
    }
    await onSaveGoal({
      id: editing?.id ?? uid('goal'),
      dbId: editing?.dbId,
      title: title.trim(),
      icon: editing?.icon ?? 'Plane',
      targetMinor,
      savedMinor: parseAmountToMinor(saved),
      targetOn: targetOn || undefined,
      createdAt: editing?.createdAt ?? new Date().toISOString(),
    });
    setOpen(false);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold">Tasarruf Hedefleri ({data.goals.length})</h2>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Birikim hedeflerini ekleyin, düzenleyin ve katkı yapın
          </p>
        </div>
        <button type="button" onClick={openNew} className="aurum-btn-gold px-3.5 py-2 text-xs flex items-center gap-1.5 cursor-pointer">
          <Plus size={14} />
          <span>Yeni Hedef</span>
        </button>
      </div>

      {data.goals.length === 0 ? (
        <div className="aurum-card p-10 text-center text-xs" style={{ color: 'var(--muted)' }}>
          Henüz hedef yok.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {data.goals.map((g) => {
            const pct = g.targetMinor > 0 ? Math.min(100, Math.round((g.savedMinor / g.targetMinor) * 100)) : 0;
            return (
              <div key={g.id} className="aurum-card p-5 flex flex-col gap-3">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-sm font-bold">{g.title}</div>
                    <div className="text-xs" style={{ color: 'var(--muted)' }}>
                      {g.targetOn ? `Hedef: ${formatDateTR(g.targetOn)}` : 'Süresiz'}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => openEdit(g)} className="p-1.5 rounded-lg cursor-pointer" style={{ backgroundColor: 'var(--surface2)' }}>
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteGoal(g.id)}
                      className="p-1.5 rounded-lg cursor-pointer"
                      style={{ backgroundColor: 'var(--neg-soft)', color: 'var(--neg)' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--surface2)' }}>
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: 'var(--gold)' }} />
                </div>
                <div className="flex justify-between text-xs font-bold tabular">
                  <span>{formatMoney(g.savedMinor, { hidden })}</span>
                  <span style={{ color: 'var(--muted)' }}>
                    / {formatMoney(g.targetMinor, { hidden })} (%{pct})
                  </span>
                </div>
                <div className="flex gap-2 pt-1">
                  {[50_000, 100_000].map((delta) => (
                    <button
                      key={delta}
                      type="button"
                      onClick={() => onSaveGoal({ ...g, savedMinor: g.savedMinor + delta })}
                      className="aurum-btn-secondary flex-1 py-1.5 text-xs cursor-pointer"
                    >
                      +{formatMoney(delta)}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={open} title={editing ? 'Hedefi Düzenle' : 'Yeni Hedef'} onClose={() => setOpen(false)}>
        <form onSubmit={submit} className="flex flex-col gap-3.5 text-xs">
          <label className="flex flex-col gap-1">
            <span className="font-semibold" style={{ color: 'var(--muted)' }}>
              Hedef Adı
            </span>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="aurum-input" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                Hedef Tutar (₺)
              </span>
              <input type="text" value={target} onChange={(e) => setTarget(e.target.value)} className="aurum-input" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                Mevcut Birikim (₺)
              </span>
              <input type="text" value={saved} onChange={(e) => setSaved(e.target.value)} className="aurum-input" />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-semibold" style={{ color: 'var(--muted)' }}>
              Hedef Tarihi (Opsiyonel)
            </span>
            <input type="date" value={targetOn} onChange={(e) => setTargetOn(e.target.value)} className="aurum-input" />
          </label>
          {err ? (
            <div className="p-2 rounded-lg font-semibold" style={{ backgroundColor: 'var(--neg-soft)', color: 'var(--neg)' }}>
              {err}
            </div>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="aurum-btn-secondary px-4 py-2 cursor-pointer">
              İptal
            </button>
            <button type="submit" className="aurum-btn-gold px-5 py-2 cursor-pointer">
              Kaydet
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
