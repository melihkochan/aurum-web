import { supabase } from './supabase';
import type {
  Account,
  AssetLot,
  AurumSnapshot,
  DebtPayment,
  DebtRecord,
  Goal,
  Note,
  Transaction,
  VaultDocument,
  WatchlistItem,
} from './types';

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function isMissingSchemaFeatureError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const code = err.code ?? '';
  const msg = (err.message ?? '').toLowerCase();
  return (
    code === '42703' ||
    code === '42P01' ||
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    msg.includes('schema cache') ||
    msg.includes('does not exist') ||
    msg.includes('column')
  );
}

export async function ensureStarterAccounts(userId: string, displayName?: string): Promise<Account[]> {
  if (!supabase) return [];
  const cleanName = displayName?.trim() || null;
  if (cleanName) {
    await supabase.from('profiles').upsert({ id: userId, display_name: cleanName }, { onConflict: 'id' });
  } else {
    await supabase.from('profiles').upsert({ id: userId }, { onConflict: 'id' });
  }
  await supabase
    .from('user_preferences')
    .upsert({ user_id: userId, theme: 'dark', hide_balances: false }, { onConflict: 'user_id' });

  const starter = [
    { user_id: userId, client_id: 'acc_bank', name: 'Banka Hesabı', kind: 'bank', currency: 'TRY', opening_balance_minor: 0 },
    { user_id: userId, client_id: 'acc_cash', name: 'Cüzdan', kind: 'cash', currency: 'TRY', opening_balance_minor: 0 },
    { user_id: userId, client_id: 'acc_card', name: 'Kredi Kartı', kind: 'card', currency: 'TRY', opening_balance_minor: 0 },
  ];

  const { data: rows, error } = await supabase
    .from('accounts')
    .upsert(starter, { onConflict: 'user_id,client_id' })
    .select('id, client_id, name, kind, currency, opening_balance_minor, created_at');

  if (error || !rows) return [];
  return rows.map((r) => ({
    id: r.client_id || r.id,
    dbId: r.id,
    name: r.name,
    kind: r.kind,
    currency: r.currency ?? 'TRY',
    openingBalanceMinor: Number(r.opening_balance_minor ?? 0),
    createdAt: r.created_at,
  }));
}

export async function fetchAllData(userId: string, fallbackName?: string): Promise<AurumSnapshot> {
  if (!supabase) throw new Error('Bulut bağlantısı yapılandırılmadı.');

  let [
    profilesRes,
    prefsRes,
    accountsRes,
    txRes,
    lotsRes,
    debtsRes,
    debtPayRes,
    goalsRes,
    notesRes,
    docsRes,
    attRes,
    watchRes,
  ] = await Promise.all([
    supabase.from('profiles').select('id, display_name').eq('id', userId),
    supabase
      .from('user_preferences')
      .select('user_id, theme, hide_balances, custom_subcategories, vault_pin_hash')
      .eq('user_id', userId),
    supabase
      .from('accounts')
      .select('id, client_id, name, kind, currency, opening_balance_minor, card_color, bank_name, holder_name, last4, expiry, iban, created_at')
      .eq('user_id', userId),
    supabase
      .from('transactions')
      .select(
        'id, client_id, kind, amount_minor, gross_minor, deductions, account_id, to_account_id, category_id, subcategory, line_items, note, occurred_on, status, recurring_id, created_at',
      )
      .eq('user_id', userId),
    supabase
      .from('asset_lots')
      .select('id, client_id, asset_key, side, quantity, unit_price_minor, occurred_on, note, funding_account_id, created_at')
      .eq('user_id', userId),
    supabase
      .from('debts')
      .select('id, client_id, direction, person_name, unit, total_amount, due_on, note, created_at')
      .eq('user_id', userId),
    supabase
      .from('debt_payments')
      .select(
        'id, debt_id, client_id, quantity, unit_price_minor, total_paid_minor, occurred_on, funding_account_id, payment_source, linked_lot_id, note, created_at',
      )
      .eq('user_id', userId),
    supabase
      .from('goals')
      .select('id, client_id, title, icon, target_minor, saved_minor, target_on, created_at')
      .eq('user_id', userId),
    supabase.from('notes').select('id, client_id, title, body, pinned, created_at, updated_at').eq('user_id', userId),
    supabase
      .from('documents')
      .select('id, client_id, title, file_name, mime_type, size_bytes, category, storage_path, sync_status, created_at, updated_at')
      .eq('user_id', userId),
    supabase.from('transaction_attachments').select('id, transaction_id, document_id').eq('user_id', userId),
    supabase
      .from('watchlist_items')
      .select('id, client_id, title, media_type, status, rating, year, poster_url, note, created_at, updated_at')
      .eq('user_id', userId),
  ]);

  if (isMissingSchemaFeatureError(prefsRes.error)) {
    prefsRes = (await supabase
      .from('user_preferences')
      .select('user_id, theme, hide_balances')
      .eq('user_id', userId)) as typeof prefsRes;
  }
  if (isMissingSchemaFeatureError(accountsRes.error)) {
    accountsRes = (await supabase
      .from('accounts')
      .select('id, client_id, name, kind, currency, opening_balance_minor, created_at')
      .eq('user_id', userId)) as typeof accountsRes;
  }
  if (isMissingSchemaFeatureError(txRes.error)) {
    txRes = (await supabase
      .from('transactions')
      .select('id, client_id, kind, amount_minor, gross_minor, deductions, account_id, to_account_id, category_id, note, occurred_on, status, recurring_id, created_at')
      .eq('user_id', userId)) as typeof txRes;
  }
  if (isMissingSchemaFeatureError(debtPayRes.error)) {
    debtPayRes = (await supabase
      .from('debt_payments')
      .select('id, debt_id, client_id, quantity, unit_price_minor, total_paid_minor, occurred_on, funding_account_id, note, created_at')
      .eq('user_id', userId)) as typeof debtPayRes;
  }
  if (isMissingSchemaFeatureError(watchRes.error)) {
    watchRes = { ...watchRes, data: [], error: null } as typeof watchRes;
  }

  const firstErr = [
    profilesRes.error,
    prefsRes.error,
    accountsRes.error,
    txRes.error,
    lotsRes.error,
    debtsRes.error,
    debtPayRes.error,
    goalsRes.error,
    notesRes.error,
    docsRes.error,
    attRes.error,
    watchRes.error,
  ].find(Boolean);
  if (firstErr) throw new Error(firstErr.message);

  const accClientByUuid = new Map<string, string>();
  const accounts: Account[] = (accountsRes.data ?? []).map((r) => {
    const row = r as typeof r & {
      card_color?: string | null;
      bank_name?: string | null;
      holder_name?: string | null;
      last4?: string | null;
      expiry?: string | null;
      iban?: string | null;
    };
    const cid = row.client_id || row.id;
    accClientByUuid.set(row.id, cid);
    return {
      id: cid,
      dbId: row.id,
      name: row.name,
      kind: row.kind,
      currency: row.currency ?? 'TRY',
      openingBalanceMinor: Number(row.opening_balance_minor ?? 0),
      cardColor: row.card_color ?? undefined,
      bankName: row.bank_name ?? undefined,
      holderName: row.holder_name ?? undefined,
      last4: row.last4 ?? undefined,
      expiry: row.expiry ?? undefined,
      iban: row.iban ?? undefined,
      createdAt: row.created_at,
    };
  });

  const txClientByUuid = new Map<string, string>();
  const transactions: Transaction[] = (txRes.data ?? []).map((r) => {
    const cid = r.client_id || r.id;
    txClientByUuid.set(r.id, cid);
    return {
      id: cid,
      dbId: r.id,
      kind: r.kind,
      amountMinor: Number(r.amount_minor ?? 0),
      grossMinor: r.gross_minor ?? undefined,
      deductions: Array.isArray(r.deductions) ? r.deductions : undefined,
      accountId: accClientByUuid.get(r.account_id) ?? r.account_id,
      toAccountId: r.to_account_id ? accClientByUuid.get(r.to_account_id) ?? r.to_account_id : undefined,
      categoryId: r.category_id ?? undefined,
      subcategory: (r as { subcategory?: string | null }).subcategory ?? undefined,
      lineItems: Array.isArray((r as { line_items?: unknown }).line_items)
        ? ((r as { line_items: Transaction['lineItems'] }).line_items ?? undefined)
        : undefined,
      note: r.note ?? undefined,
      occurredOn: r.occurred_on,
      status: r.status ?? 'done',
      recurringId: r.recurring_id ?? undefined,
      createdAt: r.created_at,
    };
  });

  const lots: AssetLot[] = (lotsRes.data ?? []).map((r) => ({
    id: r.client_id || r.id,
    dbId: r.id,
    assetKey: r.asset_key,
    side: r.side,
    quantity: Number(r.quantity ?? 0),
    unitPriceMinor: Number(r.unit_price_minor ?? 0),
    occurredOn: r.occurred_on,
    note: r.note ?? undefined,
    fundingAccountId: r.funding_account_id ? accClientByUuid.get(r.funding_account_id) ?? r.funding_account_id : undefined,
    createdAt: r.created_at,
  }));

  const payByDebtUuid = new Map<string, DebtPayment[]>();
  for (const r of debtPayRes.data ?? []) {
    const row = r as typeof r & { payment_source?: string | null; linked_lot_id?: string | null };
    const p: DebtPayment = {
      id: row.client_id || row.id,
      dbId: row.id,
      quantity: Number(row.quantity ?? 0),
      unitPriceMinor: Number(row.unit_price_minor ?? 0),
      totalPaidMinor: Number(row.total_paid_minor ?? 0),
      occurredOn: row.occurred_on,
      fundingAccountId: row.funding_account_id
        ? accClientByUuid.get(row.funding_account_id) ?? row.funding_account_id
        : undefined,
      paymentSource:
        row.payment_source === 'portfolio' || row.payment_source === 'account' || row.payment_source === 'none'
          ? row.payment_source
          : row.funding_account_id
            ? 'account'
            : 'none',
      linkedLotId: row.linked_lot_id ?? undefined,
      note: row.note ?? undefined,
      createdAt: row.created_at,
    };
    payByDebtUuid.set(row.debt_id, [...(payByDebtUuid.get(row.debt_id) ?? []), p]);
  }

  const debts: DebtRecord[] = (debtsRes.data ?? []).map((r) => ({
    id: r.client_id || r.id,
    dbId: r.id,
    direction: r.direction,
    personName: r.person_name,
    unit: r.unit,
    totalAmount: Number(r.total_amount ?? 0),
    dueOn: r.due_on ?? undefined,
    note: r.note ?? undefined,
    payments: (payByDebtUuid.get(r.id) ?? []).sort((a, b) => b.occurredOn.localeCompare(a.occurredOn)),
    createdAt: r.created_at,
  }));

  const goals: Goal[] = (goalsRes.data ?? []).map((r) => ({
    id: r.client_id || r.id,
    dbId: r.id,
    title: r.title,
    icon: r.icon ?? 'Plane',
    targetMinor: Number(r.target_minor ?? 0),
    savedMinor: Number(r.saved_minor ?? 0),
    targetOn: r.target_on ?? undefined,
    createdAt: r.created_at,
  }));

  const notes: Note[] = (notesRes.data ?? []).map((r) => ({
    id: r.client_id || r.id,
    dbId: r.id,
    title: r.title,
    body: r.body ?? '',
    pinned: Boolean(r.pinned),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const txIdByDocUuid = new Map<string, string>();
  for (const a of attRes.data ?? []) {
    const txCid = txClientByUuid.get(a.transaction_id);
    if (txCid) txIdByDocUuid.set(a.document_id, txCid);
  }

  const documents: VaultDocument[] = (docsRes.data ?? []).map((r) => ({
    id: r.client_id || r.id,
    dbId: r.id,
    title: r.title,
    fileName: r.file_name,
    mimeType: r.mime_type,
    sizeBytes: Number(r.size_bytes ?? 0),
    category: r.category ?? 'other',
    transactionId: txIdByDocUuid.get(r.id),
    storagePath: r.storage_path ?? undefined,
    syncStatus: r.sync_status ?? 'synced',
    uploadedAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const watchlist: WatchlistItem[] = (watchRes.data ?? []).map((r) => ({
    id: r.client_id || r.id,
    dbId: r.id,
    title: r.title,
    mediaType: r.media_type,
    status: r.status,
    rating: r.rating ?? undefined,
    year: r.year ?? undefined,
    posterUrl: r.poster_url ?? undefined,
    note: r.note ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const prefRow = prefsRes.data?.[0] as
    | {
        theme?: 'dark' | 'light';
        hide_balances?: boolean;
        custom_subcategories?: Record<string, string[]> | null;
        vault_pin_hash?: string | null;
      }
    | undefined;

  const resolvedAccounts =
    accounts.length === 0 && transactions.length === 0
      ? await ensureStarterAccounts(userId, profilesRes.data?.[0]?.display_name || fallbackName)
      : accounts;

  return {
    profileName: profilesRes.data?.[0]?.display_name || fallbackName || 'Aurum',
    theme: prefRow?.theme === 'light' ? 'light' : 'dark',
    hideBalances: Boolean(prefRow?.hide_balances),
    vaultPinHash: prefRow?.vault_pin_hash ?? undefined,
    customSubcategories: prefRow?.custom_subcategories ?? {},
    accounts: resolvedAccounts,
    transactions,
    lots,
    debts,
    goals,
    notes,
    documents,
    watchlist,
  };
}

export async function saveAccountRemote(userId: string, account: Account): Promise<void> {
  if (!supabase) return;
  let { error } = await supabase.from('accounts').upsert(
    {
      user_id: userId,
      client_id: account.id,
      name: account.name,
      kind: account.kind,
      currency: account.currency,
      opening_balance_minor: account.openingBalanceMinor,
      card_color: account.cardColor ?? null,
      bank_name: account.bankName ?? null,
      holder_name: account.holderName ?? null,
      last4: account.last4 ?? null,
      expiry: account.expiry ?? null,
      iban: account.iban ?? null,
    },
    { onConflict: 'user_id,client_id' },
  );
  if (isMissingSchemaFeatureError(error)) {
    ({ error } = await supabase.from('accounts').upsert(
      {
        user_id: userId,
        client_id: account.id,
        name: account.name,
        kind: account.kind,
        currency: account.currency,
        opening_balance_minor: account.openingBalanceMinor,
      },
      { onConflict: 'user_id,client_id' },
    ));
  }
  if (error) throw new Error(error.message);
}

export async function saveVaultPinHashRemote(userId: string, pinHash: string | null): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('user_preferences')
    .upsert({ user_id: userId, vault_pin_hash: pinHash }, { onConflict: 'user_id' });
  if (error && !isMissingSchemaFeatureError(error)) throw new Error(error.message);
}

export async function deleteAccountRemote(userId: string, clientId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('accounts').delete().eq('user_id', userId).eq('client_id', clientId);
  if (error) throw new Error(error.message);
}

async function resolveAccountUuid(userId: string, clientId: string, known?: Account[]): Promise<string> {
  const local = known?.find((a) => a.id === clientId);
  if (local?.dbId) return local.dbId;
  if (!supabase) throw new Error('Bulut bağlantısı yapılandırılmadı.');
  const { data, error } = await supabase
    .from('accounts')
    .select('id')
    .eq('user_id', userId)
    .eq('client_id', clientId)
    .maybeSingle();
  if (error || !data) throw new Error('Hesap bulutta bulunamadı.');
  return data.id;
}

export async function saveTransactionRemote(
  userId: string,
  tx: Transaction,
  accounts: Account[],
): Promise<void> {
  if (!supabase) return;
  const accUuid = await resolveAccountUuid(userId, tx.accountId, accounts);
  const toUuid = tx.toAccountId ? await resolveAccountUuid(userId, tx.toAccountId, accounts) : null;

  const payload = {
    user_id: userId,
    client_id: tx.id,
    kind: tx.kind,
    amount_minor: tx.amountMinor,
    gross_minor: tx.grossMinor ?? null,
    deductions: tx.deductions ?? null,
    account_id: accUuid,
    to_account_id: toUuid,
    category_id: tx.categoryId ?? null,
    subcategory: tx.subcategory ?? null,
    line_items: tx.lineItems ?? null,
    note: tx.note ?? null,
    occurred_on: tx.occurredOn,
    status: tx.status,
  };
  let { error } = await supabase.from('transactions').upsert(payload, { onConflict: 'user_id,client_id' });
  if (isMissingSchemaFeatureError(error)) {
    const { subcategory: _s, line_items: _li, ...base } = payload;
    ({ error } = await supabase.from('transactions').upsert(base, { onConflict: 'user_id,client_id' }));
  }
  if (error) throw new Error(error.message);
}

export async function deleteTransactionRemote(userId: string, clientId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('transactions').delete().eq('user_id', userId).eq('client_id', clientId);
  if (error) throw new Error(error.message);
}

export async function saveLotRemote(userId: string, lot: AssetLot, accounts: Account[]): Promise<void> {
  if (!supabase) return;
  const fundUuid = lot.fundingAccountId ? await resolveAccountUuid(userId, lot.fundingAccountId, accounts) : null;
  const { error } = await supabase.from('asset_lots').upsert(
    {
      user_id: userId,
      client_id: lot.id,
      asset_key: lot.assetKey,
      side: lot.side,
      quantity: lot.quantity,
      unit_price_minor: lot.unitPriceMinor,
      occurred_on: lot.occurredOn,
      note: lot.note ?? null,
      funding_account_id: fundUuid,
    },
    { onConflict: 'user_id,client_id' },
  );
  if (error) throw new Error(error.message);
}

export async function deleteLotRemote(userId: string, clientId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('asset_lots').delete().eq('user_id', userId).eq('client_id', clientId);
  if (error) throw new Error(error.message);
}

export async function saveDebtRemote(userId: string, debt: DebtRecord): Promise<string | undefined> {
  if (!supabase) return debt.dbId;
  const { data, error } = await supabase
    .from('debts')
    .upsert(
      {
        user_id: userId,
        client_id: debt.id,
        direction: debt.direction,
        person_name: debt.personName,
        unit: debt.unit,
        total_amount: debt.totalAmount,
        due_on: debt.dueOn ?? null,
        note: debt.note ?? null,
      },
      { onConflict: 'user_id,client_id' },
    )
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  return data?.id;
}

export async function deleteDebtRemote(userId: string, clientId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('debts').delete().eq('user_id', userId).eq('client_id', clientId);
  if (error) throw new Error(error.message);
}

export async function saveDebtPaymentRemote(
  userId: string,
  debt: DebtRecord,
  payment: DebtPayment,
  accounts: Account[],
): Promise<void> {
  if (!supabase) return;
  const debtUuid = debt.dbId ?? (await saveDebtRemote(userId, debt));
  if (!debtUuid) throw new Error('Borç UUID alınamadı.');
  const fundUuid =
    payment.paymentSource === 'account' && payment.fundingAccountId
      ? await resolveAccountUuid(userId, payment.fundingAccountId, accounts)
      : null;

  const payload = {
    user_id: userId,
    debt_id: debtUuid,
    client_id: payment.id,
    quantity: payment.quantity,
    unit_price_minor: payment.unitPriceMinor,
    total_paid_minor: payment.totalPaidMinor,
    occurred_on: payment.occurredOn,
    funding_account_id: fundUuid,
    payment_source: payment.paymentSource ?? 'none',
    linked_lot_id: payment.linkedLotId ?? null,
    note: payment.note ?? null,
  };
  let { error } = await supabase.from('debt_payments').upsert(payload, { onConflict: 'user_id,client_id' });
  if (isMissingSchemaFeatureError(error)) {
    const { payment_source: _ps, linked_lot_id: _ll, ...base } = payload;
    ({ error } = await supabase.from('debt_payments').upsert(base, { onConflict: 'user_id,client_id' }));
  }
  if (error) throw new Error(error.message);
}

export async function deleteDebtPaymentRemote(userId: string, clientId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('debt_payments').delete().eq('user_id', userId).eq('client_id', clientId);
  if (error) throw new Error(error.message);
}

export async function saveGoalRemote(userId: string, goal: Goal): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('goals').upsert(
    {
      user_id: userId,
      client_id: goal.id,
      title: goal.title,
      icon: goal.icon,
      target_minor: goal.targetMinor,
      saved_minor: goal.savedMinor,
      target_on: goal.targetOn ?? null,
    },
    { onConflict: 'user_id,client_id' },
  );
  if (error) throw new Error(error.message);
}

export async function deleteGoalRemote(userId: string, clientId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('goals').delete().eq('user_id', userId).eq('client_id', clientId);
  if (error) throw new Error(error.message);
}

export async function saveNoteRemote(userId: string, note: Note): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('notes').upsert(
    {
      user_id: userId,
      client_id: note.id,
      title: note.title,
      body: note.body,
      pinned: Boolean(note.pinned),
    },
    { onConflict: 'user_id,client_id' },
  );
  if (error) throw new Error(error.message);
}

export async function deleteNoteRemote(userId: string, clientId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('notes').delete().eq('user_id', userId).eq('client_id', clientId);
  if (error) throw new Error(error.message);
}

export async function saveWatchItemRemote(userId: string, item: WatchlistItem): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('watchlist_items').upsert(
    {
      user_id: userId,
      client_id: item.id,
      title: item.title,
      media_type: item.mediaType,
      status: item.status,
      rating: item.rating ?? null,
      year: item.year ?? null,
      poster_url: item.posterUrl ?? null,
      note: item.note ?? null,
    },
    { onConflict: 'user_id,client_id' },
  );
  if (error && !isMissingSchemaFeatureError(error)) throw new Error(error.message);
}

export async function deleteWatchItemRemote(userId: string, clientId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('watchlist_items').delete().eq('user_id', userId).eq('client_id', clientId);
  if (error && !isMissingSchemaFeatureError(error)) throw new Error(error.message);
}

export async function getSignedDocumentUrl(storagePath: string): Promise<string> {
  if (!supabase) throw new Error('Bulut bağlantısı yapılandırılmadı.');
  const { data, error } = await supabase.storage.from('aurum-documents').createSignedUrl(storagePath, 120);
  if (error || !data?.signedUrl) throw new Error(error?.message ?? 'Belge bağlantısı oluşturulamadı.');
  return data.signedUrl;
}

export async function uploadDocumentFromWeb(opts: {
  userId: string;
  file: File;
  title?: string;
  category?: string;
  transactionClientId?: string;
  transactions?: Transaction[];
}): Promise<VaultDocument> {
  if (!supabase) throw new Error('Bulut bağlantısı yapılandırılmadı.');
  if (opts.file.size > 20 * 1024 * 1024) {
    throw new Error('Dosya boyutu 20 MB sınırını aşıyor.');
  }
  const docId = uid('doc');
  const safeName = opts.file.name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_+/g, '_') || 'belge';
  const storagePath = `${opts.userId}/documents/${docId}/${safeName}`;

  const { error: upErr } = await supabase.storage.from('aurum-documents').upload(storagePath, opts.file, {
    contentType: opts.file.type || 'application/octet-stream',
    upsert: true,
  });
  if (upErr) throw new Error(upErr.message);

  const now = new Date().toISOString();
  const title = opts.title?.trim() || opts.file.name.replace(/\.[^.]+$/, '') || opts.file.name;
  const { data: inserted, error: docErr } = await supabase
    .from('documents')
    .upsert(
      {
        user_id: opts.userId,
        client_id: docId,
        title,
        file_name: opts.file.name,
        mime_type: opts.file.type || 'application/octet-stream',
        size_bytes: opts.file.size,
        category: opts.category || 'receipt',
        storage_path: storagePath,
        sync_status: 'synced',
      },
      { onConflict: 'user_id,client_id' },
    )
    .select('id')
    .single();
  if (docErr) throw new Error(docErr.message);

  if (opts.transactionClientId && inserted?.id) {
    const txObj = opts.transactions?.find((t) => t.id === opts.transactionClientId);
    let txUuid = txObj?.dbId;
    if (!txUuid) {
      const { data: txRow } = await supabase
        .from('transactions')
        .select('id')
        .eq('user_id', opts.userId)
        .eq('client_id', opts.transactionClientId)
        .maybeSingle();
      txUuid = txRow?.id;
    }
    if (txUuid) {
      await supabase.from('transaction_attachments').upsert(
        {
          user_id: opts.userId,
          transaction_id: txUuid,
          document_id: inserted.id,
        },
        { onConflict: 'transaction_id,document_id' },
      );
    }
  }

  return {
    id: docId,
    dbId: inserted?.id,
    title,
    fileName: opts.file.name,
    mimeType: opts.file.type || 'application/octet-stream',
    sizeBytes: opts.file.size,
    category: opts.category || 'receipt',
    transactionId: opts.transactionClientId,
    storagePath,
    syncStatus: 'synced',
    uploadedAt: now,
    updatedAt: now,
  };
}

export async function deleteDocumentRemote(userId: string, doc: VaultDocument): Promise<void> {
  if (!supabase) return;
  if (doc.dbId) {
    await supabase.from('transaction_attachments').delete().eq('user_id', userId).eq('document_id', doc.dbId);
  }
  await supabase.from('documents').delete().eq('user_id', userId).eq('client_id', doc.id);
  if (doc.storagePath) {
    await supabase.storage.from('aurum-documents').remove([doc.storagePath]);
  }
}

export { uid };
