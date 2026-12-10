import { supabase } from './supabase';
import type { ActiveDevice, AssetKey, NotificationEvent, PriceAlert, SharedRoom, SharedRoomEntry, SharedRoomMember } from './types';

function isMissingSchemaError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const code = err.code ?? '';
  const msg = (err.message ?? '').toLowerCase();
  return (
    code === '42703' ||
    code === '42P01' ||
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    code === 'PGRST202' ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  );
}

export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text.trim());
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

const WEB_DEVICE_KEY_STORAGE = 'aurum-web-device-key';

function createWebDeviceKey(): string {
  return `web_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getWebDeviceKey(): string {
  try {
    let existing = localStorage.getItem(WEB_DEVICE_KEY_STORAGE);
    if (!existing) {
      existing = createWebDeviceKey();
      localStorage.setItem(WEB_DEVICE_KEY_STORAGE, existing);
    }
    return existing;
  } catch {
    return 'web_browser';
  }
}

export function rotateWebDeviceKey(): string {
  const fresh = createWebDeviceKey();
  try {
    localStorage.setItem(WEB_DEVICE_KEY_STORAGE, fresh);
  } catch {
    // ignore storage errors
  }
  return fresh;
}

export function getWebDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web Tarayıcı';
  const ua = navigator.userAgent;
  const browser = ua.includes('Edg/')
    ? 'Edge'
    : ua.includes('Chrome/')
      ? 'Chrome'
      : ua.includes('Safari/') && !ua.includes('Chrome/')
        ? 'Safari'
        : ua.includes('Firefox/')
          ? 'Firefox'
          : 'Tarayıcı';
  const os = ua.includes('Windows') ? 'Windows' : ua.includes('Mac') ? 'Mac' : ua.includes('Linux') ? 'Linux' : 'Masaüstü';
  return `${browser} · ${os}`;
}

const NOTIFIED_WEB_DEVICES_KEY = 'aurum-notified-web-devices';
const heartbeatInFlight = new Map<string, Promise<{ revoked: boolean }>>();
const notifiedWebDeviceKeys = new Set<string>();
const dispatchDedupe = new Map<string, number>();

function hasNotifiedWebDevice(cacheKey: string): boolean {
  if (notifiedWebDeviceKeys.has(cacheKey)) return true;
  try {
    const raw = sessionStorage.getItem(NOTIFIED_WEB_DEVICES_KEY);
    if (!raw) return false;
    const arr = JSON.parse(raw) as unknown;
    return Array.isArray(arr) && arr.includes(cacheKey);
  } catch {
    return false;
  }
}

function markNotifiedWebDevice(cacheKey: string): void {
  notifiedWebDeviceKeys.add(cacheKey);
  try {
    const raw = sessionStorage.getItem(NOTIFIED_WEB_DEVICES_KEY);
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    const list = Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : [];
    if (!list.includes(cacheKey)) {
      list.push(cacheKey);
      sessionStorage.setItem(NOTIFIED_WEB_DEVICES_KEY, JSON.stringify(list.slice(-20)));
    }
  } catch {
    // ignore storage errors
  }
}

export async function heartbeatWebDevice(userId: string): Promise<{ revoked: boolean }> {
  if (!supabase) return { revoked: false };
  const deviceKey = getWebDeviceKey();
  const cacheKey = `${userId}:${deviceKey}`;
  const inflight = heartbeatInFlight.get(cacheKey);
  if (inflight) return inflight;

  const task = (async (): Promise<{ revoked: boolean }> => {
    const { data: existing, error: selErr } = await supabase
      .from('active_devices')
      .select('id, revoked_at')
      .eq('user_id', userId)
      .eq('device_key', deviceKey)
      .maybeSingle();

    if (isMissingSchemaError(selErr)) return { revoked: false };
    if (existing?.revoked_at) return { revoked: true };

    const label = getWebDeviceLabel();
    await supabase.from('active_devices').upsert(
      {
        user_id: userId,
        device_key: deviceKey,
        device_label: label,
        platform: 'web',
        last_seen_at: new Date().toISOString(),
        revoked_at: null,
      },
      { onConflict: 'user_id,device_key' },
    );

    if (!existing && !hasNotifiedWebDevice(cacheKey)) {
      markNotifiedWebDevice(cacheKey);
      void dispatchPushEvent({
        scope: 'self',
        category: 'device',
        title: 'Yeni Web Oturumu Açıldı',
        body: `${label} ile Aurum Web oturumu başlatıldı.`,
        route: '/ayarlar',
      });
    }

    return { revoked: false };
  })().finally(() => {
    heartbeatInFlight.delete(cacheKey);
  });

  heartbeatInFlight.set(cacheKey, task);
  return task;
}

export async function fetchActiveDevices(userId: string): Promise<ActiveDevice[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('active_devices')
    .select('id, device_key, device_label, platform, last_seen_at, revoked_at')
    .eq('user_id', userId)
    .is('revoked_at', null)
    .order('last_seen_at', { ascending: false });

  if (error || !data) return [];
  return data.map((r) => ({
    id: r.id,
    deviceKey: r.device_key,
    deviceLabel: r.device_label,
    platform: r.platform as 'web' | 'ios' | 'android',
    lastSeenAt: r.last_seen_at,
    revokedAt: r.revoked_at ?? undefined,
  }));
}

export async function revokeActiveDevice(userId: string, id: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('active_devices')
    .update({ revoked_at: new Date().toISOString() })
    .eq('user_id', userId)
    .eq('id', id);
  if (error && !isMissingSchemaError(error)) throw new Error(error.message);
}

export async function revokeActiveDeviceByKey(userId: string, deviceKey: string): Promise<void> {
  if (!supabase || !deviceKey) return;
  try {
    await supabase
      .from('active_devices')
      .update({ revoked_at: new Date().toISOString() })
      .eq('user_id', userId)
      .eq('device_key', deviceKey);
  } catch {
    // non-fatal during sign-out
  }
}

/* --------------------- Shared Debt Rooms --------------------- */

export async function fetchSharedRooms(): Promise<{ supported: boolean; rooms: SharedRoom[] }> {
  if (!supabase) return { supported: false, rooms: [] };
  const { data: roomRows, error } = await supabase
    .from('shared_rooms')
    .select('id, owner_id, title, description, unit, target_amount, invite_code, passcode_hash, require_approval, accent_color, created_at')
    .order('created_at', { ascending: false });

  if (isMissingSchemaError(error)) return { supported: false, rooms: [] };
  if (error) throw new Error(error.message);
  if (!roomRows || roomRows.length === 0) return { supported: true, rooms: [] };

  const roomIds = roomRows.map((r) => r.id);
  const [memRes, entRes] = await Promise.all([
    supabase
      .from('shared_room_members')
      .select('id, room_id, user_id, display_name, role, status, can_add_entries, joined_at')
      .in('room_id', roomIds),
    supabase
      .from('shared_room_entries')
      .select('id, room_id, author_id, author_name, title, amount, occurred_on, note, created_at')
      .in('room_id', roomIds)
      .order('occurred_on', { ascending: false }),
  ]);

  const membersByRoom = new Map<string, SharedRoomMember[]>();
  for (const m of memRes.data ?? []) {
    membersByRoom.set(m.room_id, [
      ...(membersByRoom.get(m.room_id) ?? []),
      {
        id: m.id,
        roomId: m.room_id,
        userId: m.user_id,
        displayName: m.display_name,
        role: m.role,
        status: m.status,
        canAddEntries: Boolean(m.can_add_entries),
        joinedAt: m.joined_at,
      },
    ]);
  }

  const entriesByRoom = new Map<string, SharedRoomEntry[]>();
  for (const e of entRes.data ?? []) {
    entriesByRoom.set(e.room_id, [
      ...(entriesByRoom.get(e.room_id) ?? []),
      {
        id: e.id,
        roomId: e.room_id,
        authorId: e.author_id,
        authorName: e.author_name,
        title: e.title,
        amount: Number(e.amount ?? 0),
        occurredOn: e.occurred_on,
        note: e.note ?? undefined,
        createdAt: e.created_at,
      },
    ]);
  }

  return {
    supported: true,
    rooms: roomRows.map((r) => ({
      id: r.id,
      ownerId: r.owner_id,
      title: r.title,
      description: r.description ?? undefined,
      unit: r.unit,
      targetAmount: Number(r.target_amount ?? 0),
      inviteCode: r.invite_code,
      hasPasscode: Boolean(r.passcode_hash),
      requireApproval: Boolean(r.require_approval),
      accentColor: r.accent_color || '#D6BD8A',
      createdAt: r.created_at,
      members: membersByRoom.get(r.id) ?? [],
      entries: entriesByRoom.get(r.id) ?? [],
    })),
  };
}

export async function createSharedRoom(input: {
  ownerId: string;
  ownerName: string;
  title: string;
  description?: string;
  unit: string;
  targetAmount: number;
  passcode?: string;
  requireApproval: boolean;
  accentColor: string;
}): Promise<void> {
  if (!supabase) throw new Error('Bulut bağlantısı yapılandırılmadı.');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let inviteCode = '';
  for (let i = 0; i < 6; i++) inviteCode += chars[Math.floor(Math.random() * chars.length)]!;
  const passcodeHash = input.passcode?.trim() ? await sha256Hex(input.passcode.trim()) : null;

  const { data: room, error } = await supabase
    .from('shared_rooms')
    .insert({
      owner_id: input.ownerId,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      unit: input.unit,
      target_amount: input.targetAmount,
      invite_code: inviteCode,
      passcode_hash: passcodeHash,
      require_approval: input.requireApproval,
      accent_color: input.accentColor,
    })
    .select('id')
    .single();

  if (error || !room) throw new Error(error?.message ?? 'Ortak alan oluşturulamadı.');

  await supabase.from('shared_room_members').upsert(
    {
      room_id: room.id,
      user_id: input.ownerId,
      display_name: input.ownerName.trim() || 'Lider',
      role: 'leader',
      status: 'approved',
      can_add_entries: true,
    },
    { onConflict: 'room_id,user_id' },
  );
}

export async function joinSharedRoom(input: {
  inviteCode: string;
  passcode?: string;
  displayName: string;
}): Promise<{ ok: boolean; status?: string; error?: string }> {
  if (!supabase) return { ok: false, error: 'Bulut bağlantısı yok.' };
  const { data, error } = await supabase.rpc('join_shared_room', {
    p_invite_code: input.inviteCode.trim(),
    p_passcode: input.passcode?.trim() || null,
    p_display_name: input.displayName.trim() || 'Üye',
  });
  if (error) return { ok: false, error: error.message };
  return (data ?? { ok: false, error: 'Katılım başarısız.' }) as { ok: boolean; status?: string; error?: string };
}

export async function updateSharedRoomMember(
  memberId: string,
  patch: { status?: 'pending' | 'approved' | 'rejected'; canAddEntries?: boolean },
): Promise<void> {
  if (!supabase) return;
  const payload: Record<string, unknown> = {};
  if (patch.status !== undefined) payload.status = patch.status;
  if (patch.canAddEntries !== undefined) payload.can_add_entries = patch.canAddEntries;
  const { error } = await supabase.from('shared_room_members').update(payload).eq('id', memberId);
  if (error) throw new Error(error.message);
}

export async function addSharedRoomEntry(input: {
  roomId: string;
  authorId: string;
  authorName: string;
  title: string;
  amount: number;
  occurredOn: string;
  note?: string;
}): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('shared_room_entries').insert({
    room_id: input.roomId,
    author_id: input.authorId,
    author_name: input.authorName,
    title: input.title.trim(),
    amount: input.amount,
    occurred_on: input.occurredOn,
    note: input.note?.trim() || null,
  });
  if (error) throw new Error(error.message);

  void dispatchPushEvent({
    scope: 'room',
    roomId: input.roomId,
    excludeSelf: true,
    category: 'shared_room',
    title: 'Ortak Borç Hareketi',
    body: `${input.authorName}: ${input.title.trim()} (${input.amount} ₺)`,
    route: '/ortak-borclar',
  });
}

export async function deleteSharedRoom(roomId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('shared_rooms').delete().eq('id', roomId);
  if (error) throw new Error(error.message);
}

/* --------------------- Push Dispatch, Price Alerts & Events --------------------- */

export async function dispatchPushEvent(input: {
  scope?: 'self' | 'room';
  roomId?: string;
  excludeSelf?: boolean;
  category: string;
  title: string;
  body: string;
  route?: string;
}): Promise<void> {
  if (!supabase) return;
  const now = Date.now();
  for (const [k, ts] of dispatchDedupe.entries()) {
    if (now - ts >= 10_000) dispatchDedupe.delete(k);
  }
  const dedupeKey = `${input.scope ?? 'self'}|${input.roomId ?? ''}|${input.category}|${input.title.trim().toLowerCase()}|${input.body.trim().toLowerCase()}`;
  const prev = dispatchDedupe.get(dedupeKey);
  if (prev !== undefined && now - prev < 10_000) {
    return;
  }
  dispatchDedupe.set(dedupeKey, now);

  try {
    const { error } = await supabase.functions.invoke('push-dispatch', { body: input });
    if (!error) return;
  } catch {
    // Fallback to direct notification_events insert below
  }
  if (input.scope !== 'room') {
    try {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user?.id) return;
      await supabase.from('notification_events').insert({
        user_id: u.user.id,
        category: input.category,
        title: input.title,
        body: input.body,
        route: input.route ?? null,
      });
    } catch {
      // yoksay
    }
  }
}

export async function fetchNotificationEvents(userId: string): Promise<NotificationEvent[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('notification_events')
    .select('id, category, title, body, route, read_at, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(25);
  if (error || !data) return [];
  return data.map((r) => ({
    id: r.id,
    category: r.category,
    title: r.title,
    body: r.body,
    route: r.route ?? undefined,
    readAt: r.read_at ?? undefined,
    createdAt: r.created_at,
  }));
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  if (!supabase) return;
  await supabase
    .from('notification_events')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', userId)
    .is('read_at', null);
}

export async function fetchPriceAlerts(userId: string): Promise<{ supported: boolean; alerts: PriceAlert[] }> {
  if (!supabase) return { supported: false, alerts: [] };
  const { data, error } = await supabase
    .from('price_alerts')
    .select('id, asset_key, direction, target_price_minor, active, triggered_at, note, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (isMissingSchemaError(error)) return { supported: false, alerts: [] };
  if (error || !data) return { supported: true, alerts: [] };
  return {
    supported: true,
    alerts: data.map((r) => ({
      id: r.id,
      assetKey: r.asset_key as AssetKey,
      direction: r.direction as 'above' | 'below',
      targetPriceMinor: Number(r.target_price_minor ?? 0),
      active: Boolean(r.active),
      triggeredAt: r.triggered_at ?? undefined,
      note: r.note ?? undefined,
      createdAt: r.created_at,
    })),
  };
}

export async function createPriceAlert(
  userId: string,
  input: { assetKey: AssetKey; direction: 'above' | 'below'; targetPriceMinor: number; note?: string },
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('price_alerts').insert({
    user_id: userId,
    asset_key: input.assetKey,
    direction: input.direction,
    target_price_minor: input.targetPriceMinor,
    note: input.note?.trim() || null,
    active: true,
  });
  if (error) throw new Error(error.message);
}

export async function deletePriceAlert(userId: string, id: string): Promise<void> {
  if (!supabase) return;
  await supabase.from('price_alerts').delete().eq('user_id', userId).eq('id', id);
}
