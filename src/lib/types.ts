export type ISODate = string;
export type ThemePref = 'dark' | 'light';

export type AccountKind = 'bank' | 'cash' | 'card';
export type Currency = 'TRY' | 'USD' | 'EUR';
export type AssetKey = 'gramGold' | 'quarterGold' | 'halfGold' | 'fullGold' | 'usd' | 'eur';
export type DebtDirection = 'owe' | 'owed';
export type DebtUnit = 'TRY' | AssetKey;
export type DebtPaymentSource = 'none' | 'account' | 'portfolio';
export type LotSide = 'buy' | 'sell';
export type TxKind = 'income' | 'expense' | 'transfer';
export type TxStatus = 'done' | 'planned';
export type WatchMediaType = 'movie' | 'series';
export type WatchStatus = 'planned' | 'watching' | 'watched';

export interface Account {
  id: string;
  dbId?: string;
  name: string;
  kind: AccountKind;
  currency: Currency;
  openingBalanceMinor: number;
  creditLimitMinor?: number;
  paymentDueDay?: number;
  cardColor?: string;
  bankName?: string;
  holderName?: string;
  last4?: string;
  expiry?: string;
  iban?: string;
  archived?: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  kind: 'income' | 'expense';
  icon: string;
}

export interface TransactionDeduction {
  id: string;
  label: string;
  amountMinor: number;
}

export interface TransactionLineItem {
  id: string;
  label: string;
  amountMinor: number;
}

export interface Transaction {
  id: string;
  dbId?: string;
  kind: TxKind;
  amountMinor: number;
  grossMinor?: number;
  deductions?: TransactionDeduction[];
  accountId: string;
  toAccountId?: string;
  categoryId?: string;
  subcategory?: string;
  lineItems?: TransactionLineItem[];
  note?: string;
  occurredOn: ISODate;
  status: TxStatus;
  recurringId?: string;
  createdAt: string;
}

export interface AssetLot {
  id: string;
  dbId?: string;
  assetKey: AssetKey;
  side: LotSide;
  quantity: number;
  unitPriceMinor: number;
  occurredOn: ISODate;
  note?: string;
  fundingAccountId?: string;
  createdAt: string;
}

export interface DebtPayment {
  id: string;
  dbId?: string;
  quantity: number;
  unitPriceMinor: number;
  totalPaidMinor: number;
  occurredOn: ISODate;
  fundingAccountId?: string;
  paymentSource?: DebtPaymentSource;
  linkedLotId?: string;
  note?: string;
  createdAt: string;
}

export interface DebtRecord {
  id: string;
  dbId?: string;
  direction: DebtDirection;
  personName: string;
  unit: DebtUnit;
  totalAmount: number;
  dueOn?: ISODate;
  note?: string;
  payments: DebtPayment[];
  createdAt: string;
}

export interface Goal {
  id: string;
  dbId?: string;
  title: string;
  icon: string;
  targetMinor: number;
  savedMinor: number;
  targetOn?: ISODate;
  createdAt: string;
}

export interface Note {
  id: string;
  dbId?: string;
  title: string;
  body: string;
  pinned?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VaultDocument {
  id: string;
  dbId?: string;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  category: string;
  transactionId?: string;
  storagePath?: string;
  syncStatus: string;
  uploadedAt: string;
  updatedAt: string;
}

export interface WatchlistItem {
  id: string;
  dbId?: string;
  title: string;
  mediaType: WatchMediaType;
  status: WatchStatus;
  rating?: number;
  year?: string;
  posterUrl?: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export type PriceMap = Partial<Record<AssetKey, number>>;

export interface ActiveDevice {
  id: string;
  deviceKey: string;
  deviceLabel: string;
  platform: 'web' | 'ios' | 'android';
  lastSeenAt: string;
  revokedAt?: string;
}

export interface PriceAlert {
  id: string;
  assetKey: AssetKey;
  direction: 'above' | 'below';
  targetPriceMinor: number;
  active: boolean;
  triggeredAt?: string;
  note?: string;
  createdAt: string;
}

export interface NotificationEvent {
  id: string;
  category: string;
  title: string;
  body: string;
  route?: string;
  readAt?: string;
  createdAt: string;
}

export interface SharedRoomMember {
  id: string;
  roomId: string;
  userId: string;
  displayName: string;
  role: 'leader' | 'member';
  status: 'pending' | 'approved' | 'rejected';
  canAddEntries: boolean;
  joinedAt: string;
}

export interface SharedRoomEntry {
  id: string;
  roomId: string;
  authorId: string;
  authorName: string;
  title: string;
  amount: number;
  occurredOn: string;
  note?: string;
  createdAt: string;
}

export interface SharedRoom {
  id: string;
  ownerId: string;
  title: string;
  description?: string;
  unit: string;
  targetAmount: number;
  inviteCode: string;
  hasPasscode: boolean;
  requireApproval: boolean;
  accentColor: string;
  createdAt: string;
  members: SharedRoomMember[];
  entries: SharedRoomEntry[];
}

export interface AurumSnapshot {
  profileName: string;
  theme: ThemePref;
  hideBalances: boolean;
  vaultPinHash?: string;
  customSubcategories: Record<string, string[]>;
  accounts: Account[];
  transactions: Transaction[];
  lots: AssetLot[];
  debts: DebtRecord[];
  goals: Goal[];
  notes: Note[];
  documents: VaultDocument[];
  watchlist: WatchlistItem[];
}

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'salary', name: 'Maaş', kind: 'income', icon: 'Banknote' },
  { id: 'freelance', name: 'Ek Gelir', kind: 'income', icon: 'Laptop' },
  { id: 'bonus', name: 'Prim', kind: 'income', icon: 'Gift' },
  { id: 'refund', name: 'İade', kind: 'income', icon: 'Undo2' },
  { id: 'rent', name: 'Kira', kind: 'expense', icon: 'Home' },
  { id: 'grocery', name: 'Market', kind: 'expense', icon: 'ShoppingCart' },
  { id: 'bills', name: 'Fatura', kind: 'expense', icon: 'Zap' },
  { id: 'transport', name: 'Ulaşım', kind: 'expense', icon: 'Bus' },
  { id: 'fuel', name: 'Akaryakıt', kind: 'expense', icon: 'Fuel' },
  { id: 'dining', name: 'Yemek', kind: 'expense', icon: 'Utensils' },
  { id: 'entertainment', name: 'Eğlence', kind: 'expense', icon: 'Clapperboard' },
  { id: 'health', name: 'Sağlık', kind: 'expense', icon: 'HeartPulse' },
  { id: 'shopping', name: 'Alışveriş', kind: 'expense', icon: 'ShoppingBag' },
  { id: 'subscription', name: 'Abonelik', kind: 'expense', icon: 'Repeat' },
  { id: 'installment', name: 'Taksit', kind: 'expense', icon: 'CreditCard' },
  { id: 'education', name: 'Eğitim', kind: 'expense', icon: 'GraduationCap' },
  { id: 'other', name: 'Diğer', kind: 'expense', icon: 'Circle' },
];

export const DEFAULT_SUBCATEGORIES: Record<string, readonly string[]> = {
  bills: ['Elektrik', 'Su', 'Doğalgaz', 'İnternet', 'Telefon', 'Aidat'],
  grocery: ['Ekmek', 'İçecek / Kola', 'Kahve & Çay', 'Meyve & Sebze', 'Et & Süt', 'Temizlik', 'Atıştırmalık'],
  subscription: ['Netflix', 'Spotify', 'YouTube', 'iCloud / Apple', 'Yapay Zeka'],
  transport: ['Toplu Taşıma', 'Taksi', 'Otopark', 'HGS / Köprü'],
  dining: ['Kahve', 'Öğle Yemeği', 'Akşam Yemeği', 'Fast Food', 'Tatlı'],
  health: ['Eczane', 'Doktor', 'Diş', 'Spor'],
  shopping: ['Giyim', 'Elektronik', 'Ev Eşyası', 'Kişisel Bakım'],
};

export function getSubcategoriesForCategory(
  categoryId: string,
  customMap?: Record<string, string[]>,
): string[] {
  const defaults = DEFAULT_SUBCATEGORIES[categoryId] ?? [];
  const custom = customMap?.[categoryId] ?? [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const label of [...defaults, ...custom]) {
    const clean = label.trim();
    if (!clean) continue;
    const key = clean.toLocaleLowerCase('tr-TR');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}
