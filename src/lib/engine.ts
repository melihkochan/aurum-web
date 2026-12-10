import { ASSETS } from './market';
import {
  DEFAULT_CATEGORIES,
  type Account,
  type AssetKey,
  type AssetLot,
  type DebtRecord,
  type ISODate,
  type PriceMap,
  type Transaction,
  type TransactionDeduction,
} from './types';

const EPS = 1e-9;

export const TR_MONTHS = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

export function todayISO(): ISODate {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function monthKey(iso: ISODate): string {
  return iso.slice(0, 7);
}

export function addMonthsKey(key: string, delta: number): string {
  const [ys, ms] = key.split('-');
  const d = new Date(Number(ys), Number(ms) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthTR(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return `${TR_MONTHS[(m ?? 1) - 1] ?? ''} ${y}`;
}

export function formatDateTR(iso: ISODate): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d ?? 1} ${TR_MONTHS[(m ?? 1) - 1] ?? ''} ${y ?? ''}`;
}

export function formatMoney(minor: number, opts?: { decimals?: boolean; signed?: boolean; hidden?: boolean }): string {
  if (opts?.hidden) return '••••';
  const decimals = opts?.decimals ?? false;
  const neg = minor < 0;
  const absTl = Math.abs(minor) / 100;
  const formatted = new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
  }).format(absTl);
  const sign = neg ? '-' : opts?.signed && minor > 0 ? '+' : '';
  return `${sign}₺${formatted}`;
}

export function formatQuantity(qty: number): string {
  return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 3 }).format(qty);
}

export function parseAmountToMinor(raw: string): number {
  let cleaned = raw.replace(/[^0-9.,]/g, '').trim();
  if (!cleaned) return 0;
  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');
  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    cleaned = cleaned.replace(',', '.');
  } else if (hasDot && /\.\d{3}$/.test(cleaned)) {
    cleaned = cleaned.replace(/\./g, '');
  }
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0;
}

export function minorToInput(minor: number): string {
  if (!minor) return '';
  const tl = minor / 100;
  return Number.isInteger(tl) ? String(tl) : tl.toFixed(2).replace('.', ',');
}

export function lotTotalMinor(lot: Pick<AssetLot, 'quantity' | 'unitPriceMinor'>): number {
  return Math.round(lot.quantity * lot.unitPriceMinor);
}

export function computeGrossFromNet(
  netMinor: number,
  deductions: readonly TransactionDeduction[],
): { totalDeductionsMinor: number; grossMinor: number } {
  const totalDeductionsMinor = deductions.reduce((sum, d) => sum + Math.max(0, d.amountMinor), 0);
  return {
    totalDeductionsMinor,
    grossMinor: Math.max(0, netMinor) + totalDeductionsMinor,
  };
}

export function accountBalances(
  accounts: readonly Account[],
  txs: readonly Transaction[],
  lots: readonly AssetLot[] = [],
  debts: readonly DebtRecord[] = [],
): Record<string, number> {
  const map: Record<string, number> = {};
  for (const a of accounts) map[a.id] = a.openingBalanceMinor;

  for (const tx of txs) {
    if (tx.status !== 'done') continue;
    if (tx.kind === 'income') {
      if (tx.accountId in map) map[tx.accountId]! += tx.amountMinor;
    } else if (tx.kind === 'expense') {
      if (tx.accountId in map) map[tx.accountId]! -= tx.amountMinor;
    } else if (tx.kind === 'transfer') {
      if (tx.accountId in map) map[tx.accountId]! -= tx.amountMinor;
      if (tx.toAccountId && tx.toAccountId in map) map[tx.toAccountId]! += tx.amountMinor;
    }
  }

  for (const lot of lots) {
    if (!lot.fundingAccountId || !(lot.fundingAccountId in map)) continue;
    const total = lotTotalMinor(lot);
    if (lot.side === 'buy') map[lot.fundingAccountId]! -= total;
    else map[lot.fundingAccountId]! += total;
  }

  for (const debt of debts) {
    for (const p of debt.payments) {
      if (p.paymentSource === 'portfolio') continue;
      if (!p.fundingAccountId || !(p.fundingAccountId in map)) continue;
      if (debt.direction === 'owe') map[p.fundingAccountId]! -= p.totalPaidMinor;
      else map[p.fundingAccountId]! += p.totalPaidMinor;
    }
  }

  return map;
}

export interface Holding {
  assetKey: AssetKey;
  quantity: number;
  costBasisMinor: number;
  avgCostMinor: number;
  realizedPnlMinor: number;
}

export interface ValuedHolding extends Holding {
  priceMinor: number;
  marketValueMinor: number;
  unrealizedPnlMinor: number;
  pnlPercent: number;
}

export function computeHoldings(lots: readonly AssetLot[]): Holding[] {
  const sorted = [...lots].sort((a, b) => {
    if (a.occurredOn !== b.occurredOn) return a.occurredOn.localeCompare(b.occurredOn);
    if (a.createdAt !== b.createdAt) return a.createdAt.localeCompare(b.createdAt);
    if (a.side !== b.side) return a.side === 'buy' ? -1 : 1;
    return 0;
  });
  const map = new Map<AssetKey, Holding>();

  for (const lot of sorted) {
    const h =
      map.get(lot.assetKey) ??
      ({ assetKey: lot.assetKey, quantity: 0, costBasisMinor: 0, avgCostMinor: 0, realizedPnlMinor: 0 } as Holding);

    if (lot.side === 'buy') {
      h.quantity += lot.quantity;
      h.costBasisMinor += lotTotalMinor(lot);
    } else {
      const sellQty = Math.min(lot.quantity, h.quantity);
      if (sellQty > EPS) {
        const avg = h.quantity > EPS ? h.costBasisMinor / h.quantity : 0;
        const costRemoved = Math.round(avg * sellQty);
        const proceeds = Math.round(sellQty * lot.unitPriceMinor);
        h.realizedPnlMinor += proceeds - costRemoved;
        h.costBasisMinor -= costRemoved;
        h.quantity -= sellQty;
      }
    }

    if (h.quantity < EPS) {
      h.quantity = 0;
      h.costBasisMinor = 0;
    }
    h.avgCostMinor = h.quantity > EPS ? Math.round(h.costBasisMinor / h.quantity) : 0;
    map.set(lot.assetKey, h);
  }

  return [...map.values()];
}

export function valueHoldings(holdings: readonly Holding[], prices: PriceMap): ValuedHolding[] {
  return holdings.map((h) => {
    const priceMinor = prices[h.assetKey] ?? 0;
    const marketValueMinor = Math.round(h.quantity * priceMinor);
    const unrealizedPnlMinor = marketValueMinor - h.costBasisMinor;
    const pnlPercent = h.costBasisMinor > 0 ? (unrealizedPnlMinor / h.costBasisMinor) * 100 : 0;
    return { ...h, priceMinor, marketValueMinor, unrealizedPnlMinor, pnlPercent };
  });
}

export interface DebtSummary {
  paidAmount: number;
  remainingAmount: number;
  progressPct: number;
  totalPaidTryMinor: number;
  avgPaidUnitPriceMinor: number;
  liveUnitPriceMinor: number;
  remainingTryMinor: number;
  settled: boolean;
}

export function summarizeDebt(debt: DebtRecord, prices: PriceMap): DebtSummary {
  const totalPaidTryMinor = debt.payments.reduce((sum, p) => sum + p.totalPaidMinor, 0);

  if (debt.unit === 'TRY') {
    const paidAmount = totalPaidTryMinor;
    const remainingAmount = Math.max(0, debt.totalAmount - paidAmount);
    const progressPct = debt.totalAmount > 0 ? Math.min(1, paidAmount / debt.totalAmount) : 0;
    return {
      paidAmount,
      remainingAmount,
      progressPct,
      totalPaidTryMinor,
      avgPaidUnitPriceMinor: 0,
      liveUnitPriceMinor: 100,
      remainingTryMinor: remainingAmount,
      settled: remainingAmount <= 0 && debt.totalAmount > 0,
    };
  }

  const paidAmount = debt.payments.reduce((sum, p) => sum + p.quantity, 0);
  const remainingAmount = Math.max(0, Number((debt.totalAmount - paidAmount).toFixed(4)));
  const progressPct = debt.totalAmount > 0 ? Math.min(1, paidAmount / debt.totalAmount) : 0;
  const avgPaidUnitPriceMinor = paidAmount > EPS ? Math.round(totalPaidTryMinor / paidAmount) : 0;
  const liveUnitPriceMinor = prices[debt.unit] ?? 0;
  const remainingTryMinor = Math.round(remainingAmount * liveUnitPriceMinor);

  return {
    paidAmount,
    remainingAmount,
    progressPct,
    totalPaidTryMinor,
    avgPaidUnitPriceMinor,
    liveUnitPriceMinor,
    remainingTryMinor,
    settled: remainingAmount <= EPS && debt.totalAmount > 0,
  };
}

export function netWorth(
  accounts: readonly Account[],
  balances: Record<string, number>,
  valued: readonly ValuedHolding[],
  debts: readonly DebtRecord[] = [],
  prices: PriceMap = {},
) {
  let liquidMinor = 0;
  let cardDebtMinor = 0;
  for (const a of accounts) {
    const bal = balances[a.id] ?? 0;
    if (a.kind === 'card') {
      if (bal < 0) cardDebtMinor += Math.abs(bal);
      else liquidMinor += bal;
    } else {
      liquidMinor += bal;
    }
  }
  const assetsMinor = valued.reduce((sum, h) => sum + h.marketValueMinor, 0);

  let debtPayableMinor = 0;
  let debtReceivableMinor = 0;
  for (const d of debts) {
    const s = summarizeDebt(d, prices);
    if (d.direction === 'owe') debtPayableMinor += s.remainingTryMinor;
    else debtReceivableMinor += s.remainingTryMinor;
  }

  return {
    liquidMinor,
    cardDebtMinor,
    assetsMinor,
    debtPayableMinor,
    debtReceivableMinor,
    netMinor: liquidMinor + assetsMinor - cardDebtMinor - debtPayableMinor,
  };
}

export function monthlyCashflow(
  txs: readonly Transaction[],
  month: string,
  lots: readonly AssetLot[] = [],
  debts: readonly DebtRecord[] = [],
) {
  let incomeMinor = 0;
  let expenseMinor = 0;
  for (const tx of txs) {
    if (tx.status !== 'done' || monthKey(tx.occurredOn) !== month) continue;
    if (tx.kind === 'income') incomeMinor += tx.amountMinor;
    else if (tx.kind === 'expense') expenseMinor += tx.amountMinor;
  }
  for (const lot of lots) {
    if (monthKey(lot.occurredOn) !== month || !lot.fundingAccountId) continue;
    const amt = lotTotalMinor(lot);
    if (lot.side === 'buy') expenseMinor += amt;
    else incomeMinor += amt;
  }
  for (const debt of debts) {
    for (const p of debt.payments) {
      if (monthKey(p.occurredOn) !== month) continue;
      if (p.paymentSource === 'portfolio' || !p.fundingAccountId) continue;
      if (debt.direction === 'owe') expenseMinor += p.totalPaidMinor;
      else incomeMinor += p.totalPaidMinor;
    }
  }
  return { incomeMinor, expenseMinor, netMinor: incomeMinor - expenseMinor };
}

export function monthlyOutflowBreakdown(
  txs: readonly Transaction[],
  debts: readonly DebtRecord[],
  lots: readonly AssetLot[],
  month: string,
) {
  const cf = monthlyCashflow(txs, month, lots, debts);
  let baseExpenseMinor = 0;
  for (const tx of txs) {
    if (tx.kind === 'expense' && tx.status === 'done' && monthKey(tx.occurredOn) === month) {
      baseExpenseMinor += tx.amountMinor;
    }
  }
  let debtPaidCashMinor = 0;
  let debtPaidPortfolioMinor = 0;
  let debtCollectedMinor = 0;
  let assetBuyMinor = 0;
  let assetSellMinor = 0;

  for (const debt of debts) {
    for (const p of debt.payments) {
      if (monthKey(p.occurredOn) !== month) continue;
      const paid = Math.max(0, p.totalPaidMinor);
      if (debt.direction === 'owe') {
        if (p.paymentSource === 'portfolio') debtPaidPortfolioMinor += paid;
        else debtPaidCashMinor += paid;
      } else {
        debtCollectedMinor += paid;
      }
    }
  }

  for (const lot of lots) {
    if (monthKey(lot.occurredOn) !== month) continue;
    const total = Math.max(0, lotTotalMinor(lot));
    if (lot.side === 'buy') assetBuyMinor += total;
    else assetSellMinor += total;
  }

  return {
    incomeMinor: cf.incomeMinor,
    expenseMinor: cf.expenseMinor,
    netMinor: cf.netMinor,
    debtPaidCashMinor,
    debtPaidPortfolioMinor,
    debtPaidTotalMinor: debtPaidCashMinor + debtPaidPortfolioMinor,
    debtCollectedMinor,
    assetBuyMinor,
    assetSellMinor,
    totalCashOutMinor: baseExpenseMinor + debtPaidCashMinor + assetBuyMinor,
  };
}

export interface CategoryShare {
  categoryId: string;
  name: string;
  amountMinor: number;
  share: number;
}

export function categoryBreakdown(
  txs: readonly Transaction[],
  month: string,
  lots: readonly AssetLot[] = [],
  debts: readonly DebtRecord[] = [],
): CategoryShare[] {
  const byId = new Map(DEFAULT_CATEGORIES.map((c) => [c.id, c]));
  const sums = new Map<string, number>();
  let total = 0;
  for (const tx of txs) {
    if (tx.kind !== 'expense' || tx.status !== 'done' || monthKey(tx.occurredOn) !== month) continue;
    const id = tx.categoryId || 'other';
    sums.set(id, (sums.get(id) ?? 0) + tx.amountMinor);
    total += tx.amountMinor;
  }
  for (const lot of lots) {
    if (lot.side !== 'buy' || !lot.fundingAccountId || monthKey(lot.occurredOn) !== month) continue;
    const amt = lotTotalMinor(lot);
    sums.set('gold_fx', (sums.get('gold_fx') ?? 0) + amt);
    total += amt;
  }
  for (const debt of debts) {
    if (debt.direction !== 'owe') continue;
    for (const p of debt.payments) {
      if (monthKey(p.occurredOn) !== month) continue;
      if (p.paymentSource === 'portfolio' || !p.fundingAccountId) continue;
      sums.set('debt_payment', (sums.get('debt_payment') ?? 0) + p.totalPaidMinor);
      total += p.totalPaidMinor;
    }
  }
  return [...sums.entries()]
    .map(([categoryId, amountMinor]) => ({
      categoryId,
      name:
        categoryId === 'gold_fx'
          ? 'Altın & Döviz'
          : categoryId === 'debt_payment'
            ? 'Borç Ödemesi'
            : byId.get(categoryId)?.name ?? 'Diğer',
      amountMinor,
      share: total > 0 ? amountMinor / total : 0,
    }))
    .sort((a, b) => b.amountMinor - a.amountMinor);
}

export interface SubcategoryShare {
  label: string;
  amountMinor: number;
  count: number;
  share: number;
}

export function subcategoryBreakdown(
  txs: readonly Transaction[],
  month: string,
  categoryId: string,
  lots: readonly AssetLot[] = [],
  debts: readonly DebtRecord[] = [],
): SubcategoryShare[] {
  const agg = new Map<string, { label: string; amountMinor: number; count: number }>();
  let total = 0;
  const addEntry = (rawLabel: string, amountMinor: number) => {
    if (amountMinor <= 0) return;
    const label = rawLabel.trim() || 'Diğer';
    const key = label.toLocaleLowerCase('tr-TR');
    const cur = agg.get(key) ?? { label, amountMinor: 0, count: 0 };
    cur.amountMinor += amountMinor;
    cur.count += 1;
    agg.set(key, cur);
    total += amountMinor;
  };

  if (categoryId === 'gold_fx') {
    for (const lot of lots) {
      if (lot.side !== 'buy' || !lot.fundingAccountId || monthKey(lot.occurredOn) !== month) continue;
      addEntry(ASSETS[lot.assetKey].name, lotTotalMinor(lot));
    }
    return [...agg.values()]
      .map((x) => ({ ...x, share: total > 0 ? x.amountMinor / total : 0 }))
      .sort((a, b) => b.amountMinor - a.amountMinor);
  }

  if (categoryId === 'debt_payment') {
    for (const debt of debts) {
      if (debt.direction !== 'owe') continue;
      for (const p of debt.payments) {
        if (monthKey(p.occurredOn) !== month) continue;
        if (p.paymentSource === 'portfolio' || !p.fundingAccountId) continue;
        addEntry(debt.personName, p.totalPaidMinor);
      }
    }
    return [...agg.values()]
      .map((x) => ({ ...x, share: total > 0 ? x.amountMinor / total : 0 }))
      .sort((a, b) => b.amountMinor - a.amountMinor);
  }

  for (const tx of txs) {
    if (tx.kind !== 'expense' || tx.status !== 'done' || monthKey(tx.occurredOn) !== month) continue;
    if ((tx.categoryId || 'other') !== categoryId) continue;
    if (tx.lineItems && tx.lineItems.length > 0) {
      let itemSum = 0;
      for (const li of tx.lineItems) {
        const amt = Math.max(0, li.amountMinor);
        itemSum += amt;
        addEntry(li.label, amt);
      }
      if (tx.amountMinor > itemSum) {
        addEntry(tx.subcategory || tx.note || 'Diğer', tx.amountMinor - itemSum);
      }
    } else {
      addEntry(tx.subcategory || tx.note || 'Diğer', tx.amountMinor);
    }
  }

  return [...agg.values()]
    .map((x) => ({ ...x, share: total > 0 ? x.amountMinor / total : 0 }))
    .sort((a, b) => b.amountMinor - a.amountMinor);
}

export function cashflowHistory(
  txs: readonly Transaction[],
  endMonth: string,
  count: number,
  lots: readonly AssetLot[] = [],
  debts: readonly DebtRecord[] = [],
) {
  const out: Array<{ month: string; label: string; gelir: number; gider: number }> = [];
  for (let i = count - 1; i >= 0; i--) {
    const m = addMonthsKey(endMonth, -i);
    const cf = monthlyCashflow(txs, m, lots, debts);
    const [, mm] = m.split('-').map(Number);
    out.push({
      month: m,
      label: TR_MONTHS[(mm ?? 1) - 1]?.slice(0, 3) ?? m,
      gelir: Math.round(cf.incomeMinor / 100),
      gider: Math.round(cf.expenseMinor / 100),
    });
  }
  return out;
}
