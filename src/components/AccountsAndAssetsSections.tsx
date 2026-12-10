import React, { useMemo, useState } from 'react';
import { Bell, Coins, CreditCard, Landmark, Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import {
  computeHoldings,
  formatDateTR,
  formatMoney,
  formatQuantity,
  lotTotalMinor,
  minorToInput,
  parseAmountToMinor,
  todayISO,
  valueHoldings,
} from '../lib/engine';
import { uid } from '../lib/dataService';
import { ASSET_ORDER, ASSETS, type MarketSnapshot } from '../lib/market';
import type { Account, AccountKind, AssetKey, AssetLot, AurumSnapshot, LotSide, PriceAlert } from '../lib/types';
import { CardFolder } from './beui/CardFolder';
import { ColorPicker } from './beui/ColorPicker';
import { Modal } from './Modal';

const TURKISH_BANK_PRESETS: Array<{ label: string; color: string }> = [
  { label: 'Garanti BBVA', color: '#1E7A56' },
  { label: 'Yapı Kredi', color: '#0F52BA' },
  { label: 'Papara', color: '#6E44FF' },
  { label: 'Akbank', color: '#D92D20' },
  { label: 'İş Bankası', color: '#1D4ED8' },
  { label: 'Enpara', color: '#0E7490' },
  { label: 'Ziraat', color: '#B91C1C' },
  { label: 'VakıfBank', color: '#B45309' },
  { label: 'QNB', color: '#7C2D12' },
  { label: 'Obsidian', color: '#1F2937' },
];

export function AccountsSection({
  data,
  balances,
  hidden,
  onSaveAccount,
  onDeleteAccount,
}: {
  data: AurumSnapshot;
  balances: Record<string, number>;
  hidden: boolean;
  onSaveAccount: (acc: Account) => Promise<void>;
  onDeleteAccount: (id: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [name, setName] = useState('');
  const [bankName, setBankName] = useState('');
  const [holderName, setHolderName] = useState('');
  const [last4, setLast4] = useState('');
  const [expiry, setExpiry] = useState('');
  const [iban, setIban] = useState('');
  const [kind, setKind] = useState<AccountKind>('bank');
  const [openingInput, setOpeningInput] = useState('');
  const [cardColor, setCardColor] = useState('#1E7A56');
  const [err, setErr] = useState('');

  const openNew = () => {
    setEditing(null);
    setName('');
    setBankName('');
    setHolderName(data.profileName || 'Melih Koçan');
    setLast4('');
    setExpiry('');
    setIban('');
    setKind('bank');
    setOpeningInput('');
    setCardColor('#1E7A56');
    setErr('');
    setOpen(true);
  };

  const openEdit = (acc: Account) => {
    setEditing(acc);
    setName(acc.name);
    setBankName(acc.bankName || '');
    setHolderName(acc.holderName || data.profileName || '');
    setLast4(acc.last4 || '');
    setExpiry(acc.expiry || '');
    setIban(acc.iban || '');
    setKind(acc.kind);
    setOpeningInput(minorToInput(acc.openingBalanceMinor));
    setCardColor(acc.cardColor || '#1E7A56');
    setErr('');
    setOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErr('Hesap adı girin.');
      return;
    }
    try {
      await onSaveAccount({
        id: editing?.id ?? uid('acc'),
        dbId: editing?.dbId,
        name: name.trim(),
        bankName: bankName.trim() || undefined,
        holderName: holderName.trim() || undefined,
        last4: last4.replace(/\D/g, '').slice(-4) || undefined,
        expiry: expiry.trim() || undefined,
        iban: iban.trim().toUpperCase() || undefined,
        kind,
        currency: 'TRY',
        openingBalanceMinor: parseAmountToMinor(openingInput),
        cardColor,
        createdAt: editing?.createdAt ?? new Date().toISOString(),
      });
      setOpen(false);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Kayıt hatası.');
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold">Kartlarım & Hesaplar ({data.accounts.length})</h2>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Bir karta tıkla: cüzdandan yukarı kayarak bakiyeyi, IBAN&apos;ı ve düzenleme seçeneklerini açar
          </p>
        </div>
        <button type="button" onClick={openNew} className="aurum-btn-gold px-3.5 py-2 text-xs flex items-center gap-1.5 cursor-pointer">
          <Plus size={14} />
          <span>Yeni Hesap / Kart</span>
        </button>
      </div>

      <CardFolder
        accounts={data.accounts}
        balances={balances}
        hidden={hidden}
        profileName={data.profileName}
        onEditAccount={openEdit}
        onDeleteAccount={onDeleteAccount}
      />

      <Modal open={open} title={editing ? 'Hesabı / Kartı Düzenle' : 'Yeni Hesap / Kart Ekle'} onClose={() => setOpen(false)}>
        <form onSubmit={submit} className="flex flex-col gap-3.5 text-xs">
          {/* Quick Bank Presets */}
          <div className="flex flex-col gap-1.5">
            <span className="font-semibold" style={{ color: 'var(--muted)' }}>
              Hızlı Banka Seç
            </span>
            <div className="flex flex-wrap gap-1.5">
              {TURKISH_BANK_PRESETS.map((bank) => {
                const selected = bankName === bank.label;
                return (
                  <button
                    key={bank.label}
                    type="button"
                    onClick={() => {
                      setBankName(bank.label);
                      setCardColor(bank.color);
                      if (!name.trim()) setName(bank.label);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition"
                    style={{
                      backgroundColor: selected ? `${bank.color}28` : 'var(--surface2)',
                      color: selected ? 'var(--text)' : 'var(--muted)',
                      border: `1px solid ${selected ? bank.color : 'var(--border)'}`,
                    }}
                  >
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: bank.color }} />
                    <span>{bank.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                Hesap / Kart Adı
              </span>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="ör. Garanti Maaş" className="aurum-input" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                Banka / Kurum
              </span>
              <input type="text" value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="ör. Garanti BBVA" className="aurum-input" />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { k: 'bank', l: 'Banka' },
                { k: 'cash', l: 'Nakit' },
                { k: 'card', l: 'Kredi Kartı' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.k}
                type="button"
                onClick={() => setKind(opt.k)}
                className="py-2 rounded-lg font-bold cursor-pointer"
                style={{
                  backgroundColor: kind === opt.k ? 'var(--gold-soft)' : 'var(--surface2)',
                  color: kind === opt.k ? 'var(--gold)' : 'var(--muted)',
                  border: `1px solid ${kind === opt.k ? 'var(--gold-border)' : 'var(--border)'}`,
                }}
              >
                {opt.l}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                Kart Sahibi
              </span>
              <input type="text" value={holderName} onChange={(e) => setHolderName(e.target.value)} placeholder="Melih Koçan" className="aurum-input" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                Son 4 Hane
              </span>
              <input
                type="text"
                maxLength={4}
                value={last4}
                onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="0806"
                className="aurum-input font-mono"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                SKT (AA/YY)
              </span>
              <input
                type="text"
                maxLength={5}
                value={expiry}
                onChange={(e) => setExpiry(e.target.value)}
                placeholder="08/29"
                className="aurum-input font-mono"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                IBAN (Opsiyonel)
              </span>
              <input
                type="text"
                value={iban}
                onChange={(e) => setIban(e.target.value.toUpperCase())}
                placeholder="TR00 0000 0000..."
                className="aurum-input font-mono"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                Açılış Bakiyesi (₺)
              </span>
              <input type="text" value={openingInput} onChange={(e) => setOpeningInput(e.target.value)} placeholder="0" className="aurum-input" />
            </label>
          </div>

          <ColorPicker value={cardColor} onChange={setCardColor} />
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

export function AssetsSection({
  data,
  market,
  hidden,
  priceAlerts = [],
  alertsSupported = true,
  onSaveLot,
  onDeleteLot,
  onCreatePriceAlert,
  onDeletePriceAlert,
}: {
  data: AurumSnapshot;
  market: MarketSnapshot;
  hidden: boolean;
  priceAlerts?: PriceAlert[];
  alertsSupported?: boolean;
  onSaveLot: (lot: AssetLot) => Promise<void>;
  onDeleteLot: (id: string) => Promise<void>;
  onCreatePriceAlert?: (input: { assetKey: AssetKey; direction: 'above' | 'below'; targetPriceMinor: number }) => Promise<void>;
  onDeletePriceAlert?: (id: string) => Promise<void>;
}) {
  const valued = useMemo(() => {
    const hs = computeHoldings(data.lots).filter((h) => h.quantity > 1e-6);
    return valueHoldings(hs, market.prices);
  }, [data.lots, market.prices]);

  const sortedLots = useMemo(
    () => [...data.lots].sort((a, b) => (a.occurredOn === b.occurredOn ? b.createdAt.localeCompare(a.createdAt) : b.occurredOn.localeCompare(a.occurredOn))),
    [data.lots],
  );

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AssetLot | null>(null);
  const [assetKey, setAssetKey] = useState<AssetKey>('quarterGold');
  const [side, setSide] = useState<LotSide>('buy');
  const [qtyInput, setQtyInput] = useState('1');
  const [unitPriceInput, setUnitPriceInput] = useState('');
  const [occurredOn, setOccurredOn] = useState(todayISO());
  const [fundingAccountId, setFundingAccountId] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [alertAsset, setAlertAsset] = useState<AssetKey>('quarterGold');
  const [alertDir, setAlertDir] = useState<'above' | 'below'>('below');
  const [alertTargetInput, setAlertTargetInput] = useState('');

  const openNew = () => {
    setEditing(null);
    setAssetKey('quarterGold');
    setSide('buy');
    setQtyInput('1');
    setUnitPriceInput(minorToInput(market.prices.quarterGold ?? 0));
    setOccurredOn(todayISO());
    setFundingAccountId(data.accounts[0]?.id ?? '');
    setNote('');
    setErr('');
    setOpen(true);
  };

  const openEdit = (l: AssetLot) => {
    setEditing(l);
    setAssetKey(l.assetKey);
    setSide(l.side);
    setQtyInput(String(l.quantity).replace('.', ','));
    setUnitPriceInput(minorToInput(l.unitPriceMinor));
    setOccurredOn(l.occurredOn);
    setFundingAccountId(l.fundingAccountId ?? '');
    setNote(l.note ?? '');
    setErr('');
    setOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(qtyInput.replace(',', '.'));
    const unitPriceMinor = parseAmountToMinor(unitPriceInput);
    if (!Number.isFinite(qty) || qty <= 0 || unitPriceMinor <= 0) {
      setErr('Geçerli miktar ve birim fiyat girin.');
      return;
    }
    try {
      await onSaveLot({
        id: editing?.id ?? uid('lot'),
        dbId: editing?.dbId,
        assetKey,
        side,
        quantity: qty,
        unitPriceMinor,
        occurredOn,
        fundingAccountId: fundingAccountId || undefined,
        note: note.trim() || undefined,
        createdAt: editing?.createdAt ?? new Date().toISOString(),
      });
      setOpen(false);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Kayıt hatası.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold">Altın & Döviz Portföyü</h2>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Canlı piyasa değerlemesi, ortalama maliyet ve alım-satım lotları
          </p>
        </div>
        <button type="button" onClick={openNew} className="aurum-btn-gold px-3.5 py-2 text-xs flex items-center gap-1.5 cursor-pointer">
          <Plus size={14} />
          <span>Alış / Satış Ekle</span>
        </button>
      </div>

      {/* Live Prices Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {ASSET_ORDER.map((k) => {
          const meta = ASSETS[k];
          const price = market.prices[k] ?? 0;
          const chg = market.changes[k];
          return (
            <div key={k} className="aurum-card p-3.5 flex flex-col gap-1">
              <span className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                {meta.name}
              </span>
              <span className="text-base font-extrabold tabular">{formatMoney(price, { decimals: k === 'usd' || k === 'eur', hidden })}</span>
              {chg !== undefined ? (
                <span className="text-[11px] font-bold" style={{ color: chg >= 0 ? 'var(--pos)' : 'var(--neg)' }}>
                  {chg >= 0 ? '+' : ''}
                  {chg.toFixed(2)}%
                </span>
              ) : (
                <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
                  {meta.detail}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Holdings Summary */}
      {valued.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {valued.map((h) => {
            const meta = ASSETS[h.assetKey];
            return (
              <div key={h.assetKey} className="aurum-card p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center"
                      style={{ backgroundColor: 'var(--gold-soft)', color: 'var(--gold)' }}
                    >
                      <Coins size={17} />
                    </div>
                    <div>
                      <div className="text-sm font-bold">{meta.name}</div>
                      <div className="text-xs" style={{ color: 'var(--muted)' }}>
                        {formatQuantity(h.quantity)} {meta.unit}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-base font-extrabold tabular">{formatMoney(h.marketValueMinor, { hidden })}</div>
                    <div className="text-xs font-bold tabular" style={{ color: h.unrealizedPnlMinor >= 0 ? 'var(--pos)' : 'var(--neg)' }}>
                      {formatMoney(h.unrealizedPnlMinor, { signed: true, hidden })} ({h.pnlPercent >= 0 ? '+' : ''}
                      {h.pnlPercent.toFixed(1)}%)
                    </div>
                  </div>
                </div>
                <div className="text-xs flex justify-between pt-2 border-t" style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}>
                  <span>Ort. Maliyet: {formatMoney(h.avgCostMinor, { hidden })}</span>
                  <span>Güncel: {formatMoney(h.priceMinor, { hidden })}</span>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Lots Table */}
      <div className="aurum-card overflow-hidden">
        <div className="px-4 py-3 border-b font-bold text-xs" style={{ borderColor: 'var(--border)' }}>
          Alış & Satış Geçmişi ({sortedLots.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}>
                <th className="py-3 px-4">Tarih</th>
                <th className="py-3 px-4">Varlık</th>
                <th className="py-3 px-4">Tür</th>
                <th className="py-3 px-4">Miktar</th>
                <th className="py-3 px-4">Birim Fiyat</th>
                <th className="py-3 px-4">Toplam</th>
                <th className="py-3 px-4 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {sortedLots.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center" style={{ color: 'var(--muted)' }}>
                    Henüz alım-satım lotu yok.
                  </td>
                </tr>
              ) : (
                sortedLots.map((l) => {
                  const meta = ASSETS[l.assetKey];
                  return (
                    <tr key={l.id}>
                      <td className="py-3 px-4">{formatDateTR(l.occurredOn)}</td>
                      <td className="py-3 px-4 font-bold">{meta.name}</td>
                      <td className="py-3 px-4">
                        <span
                          className="px-2 py-0.5 rounded-full font-semibold"
                          style={{
                            backgroundColor: l.side === 'buy' ? 'var(--pos-soft)' : 'var(--neg-soft)',
                            color: l.side === 'buy' ? 'var(--pos)' : 'var(--neg)',
                          }}
                        >
                          {l.side === 'buy' ? 'Alış' : 'Satış / Çıkış'}
                        </span>
                      </td>
                      <td className="py-3 px-4 tabular">
                        {formatQuantity(l.quantity)} {meta.unit}
                      </td>
                      <td className="py-3 px-4 tabular">{formatMoney(l.unitPriceMinor, { hidden })}</td>
                      <td className="py-3 px-4 font-bold tabular">{formatMoney(lotTotalMinor(l), { hidden })}</td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex gap-1.5">
                          <button type="button" onClick={() => openEdit(l)} className="p-1.5 rounded-lg cursor-pointer" style={{ backgroundColor: 'var(--surface2)' }}>
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteLot(l.id)}
                            className="p-1.5 rounded-lg cursor-pointer"
                            style={{ backgroundColor: 'var(--neg-soft)', color: 'var(--neg)' }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Price Alerts */}
      {onCreatePriceAlert ? (
        <div className="aurum-card p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell size={16} style={{ color: 'var(--gold)' }} />
              <div>
                <h3 className="text-sm font-bold">Altın & Döviz Fiyat Alarmları ({priceAlerts.length})</h3>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  Hedef fiyat gerçekleştiğinde hem webde hem iPhone&apos;una anlık bildirim düşer
                </p>
              </div>
            </div>
          </div>

          {!alertsSupported ? (
            <div className="p-3 rounded-xl text-xs" style={{ backgroundColor: 'var(--surface2)', color: 'var(--muted)' }}>
              Fiyat alarmları için Supabase SQL Editor&apos;de `202612090005_notifications_push_price_alerts.sql` dosyasını çalıştır.
            </div>
          ) : (
            <>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const target = parseAmountToMinor(alertTargetInput);
                  if (target <= 0) return;
                  await onCreatePriceAlert({ assetKey: alertAsset, direction: alertDir, targetPriceMinor: target });
                  setAlertTargetInput('');
                }}
                className="grid grid-cols-1 md:grid-cols-4 gap-2 text-xs"
              >
                <select
                  value={alertAsset}
                  onChange={(e) => setAlertAsset(e.target.value as AssetKey)}
                  className="aurum-input"
                >
                  {ASSET_ORDER.map((k) => (
                    <option key={k} value={k}>
                      {ASSETS[k].name}
                    </option>
                  ))}
                </select>
                <select
                  value={alertDir}
                  onChange={(e) => setAlertDir(e.target.value as 'above' | 'below')}
                  className="aurum-input"
                >
                  <option value="below">Altına Düşünce</option>
                  <option value="above">Üstüne Çıkınca</option>
                </select>
                <input
                  type="text"
                  value={alertTargetInput}
                  onChange={(e) => setAlertTargetInput(e.target.value)}
                  placeholder={`Hedef ₺ (şu an ${minorToInput(market.prices[alertAsset] ?? 0)})`}
                  className="aurum-input"
                />
                <button type="submit" className="aurum-btn-gold px-4 py-2 font-bold cursor-pointer">
                  Alarm Kur
                </button>
              </form>

              {priceAlerts.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {priceAlerts.map((al) => (
                    <div
                      key={al.id}
                      className="px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs"
                      style={{ backgroundColor: 'var(--surface2)', borderColor: 'var(--border)' }}
                    >
                      <div className="min-w-0">
                        <div className="font-bold truncate">
                          {ASSETS[al.assetKey]?.name ?? al.assetKey} · {al.direction === 'above' ? 'Üstü' : 'Altı'}
                        </div>
                        <div style={{ color: 'var(--muted)' }}>
                          Hedef: {formatMoney(al.targetPriceMinor, { hidden })}
                          {al.triggeredAt ? ' · Tetiklendi ✓' : ' · Takipte'}
                        </div>
                      </div>
                      {onDeletePriceAlert ? (
                        <button
                          type="button"
                          onClick={() => void onDeletePriceAlert(al.id)}
                          className="p-1.5 rounded-lg cursor-pointer"
                          style={{ backgroundColor: 'var(--neg-soft)', color: 'var(--neg)' }}
                          title="Alarmı Sil"
                        >
                          <Trash2 size={13} />
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      <Modal open={open} title={editing ? 'Lotu Düzenle' : 'Altın / Döviz İşlemi'} onClose={() => setOpen(false)}>
        <form onSubmit={submit} className="flex flex-col gap-3.5 text-xs">
          <div className="grid grid-cols-2 gap-2">
            {(['buy', 'sell'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSide(s)}
                className="py-2 rounded-lg font-bold cursor-pointer"
                style={{
                  backgroundColor: side === s ? 'var(--gold-soft)' : 'var(--surface2)',
                  color: side === s ? 'var(--gold)' : 'var(--muted)',
                  border: `1px solid ${side === s ? 'var(--gold-border)' : 'var(--border)'}`,
                }}
              >
                {s === 'buy' ? 'Alış' : 'Satış'}
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-semibold" style={{ color: 'var(--muted)' }}>
              Varlık
            </span>
            <select
              value={assetKey}
              onChange={(e) => {
                const k = e.target.value as AssetKey;
                setAssetKey(k);
                setUnitPriceInput(minorToInput(market.prices[k] ?? 0));
              }}
              className="aurum-input"
            >
              {ASSET_ORDER.map((k) => (
                <option key={k} value={k}>
                  {ASSETS[k].name}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                Miktar ({ASSETS[assetKey].unit})
              </span>
              <input type="text" value={qtyInput} onChange={(e) => setQtyInput(e.target.value)} className="aurum-input" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                Birim Fiyat (₺)
              </span>
              <input type="text" value={unitPriceInput} onChange={(e) => setUnitPriceInput(e.target.value)} className="aurum-input" />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                Tarih
              </span>
              <input type="date" value={occurredOn} onChange={(e) => setOccurredOn(e.target.value)} className="aurum-input" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                İlgili Hesap (Opsiyonel)
              </span>
              <select value={fundingAccountId} onChange={(e) => setFundingAccountId(e.target.value)} className="aurum-input">
                <option value="">Hesap bağlama</option>
                {data.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-semibold" style={{ color: 'var(--muted)' }}>
              Not
            </span>
            <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="ör. Kuyumcu" className="aurum-input" />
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
