import { supabase } from './supabase';

export interface QrLoginSession {
  id: string;
  pairCode: string;
  claimSecret: string;
  expiresAt: string;
  qrUri: string;
}

export interface QrClaimResult {
  status: 'pending' | 'approved' | 'claimed' | 'expired' | 'invalid' | 'unavailable';
  tokenHash?: string;
}

export function formatPairCode(code: string): string {
  const clean = code.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (clean.length <= 4) return clean;
  return `${clean.slice(0, 4)}-${clean.slice(4, 8)}`;
}

export function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web Tarayıcı';
  const ua = navigator.userAgent;
  if (ua.includes('Edg/')) return 'Microsoft Edge';
  if (ua.includes('Chrome/')) return 'Google Chrome';
  if (ua.includes('Safari/') && !ua.includes('Chrome/')) return 'Safari';
  if (ua.includes('Firefox/')) return 'Firefox';
  return 'Web Tarayıcı';
}

export async function createQrSession(deviceLabel = detectDeviceLabel()): Promise<QrLoginSession> {
  if (!supabase) throw new Error('Bulut bağlantısı yapılandırılmadı.');
  const { data, error } = await supabase.rpc('create_qr_login_session', {
    p_device_label: deviceLabel,
  });
  if (error || !data) {
    const msg = error?.message ?? 'QR oturumu başlatılamadı.';
    if (msg.toLowerCase().includes('create_qr_login_session') || error?.code === 'PGRST202' || error?.code === '42883') {
      throw new Error('QR_NOT_READY');
    }
    throw new Error(msg);
  }
  const row = data as { id: string; pair_code: string; claim_secret: string; expires_at: string };
  return {
    id: row.id,
    pairCode: row.pair_code,
    claimSecret: row.claim_secret,
    expiresAt: row.expires_at,
    qrUri: `aurum://qr-login?id=${encodeURIComponent(row.id)}&code=${encodeURIComponent(row.pair_code)}`,
  };
}

export async function claimQrSession(id: string, claimSecret: string): Promise<QrClaimResult> {
  if (!supabase) return { status: 'unavailable' };
  const { data, error } = await supabase.rpc('claim_qr_login_session', {
    p_id: id,
    p_claim_secret: claimSecret,
  });
  if (error || !data) return { status: 'unavailable' };
  const row = data as { status?: string; token_hash?: string };
  if (row.status === 'approved' && row.token_hash) {
    return { status: 'approved', tokenHash: row.token_hash };
  }
  if (
    row.status === 'pending' ||
    row.status === 'claimed' ||
    row.status === 'expired' ||
    row.status === 'invalid'
  ) {
    return { status: row.status };
  }
  return { status: 'pending' };
}

export async function completeQrLogin(tokenHash: string): Promise<string | null> {
  if (!supabase) return 'Bulut bağlantısı yapılandırılmadı.';
  const { error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: 'magiclink',
  });
  return error ? error.message : null;
}
