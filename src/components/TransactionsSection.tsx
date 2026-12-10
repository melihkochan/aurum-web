import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Paperclip, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  addMonthsKey,
  computeGrossFromNet,
  formatDateTR,
  formatMoney,
  formatMonthTR,
  formatQuantity,
  lotTotalMinor,
  minorToInput,
  monthKey,
  monthlyOutflowBreakdown,
  parseAmountToMinor,
  todayISO,
} from '../lib/engine';
import { getSignedDocumentUrl, uid } from '../lib/dataService';
import { ASSETS } from '../lib/market';
import {
  DEFAULT_CATEGORIES,
  getSubcategoriesForCategory,
  type Account,
  type AssetLot,
  type AurumSnapshot,
  type DebtPayment,
  type DebtRecord,
  type Transaction,
  type TransactionDeduction,
  type TransactionLineItem,
  type TxKind,
} from '../lib/types';
import { DateRangePicker, type DatePreset } from './beui/DateRangePicker';
import { ImageViewer } from './beui/ImageViewer';
import { Modal } from './Modal';

type FilterKind = 'all' | TxKind | 'gold_debt';

type UnifiedRow =
  | {
      rowKind: 'tx';
      id: string;
      occurredOn: string;
      sortKey: string;
      categoryLabel: string;
      badge?: string;
      accountLabel: string;
      description: string;
      signedMinor: number;
      signed: boolean;
      tone: 'pos' | 'neg' | 'neutral';
      tx: Transaction;
    }
  | {
      rowKind: 'lot';
      id: string;
      occurredOn: string;
      sortKey: string;
      categoryLabel: string;
      badge?: string;
      accountLabel: string;
      description: string;
      signedMinor: number;
      signed: boolean;
      tone: 'pos' | 'neg';
      lot: AssetLot;
    }
  | {
      rowKind: 'debt_payment';
      id: string;
      occurredOn: string;
      sortKey: string;
      categoryLabel: string;
      badge?: string;
      accountLabel: string;
      description: string;
      signedMinor: number;
      signed: boolean;
      tone: 'pos' | 'neg';
      debt: DebtRecord;
      payment: DebtPayment;
    };

interface TransactionsSectionProps {
  data: AurumSnapshot;
  hidden: boolean;
  onSaveTx: (tx: Transaction) => Promise<void>;
  onDeleteTx: (txId: string) => Promise<void>;
  onDeleteLot?: (lotId: string) => Promise<void>;
  onNavigate?: (tab: string) => void;
}

export function TransactionsSection({
  data,
  hidden,
  onSaveTx,
  onDeleteTx,
  onDeleteLot,
  onNavigate,
}: TransactionsSectionProps) {
  const today = todayISO();
  const [month, setMonth] = useState(monthKey(today));
  const [datePreset, setDatePreset] = useState<DatePreset>('month');
  const [rangeStart, setRangeStart] = useState(today);
  const [rangeEnd, setRangeEnd] = useState(today);
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<FilterKind>('all');
  const [viewer, setViewer] = useState<{ title: string; url: string; mimeType: string } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [kind, setKind] = useState<TxKind>('expense');
  const [amountInput, setAmountInput] = useState('');
  const [accountId, setAccountId] = useState(data.accounts[0]?.id ?? '');
  const [toAccountId, setToAccountId] = useState(data.accounts[1]?.id ?? '');
  const [categoryId, setCategoryId] = useState('grocery');
  const [subcategory, setSubcategory] = useState('');
  const [occurredOn, setOccurredOn] = useState(today);
  const [note, setNote] = useState('');
  const [deductions, setDeductions] = useState<TransactionDeduction[]>([]);
  const [dedLabel, setDedLabel] = useState('');
  const [dedAmount, setDedAmount] = useState('');
  const [lineItems, setLineItems] = useState<TransactionLineItem[]>([]);
  const [itemLabel, setItemLabel] = useState('');
  const [itemAmount, setItemAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const matchesDate = (iso: string): boolean => {
    if (datePreset === 'month') return monthKey(iso) === month;
    if (datePreset === 'all') return true;
    if (datePreset === 'custom') return iso >= rangeStart && iso <= rangeEnd;
    const days = datePreset === '7d' ? 7 : 30;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const cutoffIso = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, '0')}-${String(cutoff.getDate()).padStart(2, '0')}`;
    return iso >= cutoffIso;
  };

  const openAttachedDoc = async (docId: string) => {
    const doc = data.documents.find((d) => d.id === docId);
    if (!doc?.storagePath) return;
    const url = await getSignedDocumentUrl(doc.storagePath);
    setViewer({ title: doc.title, url, mimeType: doc.mimeType });
  };

  const filtered = useMemo<UnifiedRow[]>(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    const rows: UnifiedRow[] = [];

    if (kindFilter !== 'gold_debt') {
      for (const t of data.transactions) {
        if (!matchesDate(t.occurredOn)) continue;
        if (kindFilter !== 'all' && t.kind !== kindFilter) continue;
        const cat = DEFAULT_CATEGORIES.find((c) => c.id === t.categoryId)?.name ?? (t.kind === 'transfer' ? 'Transfer' : 'Diğer');
        const acc = data.accounts.find((a) => a.id === t.accountId)?.name ?? 'Hesap';
        const toAcc = t.toAccountId ? data.accounts.find((a) => a.id === t.toAccountId)?.name : undefined;
        if (q) {
          const li = (t.lineItems ?? []).some((x) => x.label.toLocaleLowerCase('tr-TR').includes(q));
          const hit =
            (t.note ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
            (t.subcategory ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
            cat.toLocaleLowerCase('tr-TR').includes(q) ||
            acc.toLocaleLowerCase('tr-TR').includes(q) ||
            li;
          if (!hit) continue;
        }
        rows.push({
          rowKind: 'tx',
          id: t.id,
          occurredOn: t.occurredOn,
          sortKey: t.createdAt,
          categoryLabel: cat,
          badge: t.subcategory,
          accountLabel: toAcc ? `${acc} → ${toAcc}` : acc,
          description: t.note || '—',
          signedMinor: t.kind === 'expense' ? -t.amountMinor : t.amountMinor,
          signed: t.kind !== 'transfer',
          tone: t.kind === 'income' ? 'pos' : t.kind === 'expense' ? 'neg' : 'neutral',
          tx: t,
        });
      }
    }

    if (kindFilter === 'all' || kindFilter === 'gold_debt' || kindFilter === 'expense' || kindFilter === 'income') {
      for (const lot of data.lots) {
        if (!matchesDate(lot.occurredOn)) continue;
        if (kindFilter === 'expense' && (lot.side !== 'buy' || !lot.fundingAccountId)) continue;
        if (kindFilter === 'income' && (lot.side !== 'sell' || !lot.fundingAccountId)) continue;
        const meta = ASSETS[lot.assetKey];
        const acc = lot.fundingAccountId ? data.accounts.find((a) => a.id === lot.fundingAccountId)?.name ?? 'Hesap' : 'Portföy';
        if (q) {
          const hit =
            meta.name.toLocaleLowerCase('tr-TR').includes(q) ||
            (lot.note ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
            acc.toLocaleLowerCase('tr-TR').includes(q) ||
            'altın döviz portföy'.includes(q);
          if (!hit) continue;
        }
        const total = lotTotalMinor(lot);
        rows.push({
          rowKind: 'lot',
          id: `lot-${lot.id}`,
          occurredOn: lot.occurredOn,
          sortKey: lot.createdAt,
          categoryLabel: 'Altın & Döviz',
          badge: `${meta.name} · ${lot.side === 'buy' ? 'Alış' : 'Satış'}`,
          accountLabel: acc,
          description: `${formatQuantity(lot.quantity)} ${meta.unit} × ${formatMoney(lot.unitPriceMinor)}${lot.note ? ` · ${lot.note}` : ''}`,
          signedMinor: lot.side === 'buy' ? -total : total,
          signed: true,
          tone: lot.side === 'buy' ? 'neg' : 'pos',
          lot,
        });
      }

      for (const debt of data.debts) {
        const meta = debt.unit !== 'TRY' ? ASSETS[debt.unit] : null;
        for (const p of debt.payments) {
          if (!matchesDate(p.occurredOn)) continue;
          if (kindFilter === 'expense' && (debt.direction !== 'owe' || p.paymentSource === 'portfolio' || !p.fundingAccountId)) {
            continue;
          }
          if (kindFilter === 'income' && (debt.direction !== 'owed' || p.paymentSource === 'portfolio' || !p.fundingAccountId)) {
            continue;
          }
          const acc =
            p.paymentSource === 'portfolio'
              ? 'Portföyden düşüldü'
              : p.fundingAccountId
                ? data.accounts.find((a) => a.id === p.fundingAccountId)?.name ?? 'Hesap'
                : 'Hesaba işlenmedi';
          if (q) {
            const hit =
              debt.personName.toLocaleLowerCase('tr-TR').includes(q) ||
              (p.note ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
              (meta?.name ?? 'TL').toLocaleLowerCase('tr-TR').includes(q) ||
              acc.toLocaleLowerCase('tr-TR').includes(q) ||
              'borç ödeme tahsilat'.includes(q);
            if (!hit) continue;
          }
          rows.push({
            rowKind: 'debt_payment',
            id: `dp-${debt.id}-${p.id}`,
            occurredOn: p.occurredOn,
            sortKey: p.createdAt,
            categoryLabel: debt.direction === 'owe' ? 'Borç Ödemesi' : 'Tahsilat',
            badge: debt.personName,
            accountLabel: acc,
            description: `${meta ? `${formatQuantity(p.quantity)} ${meta.unit} ${meta.short}` : 'TL'}${p.note ? ` · ${p.note}` : ''}`,
            signedMinor: debt.direction === 'owe' ? -p.totalPaidMinor : p.totalPaidMinor,
            signed: true,
            tone: debt.direction === 'owe' ? 'neg' : 'pos',
            debt,
            payment: p,
          });
        }
      }
    }

    return rows.sort((a, b) => (a.occurredOn === b.occurredOn ? b.sortKey.localeCompare(a.sortKey) : b.occurredOn.localeCompare(a.occurredOn)));
  }, [data.transactions, data.lots, data.debts, data.accounts, month, datePreset, rangeStart, rangeEnd, query, kindFilter]);

  const outflow = useMemo(
    () => monthlyOutflowBreakdown(data.transactions, data.debts, data.lots, month),
    [data.transactions, data.debts, data.lots, month],
  );

  const openNew = () => {
    setEditingTx(null);
    setKind('expense');
    setAmountInput('');
    setAccountId(data.accounts[0]?.id ?? '');
    setToAccountId(data.accounts[1]?.id ?? data.accounts[0]?.id ?? '');
    setCategoryId('grocery');
    setSubcategory('');
    setOccurredOn(today);
    setNote('');
    setDeductions([]);
    setLineItems([]);
    setErr('');
    setModalOpen(true);
  };

  const openEdit = (tx: Transaction) => {
    setEditingTx(tx);
    setKind(tx.kind);
    setAmountInput(minorToInput(tx.amountMinor));
    setAccountId(tx.accountId);
    setToAccountId(tx.toAccountId ?? data.accounts[0]?.id ?? '');
    setCategoryId(tx.categoryId ?? (tx.kind === 'income' ? 'salary' : 'other'));
    setSubcategory(tx.subcategory ?? '');
    setOccurredOn(tx.occurredOn);
    setNote(tx.note ?? '');
    setDeductions(tx.deductions ?? []);
    setLineItems(tx.lineItems ?? []);
    setErr('');
    setModalOpen(true);
  };

  const addDeduction = () => {
    const m = parseAmountToMinor(dedAmount);
    if (!dedLabel.trim() || m <= 0) return;
    setDeductions((prev) => [...prev, { id: uid('ded'), label: dedLabel.trim(), amountMinor: m }]);
    setDedLabel('');
    setDedAmount('');
  };

  const addLineItem = () => {
    const m = parseAmountToMinor(itemAmount);
    if (!itemLabel.trim() || m <= 0) return;
    const next = [...lineItems, { id: uid('li'), label: itemLabel.trim(), amountMinor: m }];
    setLineItems(next);
    setItemLabel('');
    setItemAmount('');
    if (!amountInput.trim()) {
      const sum = next.reduce((s, x) => s + x.amountMinor, 0);
      setAmountInput(minorToInput(sum));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountMinor = parseAmountToMinor(amountInput);
    if (!accountId) {
      setErr('Lütfen bir hesap seçin.');
      return;
    }
    if (amountMinor <= 0) {
      setErr('Geçerli bir tutar girin.');
      return;
    }
    if (kind === 'transfer' && accountId === toAccountId) {
      setErr('Transfer için farklı iki hesap seçin.');
      return;
    }
    const grossInfo =
      kind === 'income' && deductions.length > 0 ? computeGrossFromNet(amountMinor, deductions) : null;

    const payload: Transaction = {
      id: editingTx?.id ?? uid('tx'),
      dbId: editingTx?.dbId,
      kind,
      amountMinor,
      grossMinor: grossInfo ? grossInfo.grossMinor : undefined,
      deductions: kind === 'income' && deductions.length > 0 ? deductions : undefined,
      accountId,
      toAccountId: kind === 'transfer' ? toAccountId : undefined,
      categoryId: kind === 'transfer' ? undefined : categoryId,
      subcategory: kind === 'expense' && subcategory.trim() ? subcategory.trim() : undefined,
      lineItems: kind === 'expense' && lineItems.length > 0 ? lineItems : undefined,
      note: note.trim() || undefined,
      occurredOn,
      status: editingTx?.status ?? 'done',
      recurringId: editingTx?.recurringId,
      createdAt: editingTx?.createdAt ?? new Date().toISOString(),
    };

    setSaving(true);
    setErr('');
    try {
      await onSaveTx(payload);
      setModalOpen(false);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Kayıt başarısız.');
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    const headers = ['Tarih', 'Tür', 'Kategori', 'Alt Kalem', 'Hesap', 'Tutar (TL)', 'Not'];
    const rows = filtered.map((r) => {
      return [
        r.occurredOn,
        r.rowKind,
        r.categoryLabel,
        r.badge ?? '',
        r.accountLabel,
        `${(r.signedMinor / 100).toFixed(2)}`,
        r.description.replace(/"/g, '""'),
      ]
        .map((v) => `"${v}"`)
        .join(',');
    });
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aurum-islemler-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const catOptions = DEFAULT_CATEGORIES.filter((c) => c.kind === (kind === 'income' ? 'income' : 'expense'));
  const subChips = kind === 'expense' ? getSubcategoriesForCategory(categoryId, data.customSubcategories) : [];

  return (
    <div className="flex flex-col gap-5">
      {/* Header Controls */}
      <div className="aurum-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMonth((m) => addMonthsKey(m, -1))}
            className="aurum-btn-secondary p-2 cursor-pointer"
            aria-label="Önceki ay"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="text-sm font-bold min-w-[120px] text-center">{formatMonthTR(month)}</span>
          <button
            type="button"
            onClick={() => setMonth((m) => addMonthsKey(m, 1))}
            className="aurum-btn-secondary p-2 cursor-pointer"
            aria-label="Sonraki ay"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold tabular">
          <span style={{ color: 'var(--pos)' }}>Gelir: {formatMoney(outflow.incomeMinor, { hidden })}</span>
          <span style={{ color: 'var(--neg)' }}>Gider: {formatMoney(outflow.expenseMinor, { hidden })}</span>
          <span style={{ color: 'var(--gold)' }}>Altın/Döviz: {formatMoney(outflow.assetBuyMinor, { hidden })}</span>
          <span style={{ color: 'var(--warning)' }}>Borç: {formatMoney(outflow.debtPaidTotalMinor, { hidden })}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="aurum-btn-secondary px-3 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Download size={14} />
            <span>CSV İndir</span>
          </button>
          <button
            type="button"
            onClick={openNew}
            className="aurum-btn-gold px-3.5 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} />
            <span>Yeni İşlem</span>
          </button>
        </div>
      </div>

      {/* Filter Bar + Date Range Picker */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DateRangePicker
          preset={datePreset}
          startDate={rangeStart}
          endDate={rangeEnd}
          onPresetChange={setDatePreset}
          onRangeChange={(s, e) => {
            setRangeStart(s);
            setRangeEnd(e);
          }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="İşlem, alt kalem, ürün (Kola, Ekmek) veya not ara…"
            className="aurum-input pl-9"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {(
            [
              { k: 'all', l: 'Tümü' },
              { k: 'income', l: 'Gelir' },
              { k: 'expense', l: 'Gider' },
              { k: 'gold_debt', l: 'Altın & Borç' },
              { k: 'transfer', l: 'Transfer' },
            ] as const
          ).map((f) => (
            <button
              key={f.k}
              type="button"
              onClick={() => setKindFilter(f.k)}
              className="px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: kindFilter === f.k ? 'var(--gold-soft)' : 'var(--surface)',
                color: kindFilter === f.k ? 'var(--gold)' : 'var(--muted)',
                border: `1px solid ${kindFilter === f.k ? 'var(--gold-border)' : 'var(--border)'}`,
              }}
            >
              {f.l}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="aurum-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}>
                <th className="py-3 px-4 font-semibold">Tarih</th>
                <th className="py-3 px-4 font-semibold">Kategori / Alt Kalem</th>
                <th className="py-3 px-4 font-semibold">Hesap</th>
                <th className="py-3 px-4 font-semibold">Açıklama & Detay</th>
                <th className="py-3 px-4 font-semibold text-right">Tutar</th>
                <th className="py-3 px-4 font-semibold text-right">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center" style={{ color: 'var(--muted)' }}>
                    Bu filtreye uygun işlem kaydı bulunamadı.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr key={row.id} className="hover:opacity-95">
                    <td className="py-3 px-4 whitespace-nowrap">{formatDateTR(row.occurredOn)}</td>
                    <td className="py-3 px-4">
                      <span className="font-bold">{row.categoryLabel}</span>
                      {row.badge ? (
                        <span
                          className="ml-2 px-2 py-0.5 rounded-full text-[11px]"
                          style={{ backgroundColor: 'var(--surface2)', color: 'var(--gold)' }}
                        >
                          {row.badge}
                        </span>
                      ) : null}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap" style={{ color: 'var(--muted)' }}>
                      {row.accountLabel}
                    </td>
                    <td className="py-3 px-4">
                      <div>{row.description}</div>
                      {row.rowKind === 'tx' && row.tx.deductions && row.tx.deductions.length > 0 ? (
                        <div className="text-[11px] mt-0.5" style={{ color: 'var(--warning)' }}>
                          Brüt: {formatMoney(row.tx.grossMinor ?? row.tx.amountMinor, { hidden })} ·{' '}
                          {row.tx.deductions.map((d) => `${d.label} ${formatMoney(d.amountMinor, { hidden })}`).join(', ')}
                        </div>
                      ) : null}
                      {row.rowKind === 'tx' && row.tx.lineItems && row.tx.lineItems.length > 0 ? (
                        <div className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
                          Ürünler: {row.tx.lineItems.map((l) => `${l.label} ${formatMoney(l.amountMinor, { hidden })}`).join(' · ')}
                        </div>
                      ) : null}
                      {row.rowKind === 'tx'
                        ? data.documents
                            .filter((d) => d.transactionId === row.tx.id)
                            .map((d) => (
                              <button
                                key={d.id}
                                type="button"
                                onClick={() => openAttachedDoc(d.id)}
                                className="mt-1 mr-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer"
                                style={{ backgroundColor: 'var(--gold-soft)', color: 'var(--gold)' }}
                              >
                                <Paperclip size={11} />
                                <span>{d.title}</span>
                              </button>
                            ))
                        : null}
                    </td>
                    <td
                      className="py-3 px-4 text-right font-bold tabular whitespace-nowrap"
                      style={{
                        color:
                          row.tone === 'pos' ? 'var(--pos)' : row.tone === 'neg' ? 'var(--neg)' : 'var(--text)',
                      }}
                    >
                      {formatMoney(row.signedMinor, { signed: row.signed, hidden })}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {row.rowKind === 'tx' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(row.tx)}
                            className="p-1.5 rounded-lg cursor-pointer"
                            style={{ backgroundColor: 'var(--surface2)' }}
                            title="Düzenle"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTx(row.tx.id)}
                            className="p-1.5 rounded-lg cursor-pointer"
                            style={{ backgroundColor: 'var(--neg-soft)', color: 'var(--neg)' }}
                            title="Sil"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ) : row.rowKind === 'lot' ? (
                        <div className="inline-flex items-center gap-1.5">
                          {onNavigate ? (
                            <button
                              type="button"
                              onClick={() => onNavigate('assets')}
                              className="px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                              style={{ backgroundColor: 'var(--surface2)', color: 'var(--gold)' }}
                            >
                              Portföy
                            </button>
                          ) : null}
                          {onDeleteLot ? (
                            <button
                              type="button"
                              onClick={() => onDeleteLot(row.lot.id)}
                              className="p-1.5 rounded-lg cursor-pointer"
                              style={{ backgroundColor: 'var(--neg-soft)', color: 'var(--neg)' }}
                              title="Lotu Sil"
                            >
                              <Trash2 size={13} />
                            </button>
                          ) : null}
                        </div>
                      ) : onNavigate ? (
                        <button
                          type="button"
                          onClick={() => onNavigate('debts')}
                          className="px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                          style={{ backgroundColor: 'var(--surface2)', color: 'var(--gold)' }}
                        >
                          Borca git
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        title={editingTx ? 'İşlemi Düzenle' : 'Yeni İşlem Ekle'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 text-xs">
          <div className="grid grid-cols-3 gap-2">
            {(['expense', 'income', 'transfer'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setKind(k);
                  if (k === 'income') setCategoryId('salary');
                  else if (k === 'expense') setCategoryId('grocery');
                }}
                className="py-2 rounded-lg font-bold cursor-pointer"
                style={{
                  backgroundColor: kind === k ? 'var(--gold-soft)' : 'var(--surface2)',
                  color: kind === k ? 'var(--gold)' : 'var(--muted)',
                  border: `1px solid ${kind === k ? 'var(--gold-border)' : 'var(--border)'}`,
                }}
              >
                {k === 'expense' ? 'Gider' : k === 'income' ? 'Gelir' : 'Transfer'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                {kind === 'income' ? 'Hesaba Yatan Net Tutar (₺)' : 'Tutar (₺)'}
              </span>
              <input
                type="text"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="ör. 31764"
                className="aurum-input"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                Tarih
              </span>
              <input
                type="date"
                value={occurredOn}
                onChange={(e) => setOccurredOn(e.target.value)}
                className="aurum-input"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                {kind === 'transfer' ? 'Çıkış Hesabı' : 'Hesap'}
              </span>
              <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="aurum-input">
                {data.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>

            {kind === 'transfer' ? (
              <label className="flex flex-col gap-1">
                <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                  Hedef Hesap
                </span>
                <select value={toAccountId} onChange={(e) => setToAccountId(e.target.value)} className="aurum-input">
                  {data.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="flex flex-col gap-1">
                <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                  Kategori
                </span>
                <select
                  value={categoryId}
                  onChange={(e) => {
                    setCategoryId(e.target.value);
                    setSubcategory('');
                  }}
                  className="aurum-input"
                >
                  {catOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {kind === 'expense' ? (
            <div className="flex flex-col gap-2 p-3 rounded-xl" style={{ backgroundColor: 'var(--surface2)' }}>
              <span className="font-bold">Alt Kategori & Fiş / Ürün Detayı</span>
              {subChips.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {subChips.map((sub) => (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setSubcategory(subcategory === sub ? '' : sub)}
                      className="px-2.5 py-1 rounded-full cursor-pointer font-semibold"
                      style={{
                        backgroundColor: subcategory === sub ? 'var(--gold-soft)' : 'var(--surface)',
                        color: subcategory === sub ? 'var(--gold)' : 'var(--muted)',
                        border: `1px solid ${subcategory === sub ? 'var(--gold-border)' : 'var(--border)'}`,
                      }}
                    >
                      {sub}
                    </button>
                  ))}
                </div>
              ) : null}
              <input
                type="text"
                value={subcategory}
                onChange={(e) => setSubcategory(e.target.value)}
                placeholder="Özel alt kalem (ör. İnternet, Su, Kola)"
                className="aurum-input"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={itemLabel}
                  onChange={(e) => setItemLabel(e.target.value)}
                  placeholder="Ürün adı (ör. Kola)"
                  className="aurum-input flex-1"
                />
                <input
                  type="text"
                  value={itemAmount}
                  onChange={(e) => setItemAmount(e.target.value)}
                  placeholder="₺"
                  className="aurum-input w-24"
                />
                <button type="button" onClick={addLineItem} className="aurum-btn-secondary px-3 cursor-pointer">
                  Ekle
                </button>
              </div>
              {lineItems.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {lineItems.map((li) => (
                    <span
                      key={li.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg"
                      style={{ backgroundColor: 'var(--surface)' }}
                    >
                      {li.label}: {formatMoney(li.amountMinor)}
                      <button
                        type="button"
                        onClick={() => setLineItems((p) => p.filter((x) => x.id !== li.id))}
                        className="cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {kind === 'income' ? (
            <div className="flex flex-col gap-2 p-3 rounded-xl" style={{ backgroundColor: 'var(--surface2)' }}>
              <span className="font-bold">Kesintiler (Bilgi Amaçlı — Net Maaştan Düşülmez)</span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={dedLabel}
                  onChange={(e) => setDedLabel(e.target.value)}
                  placeholder="Kesinti (ör. İcra, BES)"
                  className="aurum-input flex-1"
                />
                <input
                  type="text"
                  value={dedAmount}
                  onChange={(e) => setDedAmount(e.target.value)}
                  placeholder="₺"
                  className="aurum-input w-24"
                />
                <button type="button" onClick={addDeduction} className="aurum-btn-secondary px-3 cursor-pointer">
                  Ekle
                </button>
              </div>
              {deductions.length > 0 ? (
                <div className="flex flex-col gap-1">
                  {deductions.map((d) => (
                    <div key={d.id} className="flex items-center justify-between px-2 py-1 rounded" style={{ backgroundColor: 'var(--surface)' }}>
                      <span>
                        {d.label}: {formatMoney(d.amountMinor)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDeductions((p) => p.filter((x) => x.id !== d.id))}
                        className="cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--gold)' }}>
                    Hesaplanan Brüt:{' '}
                    {formatMoney(computeGrossFromNet(parseAmountToMinor(amountInput), deductions).grossMinor)}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          <label className="flex flex-col gap-1">
            <span className="font-semibold" style={{ color: 'var(--muted)' }}>
              Not
            </span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="İsteğe bağlı açıklama"
              className="aurum-input"
            />
          </label>

          {err ? (
            <div className="p-2.5 rounded-lg font-semibold" style={{ backgroundColor: 'var(--neg-soft)', color: 'var(--neg)' }}>
              {err}
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="aurum-btn-secondary px-4 py-2 cursor-pointer">
              İptal
            </button>
            <button type="submit" disabled={saving} className="aurum-btn-gold px-5 py-2 cursor-pointer disabled:opacity-60">
              {saving ? 'Kaydediliyor…' : 'Kaydet'}
            </button>
          </div>
        </form>
      </Modal>

      <ImageViewer
        open={Boolean(viewer)}
        title={viewer?.title ?? ''}
        url={viewer?.url ?? null}
        mimeType={viewer?.mimeType}
        onClose={() => setViewer(null)}
      />
    </div>
  );
}
