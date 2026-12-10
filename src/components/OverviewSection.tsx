import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownRight, ArrowUpRight, ChevronRight, Coins, HandCoins, Layers } from 'lucide-react';
import {
  cashflowHistory,
  categoryBreakdown,
  formatDateTR,
  formatMoney,
  formatMonthTR,
  formatQuantity,
  lotTotalMinor,
  monthKey,
  monthlyOutflowBreakdown,
  subcategoryBreakdown,
  todayISO,
} from '../lib/engine';
import { ASSETS, type MarketSnapshot } from '../lib/market';
import type { AurumSnapshot } from '../lib/types';
import { DEFAULT_CATEGORIES } from '../lib/types';
import { AnimatedNumber } from './beui/AnimatedNumber';
import { WalletCard } from './beui/WalletCard';

interface OverviewSectionProps {
  data: AurumSnapshot;
  balances: Record<string, number>;
  nw: {
    liquidMinor: number;
    cardDebtMinor: number;
    assetsMinor: number;
    debtPayableMinor: number;
    debtReceivableMinor: number;
    netMinor: number;
  };
  market: MarketSnapshot;
  hidden: boolean;
  onToggleHidden: () => void;
  onNavigate: (tab: string) => void;
}

const CHART_COLORS = ['#D6BD8A', '#4DB68A', '#6A9FD8', '#D99B66', '#C98BB9', '#52B2A8', '#D96B6B', '#9B8FD6'];

export function OverviewSection({
  data,
  balances,
  nw,
  hidden,
  onToggleHidden,
  onNavigate,
}: OverviewSectionProps) {
  const today = todayISO();
  const curMonth = monthKey(today);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [walletAccId, setWalletAccId] = useState<string>('all');

  const outflow = useMemo(
    () => monthlyOutflowBreakdown(data.transactions, data.debts, data.lots, curMonth),
    [data.transactions, data.debts, data.lots, curMonth],
  );

  const history = useMemo(
    () => cashflowHistory(data.transactions, curMonth, 6, data.lots, data.debts),
    [data.transactions, data.lots, data.debts, curMonth],
  );
  const catShares = useMemo(
    () => categoryBreakdown(data.transactions, curMonth, data.lots, data.debts),
    [data.transactions, data.lots, data.debts, curMonth],
  );

  const activeCategoryId =
    selectedCategoryId && catShares.some((s) => s.categoryId === selectedCategoryId)
      ? selectedCategoryId
      : catShares[0]?.categoryId ?? null;

  const subShares = useMemo(
    () => (activeCategoryId ? subcategoryBreakdown(data.transactions, curMonth, activeCategoryId, data.lots, data.debts) : []),
    [data.transactions, data.lots, data.debts, curMonth, activeCategoryId],
  );

  const catName = (id?: string) =>
    id === 'gold_fx'
      ? 'Altın & Döviz'
      : id === 'debt_payment'
        ? 'Borç Ödemesi'
        : DEFAULT_CATEGORIES.find((c) => c.id === id)?.name ?? 'Diğer';
  const accName = (id?: string) => data.accounts.find((a) => a.id === id)?.name ?? 'Hesap';

  const recentEntries = useMemo(() => {
    const items: Array<{
      id: string;
      occurredOn: string;
      sortKey: string;
      title: string;
      subtitle: string;
      amountMinor: number;
      isIncome: boolean;
      isTransfer?: boolean;
    }> = [];

    for (const tx of data.transactions) {
      const cat = DEFAULT_CATEGORIES.find((c) => c.id === tx.categoryId)?.name ?? (tx.kind === 'transfer' ? 'Transfer' : 'Diğer');
      const acc = data.accounts.find((a) => a.id === tx.accountId)?.name ?? 'Hesap';
      items.push({
        id: tx.id,
        occurredOn: tx.occurredOn,
        sortKey: tx.createdAt,
        title: tx.note || tx.subcategory || cat,
        subtitle: `${cat}${tx.subcategory ? ` · ${tx.subcategory}` : ''} · ${acc} · ${formatDateTR(tx.occurredOn)}`,
        amountMinor: tx.kind === 'expense' ? -tx.amountMinor : tx.amountMinor,
        isIncome: tx.kind === 'income',
        isTransfer: tx.kind === 'transfer',
      });
    }

    for (const lot of data.lots) {
      if (!lot.fundingAccountId) continue;
      const meta = ASSETS[lot.assetKey];
      const acc = data.accounts.find((a) => a.id === lot.fundingAccountId)?.name ?? 'Hesap';
      const total = lotTotalMinor(lot);
      items.push({
        id: `lot-${lot.id}`,
        occurredOn: lot.occurredOn,
        sortKey: lot.createdAt,
        title: `${meta.name} · ${lot.side === 'buy' ? 'Alış' : 'Satış'}`,
        subtitle: `${formatQuantity(lot.quantity)} ${meta.unit} · ${acc} · ${formatDateTR(lot.occurredOn)}`,
        amountMinor: lot.side === 'buy' ? -total : total,
        isIncome: lot.side === 'sell',
      });
    }

    for (const debt of data.debts) {
      for (const p of debt.payments) {
        if (p.paymentSource === 'portfolio' || !p.fundingAccountId) continue;
        const acc = data.accounts.find((a) => a.id === p.fundingAccountId)?.name ?? 'Hesap';
        items.push({
          id: `dp-${debt.id}-${p.id}`,
          occurredOn: p.occurredOn,
          sortKey: p.createdAt,
          title: `${debt.personName} · ${debt.direction === 'owe' ? 'Borç ödemesi' : 'Tahsilat'}`,
          subtitle: `${acc} · ${formatDateTR(p.occurredOn)}`,
          amountMinor: debt.direction === 'owe' ? -p.totalPaidMinor : p.totalPaidMinor,
          isIncome: debt.direction === 'owed',
        });
      }
    }

    return items
      .sort((a, b) => (a.occurredOn === b.occurredOn ? b.sortKey.localeCompare(a.sortKey) : b.occurredOn.localeCompare(a.occurredOn)))
      .slice(0, 6);
  }, [data.transactions, data.lots, data.debts, data.accounts]);

  const walletDisplayMinor = walletAccId === 'all' ? nw.netMinor : balances[walletAccId] ?? 0;

  const kpis = [
    {
      label: `${formatMonthTR(curMonth)} Gelir`,
      minor: outflow.incomeMinor,
      sub: `Gider: ${formatMoney(outflow.expenseMinor, { hidden })}`,
      icon: <ArrowUpRight size={17} style={{ color: 'var(--pos)' }} />,
      tone: 'var(--pos)',
    },
    {
      label: `${formatMonthTR(curMonth)} Gider`,
      minor: outflow.expenseMinor,
      sub: `Net akış: ${formatMoney(outflow.netMinor, { signed: true, hidden })}`,
      icon: <ArrowDownRight size={17} style={{ color: 'var(--neg)' }} />,
      tone: 'var(--neg)',
    },
    {
      label: 'Altın & Döviz Portföyü',
      minor: nw.assetsMinor,
      sub: `Bu ay alım: ${formatMoney(outflow.assetBuyMinor, { hidden })}`,
      icon: <Coins size={17} style={{ color: 'var(--gold)' }} />,
      tone: 'var(--gold)',
    },
    {
      label: 'Kalan Borç / Alacak',
      minor: nw.debtPayableMinor,
      sub: `Alacak: ${formatMoney(nw.debtReceivableMinor, { hidden })}`,
      icon: <HandCoins size={17} style={{ color: 'var(--warning)' }} />,
      tone: nw.debtPayableMinor > 0 ? 'var(--neg)' : 'var(--pos)',
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Hero WalletCard + 2x2 Animated KPIs */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5">
          <WalletCard
            title="Ana Cüzdan"
            accounts={data.accounts}
            selectedAccountId={walletAccId}
            onSelectAccount={setWalletAccId}
            totalMinor={walletDisplayMinor}
            deltaMinor={outflow.netMinor}
            deltaLabel={`${formatMonthTR(curMonth)} net akışı`}
            hidden={hidden}
            onToggleHidden={onToggleHidden}
            onQuickAction={(act) => {
              if (act === 'expense' || act === 'income') onNavigate('transactions');
              else if (act === 'assets') onNavigate('assets');
              else onNavigate('debts');
            }}
          />
        </div>

        <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {kpis.map((k) => (
            <div key={k.label} className="aurum-card p-5 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                  {k.label}
                </span>
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center"
                  style={{ backgroundColor: 'var(--surface2)' }}
                >
                  {k.icon}
                </div>
              </div>
              <AnimatedNumber
                valueMinor={k.minor}
                hidden={hidden}
                className="text-2xl font-extrabold tracking-tight"
                style={{ color: k.tone }}
              />
              <div className="text-xs" style={{ color: 'var(--muted)' }}>
                {k.sub}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Monthly Total Cash Outflow Strip */}
      <div className="aurum-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center"
            style={{ backgroundColor: 'var(--gold-soft)', color: 'var(--gold)' }}
          >
            <Layers size={17} />
          </div>
          <div>
            <div className="text-sm font-bold">{formatMonthTR(curMonth)} Gerçek Nakit Çıkışı Özeti</div>
            <div className="text-xs" style={{ color: 'var(--muted)' }}>
              Harcamalar + Altın/Döviz alımları + Nakit borç ödemeleri (Portföyden düşülen borçlar çift sayılmaz)
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold tabular">
          <span>Gider: {formatMoney(outflow.expenseMinor, { hidden })}</span>
          <span style={{ color: 'var(--gold)' }}>Altın/Döviz: {formatMoney(outflow.assetBuyMinor, { hidden })}</span>
          <span style={{ color: 'var(--warning)' }}>
            Borç (Nakit / Portföy): {formatMoney(outflow.debtPaidCashMinor, { hidden })} /{' '}
            {formatMoney(outflow.debtPaidPortfolioMinor, { hidden })}
          </span>
          <span
            className="px-3 py-1.5 rounded-full font-bold"
            style={{ backgroundColor: 'var(--surface2)', color: 'var(--text)' }}
          >
            Toplam Çıkış: {formatMoney(outflow.totalCashOutMinor, { hidden })}
          </span>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* 6-Month Cashflow Chart */}
        <div className="aurum-card p-5 xl:col-span-7 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold">Son 6 Ay Gelir & Gider</h2>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                Aylık net maaş ve harcama karşılaştırması (₺)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-semibold flex items-center gap-1 cursor-pointer"
              style={{ color: 'var(--gold)' }}
            >
              <span>Tüm işlemler</span>
              <ChevronRight size={14} />
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={history} barGap={6}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" stroke="var(--muted)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--muted)" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    borderRadius: 12,
                    color: 'var(--text)',
                    fontSize: 12,
                  }}
                  formatter={(value: number) => (hidden ? '••••' : `₺${new Intl.NumberFormat('tr-TR').format(value)}`)}
                />
                <Bar dataKey="gelir" name="Gelir" fill="var(--pos)" radius={[6, 6, 0, 0]} />
                <Bar dataKey="gider" name="Gider" fill="var(--neg)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Donut + Clickable Subcategory Breakdown */}
        <div className="aurum-card p-5 xl:col-span-5 flex flex-col gap-4">
          <div>
            <h2 className="text-sm font-bold">Kategori & Alt Kalem Kırılımı</h2>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Detayı görmek için kategoriye tıklayın (ör. Fatura → İnternet/Su, Market → Kola/Ekmek)
            </p>
          </div>

          {catShares.length === 0 ? (
            <div className="py-12 text-center text-xs" style={{ color: 'var(--muted)' }}>
              Bu ay henüz gider kaydı yok.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={catShares}
                      dataKey="amountMinor"
                      nameKey="name"
                      innerRadius={44}
                      outerRadius={74}
                      paddingAngle={3}
                      onClick={(entry) => setSelectedCategoryId(entry.categoryId)}
                    >
                      {catShares.map((s, idx) => (
                        <Cell
                          key={s.categoryId}
                          fill={CHART_COLORS[idx % CHART_COLORS.length]}
                          opacity={!activeCategoryId || s.categoryId === activeCategoryId ? 1 : 0.4}
                          className="cursor-pointer"
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border)',
                        borderRadius: 10,
                        color: 'var(--text)',
                        fontSize: 12,
                      }}
                      formatter={(val: number) => formatMoney(val, { hidden })}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="relative">
                <div className="aurum-scroll flex flex-col gap-1.5 max-h-52 overflow-y-auto pr-2 pb-3">
                  {catShares.map((s, idx) => {
                    const active = s.categoryId === activeCategoryId;
                    return (
                      <button
                        key={s.categoryId}
                        type="button"
                        onClick={() => setSelectedCategoryId(s.categoryId)}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs cursor-pointer transition"
                        style={{
                          backgroundColor: active ? 'var(--gold-soft)' : 'transparent',
                          border: active ? '1px solid var(--gold-border)' : '1px solid transparent',
                        }}
                      >
                        <span className="flex items-center gap-2 truncate font-semibold">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                          />
                          <span className="truncate">{s.name}</span>
                        </span>
                        <span className="tabular font-bold shrink-0">
                          %{Math.round(s.share * 100)} · {formatMoney(s.amountMinor, { hidden })}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {catShares.length > 5 ? (
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-6"
                    style={{ background: 'linear-gradient(to bottom, transparent, var(--surface))' }}
                  />
                ) : null}
              </div>
            </div>
          )}

          {activeCategoryId && subShares.length > 0 ? (
            <div
              className="rounded-xl p-3 flex flex-col gap-2"
              style={{ backgroundColor: 'var(--surface2)', border: '1px solid var(--border)' }}
            >
              <div className="text-xs font-bold" style={{ color: 'var(--gold)' }}>
                {catName(activeCategoryId)} — Alt Kalem / Ürün Kırılımı
              </div>
              <div className="aurum-scroll flex flex-col gap-1.5 max-h-36 overflow-y-auto pr-1.5">
                {subShares.map((sub) => (
                  <div key={sub.label} className="flex items-center justify-between text-xs gap-2">
                    <span className="truncate">
                      {sub.label} {sub.count > 1 ? `(${sub.count}×)` : ''}
                    </span>
                    <span className="tabular font-semibold shrink-0">
                      %{Math.round(sub.share * 100)} · {formatMoney(sub.amountMinor, { hidden })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Bottom Row: Recent Transactions & Live Market Quick Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="aurum-card p-5 lg:col-span-7 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Son İşlemler</h2>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-semibold cursor-pointer"
              style={{ color: 'var(--gold)' }}
            >
              Düzenle / Ekle →
            </button>
          </div>
          {recentEntries.length === 0 ? (
            <p className="text-xs py-6 text-center" style={{ color: 'var(--muted)' }}>
              Henüz işlem yok.
            </p>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {recentEntries.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: item.isIncome ? 'var(--pos-soft)' : 'var(--neg-soft)',
                        color: item.isIncome ? 'var(--pos)' : 'var(--neg)',
                      }}
                    >
                      {item.isIncome ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{item.title}</div>
                      <div style={{ color: 'var(--muted)' }}>{item.subtitle}</div>
                    </div>
                  </div>
                  <div
                    className="font-bold tabular shrink-0"
                    style={{ color: item.isIncome ? 'var(--pos)' : !item.isTransfer ? 'var(--neg)' : 'var(--text)' }}
                  >
                    {formatMoney(item.amountMinor, {
                      signed: !item.isTransfer,
                      hidden,
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="aurum-card p-5 lg:col-span-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Aktif Borçlar & Hedefler</h2>
            <button
              type="button"
              onClick={() => onNavigate('debts')}
              className="text-xs font-semibold cursor-pointer"
              style={{ color: 'var(--gold)' }}
            >
              Yönet →
            </button>
          </div>
          {data.debts.length === 0 && data.goals.length === 0 ? (
            <p className="text-xs py-6 text-center" style={{ color: 'var(--muted)' }}>
              Henüz borç veya hedef kaydı yok.
            </p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {data.debts.slice(0, 3).map((d) => (
                <div
                  key={d.id}
                  className="p-3 rounded-xl flex items-center justify-between text-xs"
                  style={{ backgroundColor: 'var(--surface2)' }}
                >
                  <div>
                    <div className="font-bold">
                      {d.personName} · {d.direction === 'owe' ? 'Verecek' : 'Alacak'}
                    </div>
                    <div style={{ color: 'var(--muted)' }}>
                      {d.unit === 'TRY' ? formatMoney(d.totalAmount, { hidden }) : `${d.totalAmount} ${ASSETS[d.unit].unit} (${ASSETS[d.unit].name})`}
                    </div>
                  </div>
                  <span
                    className="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                    style={{
                      backgroundColor: d.direction === 'owe' ? 'var(--neg-soft)' : 'var(--pos-soft)',
                      color: d.direction === 'owe' ? 'var(--neg)' : 'var(--pos)',
                    }}
                  >
                    {d.payments.length} ödeme
                  </span>
                </div>
              ))}
              {data.goals.slice(0, 2).map((g) => {
                const pct = g.targetMinor > 0 ? Math.min(100, Math.round((g.savedMinor / g.targetMinor) * 100)) : 0;
                return (
                  <div key={g.id} className="p-3 rounded-xl flex flex-col gap-1.5" style={{ backgroundColor: 'var(--surface2)' }}>
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>{g.title}</span>
                      <span className="tabular" style={{ color: 'var(--gold)' }}>
                        %{pct}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--border)' }}>
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: 'var(--gold)' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
