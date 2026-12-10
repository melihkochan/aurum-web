import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Eye,
  EyeOff,
  Lock,
  Mail,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { claimQrSession, completeQrLogin, createQrSession, formatPairCode, type QrLoginSession } from '../lib/qrAuth';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { ThemePref } from '../lib/types';
import { BlindsThemeToggle } from './beui/BlindsThemeToggle';
import { OtpInput } from './beui/OtpInput';
import { SwarmQrCode } from './beui/SwarmQrCode';

type AuthMode = 'signin' | 'signup' | 'magic' | 'qr' | 'forgot';

interface LoginViewProps {
  theme: ThemePref;
  onToggleTheme: () => void;
  onDemoEnter: () => void;
  notice?: string;
  onDismissNotice?: () => void;
  onNavigatePublic?: (path: '/gizlilik' | '/destek') => void;
}

function localizeAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) {
    return 'E-posta veya şifre hatalı.';
  }
  if (m.includes('email not confirmed')) {
    return 'E-posta adresin henüz doğrulanmamış. Gelen kutunu kontrol et veya doğrulamayı tekrar gönder.';
  }
  if (m.includes('user already registered')) {
    return 'Bu e-posta ile zaten bir Aurum hesabı var. Giriş yapmayı veya Bağlantı ile sekmesini dene.';
  }
  if (m.includes('rate limit') || m.includes('security purposes')) {
    return 'Kısa sürede çok fazla deneme yapıldı. Lütfen biraz bekleyip tekrar dene.';
  }
  if (m.includes('password should be at least')) {
    return 'Şifre en az 6 karakter olmalı.';
  }
  if (m.includes('unable to validate email') || m.includes('invalid format')) {
    return 'Geçerli bir e-posta adresi gir.';
  }
  if (m.includes('token has expired') || m.includes('otp_expired') || m.includes('invalid token')) {
    return 'Doğrulama kodu geçersiz veya süresi dolmuş. Yeni bir bağlantı isteyebilirsin.';
  }
  return message;
}

export function LoginView({ theme, onToggleTheme, onDemoEnter, notice, onDismissNotice, onNavigatePublic }: LoginViewProps) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [needsVerify, setNeedsVerify] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  // QR Pairing State
  const [qrSession, setQrSession] = useState<QrLoginSession | null>(null);
  const [qrStatus, setQrStatus] = useState<'idle' | 'loading' | 'pending' | 'expired' | 'not_ready' | 'error'>('idle');
  const [qrSecondsLeft, setQrSecondsLeft] = useState(180);

  const startQrSession = useCallback(async () => {
    setQrStatus('loading');
    setError('');
    try {
      const sess = await createQrSession();
      setQrSession(sess);
      setQrSecondsLeft(Math.max(1, Math.floor((new Date(sess.expiresAt).getTime() - Date.now()) / 1000)));
      setQrStatus('pending');
    } catch (ex) {
      const msg = ex instanceof Error ? ex.message : '';
      if (msg === 'QR_NOT_READY') {
        setQrStatus('not_ready');
      } else {
        setQrStatus('error');
        setError(msg || 'QR kodu oluşturulamadı.');
      }
      setQrSession(null);
    }
  }, []);

  useEffect(() => {
    if (mode !== 'qr') return;
    if (!qrSession && qrStatus === 'idle') {
      void startQrSession();
    }
  }, [mode, qrSession, qrStatus, startQrSession]);

  // Countdown + 2s polling while QR session is active
  useEffect(() => {
    if (mode !== 'qr' || qrStatus !== 'pending' || !qrSession) return;
    let cancelled = false;

    const countdown = window.setInterval(() => {
      const sec = Math.max(0, Math.floor((new Date(qrSession.expiresAt).getTime() - Date.now()) / 1000));
      setQrSecondsLeft(sec);
      if (sec <= 0) {
        setQrStatus('expired');
      }
    }, 1000);

    let polling = false;
    const poller = window.setInterval(async () => {
      if (cancelled || polling) return;
      polling = true;
      try {
        const res = await claimQrSession(qrSession.id, qrSession.claimSecret);
        if (cancelled) return;
        if (res.status === 'approved' && res.tokenHash) {
          window.clearInterval(poller);
          window.clearInterval(countdown);
          const verifyErr = await completeQrLogin(res.tokenHash);
          if (verifyErr && !cancelled) {
            setError(localizeAuthError(verifyErr));
            setQrStatus('error');
          }
        } else if (res.status === 'expired') {
          setQrStatus('expired');
        }
      } finally {
        polling = false;
      }
    }, 2000);

    return () => {
      cancelled = true;
      window.clearInterval(countdown);
      window.clearInterval(poller);
    };
  }, [mode, qrStatus, qrSession]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError('');
    setInfo('');
    onDismissNotice?.();
    setNeedsVerify(false);
    if (next !== 'magic') {
      setOtpSent(false);
      setOtpCode('');
    }
    if (next === 'qr' && qrStatus === 'expired') {
      setQrStatus('idle');
      setQrSession(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onDismissNotice?.();
    if (!supabase || !isSupabaseConfigured) {
      setError('Bulut bağlantı ayarları eksik (.env).');
      return;
    }
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('E-posta adresini gir.');
      return;
    }

    setLoading(true);
    setError('');
    setInfo('');
    setNeedsVerify(false);

    try {
      if (mode === 'signin') {
        if (!password) {
          setError('Şifreni gir.');
          return;
        }
        const { error: authErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (authErr) {
          if (authErr.message.toLowerCase().includes('email not confirmed')) {
            setNeedsVerify(true);
          }
          setError(localizeAuthError(authErr.message));
        }
        return;
      }

      if (mode === 'signup') {
        if (password.length < 6) {
          setError('Şifre en az 6 karakter olmalı.');
          return;
        }
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: fullName.trim() ? { display_name: fullName.trim() } : undefined,
          },
        });
        if (signUpErr) {
          setError(localizeAuthError(signUpErr.message));
          return;
        }
        if (!data.session) {
          setInfo('Aurum hesabın oluşturuldu! E-postana gelen onay bağlantısına tıklayıp hemen giriş yapabilirsin.');
        }
        return;
      }

      if (mode === 'magic') {
        if (otpSent && otpCode.trim().length >= 6) {
          const { error: verifyErr } = await supabase.auth.verifyOtp({
            email: cleanEmail,
            token: otpCode.trim(),
            type: 'email',
          });
          if (verifyErr) setError(localizeAuthError(verifyErr.message));
          return;
        }

        const { error: otpErr } = await supabase.auth.signInWithOtp({
          email: cleanEmail,
          options: {
            emailRedirectTo: window.location.origin,
          },
        });
        if (otpErr) {
          setError(localizeAuthError(otpErr.message));
          return;
        }
        setOtpSent(true);
        setInfo('E-postana tek tıkla giriş bağlantısı ve doğrulama kodu gönderildi.');
        return;
      }

      if (mode === 'forgot') {
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: window.location.origin,
        });
        if (resetErr) {
          setError(localizeAuthError(resetErr.message));
          return;
        }
        setInfo('Şifre sıfırlama bağlantısı e-posta adresine gönderildi.');
      }
    } finally {
      setLoading(false);
    }
  };

  const resendVerification = async () => {
    if (!supabase || !email.trim()) return;
    setLoading(true);
    setError('');
    const { error: resendErr } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin },
    });
    setLoading(false);
    if (resendErr) setError(localizeAuthError(resendErr.message));
    else setInfo('Doğrulama e-postası tekrar gönderildi.');
  };

  const mm = String(Math.floor(qrSecondsLeft / 60)).padStart(2, '0');
  const ss = String(qrSecondsLeft % 60).padStart(2, '0');

  return (
    <div
      className="min-h-screen flex items-center justify-center p-6 lg:p-10 relative"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      <BlindsThemeToggle theme={theme} onToggle={onToggleTheme} className="fixed top-5 right-5" />

      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left Brand & Value Highlights */}
        <div className="lg:col-span-6 flex flex-col gap-6">
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center font-extrabold text-base tracking-wide"
              style={{ backgroundColor: 'var(--gold-soft)', color: 'var(--gold)', border: '1px solid var(--gold-border)' }}
            >
              Au
            </div>
            <div>
              <div className="text-xl font-extrabold tracking-tight">Aurum</div>
              <div className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                Kişisel Finans, Altın & Yaşam Merkezi
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <h1 className="text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight">
              Finansın telefonunla{' '}
              <span style={{ color: 'var(--gold)' }}>anlık senkron.</span>
            </h1>
            <p className="text-sm leading-relaxed max-w-md" style={{ color: 'var(--muted)' }}>
              iPhone uygulamandan QR kodunu okutarak saniyeler içinde bağlan, ya da e-postanla giriş yapıp tüm varlıklarını büyük ekrandan yönet.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3 pt-1">
            {[
              {
                icon: <QrCode size={16} style={{ color: 'var(--gold)' }} />,
                title: 'Telefondan QR ile Anında Giriş',
                desc: "Aurum iPhone uygulamasından Ayarlar → Web'e QR ile Bağlan yolunu açıp okut.",
              },
              {
                icon: <Coins size={16} style={{ color: 'var(--gold)' }} />,
                title: 'Canlı Altın, Döviz & Borç Takibi',
                desc: 'Portföyünden borç düş, altın alımlarını ve fatura/market kırılımlarını gör.',
              },
              {
                icon: <ShieldCheck size={16} style={{ color: 'var(--gold)' }} />,
                title: 'Her Kullanıcıya İzole Alan',
                desc: 'Yalnızca kendi e-postana bağlı verileri ve şifreli belgeleri görürsün.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="flex items-start gap-3 p-3.5 rounded-xl border"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                  style={{ backgroundColor: 'var(--gold-soft)' }}
                >
                  {item.icon}
                </div>
                <div>
                  <div className="text-xs font-bold">{item.title}</div>
                  <div className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                    {item.desc}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-6 flex justify-center lg:justify-end">
          <div
            className="aurum-card w-full max-w-md p-7 flex flex-col gap-5"
            style={{ boxShadow: 'var(--shadow)' }}
          >
            {notice ? (
              <div
                className="rounded-xl px-3.5 py-2.5 text-xs font-semibold flex items-start gap-2"
                style={{ backgroundColor: 'var(--gold-soft)', color: 'var(--gold)', border: '1px solid var(--gold-border)' }}
              >
                <ShieldCheck size={15} className="shrink-0 mt-0.5" />
                <span>{notice}</span>
              </div>
            ) : null}

            {mode !== 'forgot' ? (
              <div
                className="grid grid-cols-4 gap-1 p-1 rounded-xl"
                style={{ backgroundColor: 'var(--surface2)', border: '1px solid var(--border)' }}
              >
                {(
                  [
                    { key: 'signin', label: 'Giriş' },
                    { key: 'qr', label: 'QR ile' },
                    { key: 'signup', label: 'Kayıt' },
                    { key: 'magic', label: 'Link' },
                  ] as const
                ).map((t) => {
                  const active = mode === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => switchMode(t.key)}
                      className="py-2 px-1.5 rounded-lg text-xs font-bold cursor-pointer transition"
                      style={{
                        backgroundColor: active ? 'var(--surface)' : 'transparent',
                        color: active ? 'var(--gold)' : 'var(--muted)',
                        border: active ? '1px solid var(--border)' : '1px solid transparent',
                      }}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">Şifre Sıfırla</h2>
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="text-xs font-semibold cursor-pointer"
                  style={{ color: 'var(--gold)' }}
                >
                  Girişe dön →
                </button>
              </div>
            )}

            {mode === 'qr' ? (
              <div className="flex flex-col items-center gap-4 text-center">
                {qrStatus === 'loading' ? (
                  <div className="py-16 text-xs" style={{ color: 'var(--muted)' }}>
                    QR oturumu oluşturuluyor…
                  </div>
                ) : qrStatus === 'not_ready' ? (
                  <div
                    className="w-full p-4 rounded-xl text-left text-xs leading-relaxed flex flex-col gap-3"
                    style={{ backgroundColor: 'var(--gold-soft)', color: 'var(--gold)', border: '1px solid var(--gold-border)' }}
                  >
                    <div className="font-bold">QR Girişi Henüz Aktif Değil</div>
                    <p style={{ color: 'var(--text)' }}>
                      Supabase SQL Editor&apos;de <code className="font-semibold">202612090002_qr_web_login.sql</code> dosyasını çalıştırıp <code className="font-semibold">qr-approve</code> fonksiyonunu yayınladıktan sonra burası anında aktif olur.
                    </p>
                    <button
                      type="button"
                      onClick={startQrSession}
                      className="aurum-btn-secondary px-3 py-1.5 text-xs self-start cursor-pointer flex items-center gap-1.5"
                    >
                      <RefreshCw size={13} />
                      <span>Tekrar Kontrol Et</span>
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="relative">
                      {qrSession ? (
                        <SwarmQrCode value={qrSession.qrUri} expired={qrStatus === 'expired'} />
                      ) : (
                        <div className="w-52 h-52 rounded-2xl bg-white flex items-center justify-center text-xs text-black/50">
                          QR hazırlanıyor
                        </div>
                      )}
                      {qrStatus === 'expired' ? (
                        <button
                          type="button"
                          onClick={startQrSession}
                          className="aurum-btn-gold px-4 py-2 text-xs flex items-center gap-1.5 cursor-pointer absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 shadow-lg"
                        >
                          <RefreshCw size={14} />
                          <span>Yenile</span>
                        </button>
                      ) : null}
                    </div>

                    {qrSession ? (
                      <div className="flex flex-col gap-1.5 w-full">
                        <div className="flex items-center justify-center gap-2">
                          <span
                            className="px-3 py-1 rounded-lg text-xs font-extrabold tracking-widest tabular"
                            style={{ backgroundColor: 'var(--surface2)', color: 'var(--gold)', border: '1px solid var(--border)' }}
                          >
                            {formatPairCode(qrSession.pairCode)}
                          </span>
                          <span className="text-[11px] tabular" style={{ color: 'var(--muted)' }}>
                            {qrStatus === 'expired' ? 'Süre doldu' : `${mm}:${ss}`}
                          </span>
                          <button
                            type="button"
                            onClick={startQrSession}
                            className="p-1.5 rounded-lg cursor-pointer"
                            style={{ backgroundColor: 'var(--surface2)', color: 'var(--muted)' }}
                            title="Yeni QR üret"
                          >
                            <RefreshCw size={12.5} />
                          </button>
                        </div>
                        <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                          Telefonunda <strong style={{ color: 'var(--text)' }}>Aurum → Ayarlar → Web&apos;e QR ile Bağlan</strong> ekranını açıp okut veya yukarıdaki kodu yaz.
                        </p>
                      </div>
                    ) : null}

                    {error ? (
                      <div className="w-full rounded-lg px-3.5 py-2.5 text-xs font-semibold" style={{ backgroundColor: 'var(--neg-soft)', color: 'var(--neg)' }}>
                        {error}
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
                {mode === 'signup' ? (
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                      Adın
                    </span>
                    <div className="relative">
                      <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="ör. Melih"
                        className="aurum-input pl-10"
                        autoComplete="name"
                      />
                    </div>
                  </label>
                ) : null}

                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                    E-posta
                  </span>
                  <div className="relative">
                    <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="ornek@hotmail.com"
                      className="aurum-input pl-10"
                      autoComplete="email"
                    />
                  </div>
                </label>

                {mode === 'signin' || mode === 'signup' ? (
                  <label className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                        Şifre
                      </span>
                      {mode === 'signin' ? (
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-[11px] font-semibold cursor-pointer"
                          style={{ color: 'var(--gold)' }}
                        >
                          Şifremi unuttum
                        </button>
                      ) : null}
                    </div>
                    <div className="relative">
                      <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
                      <input
                        type={showPw ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="En az 6 karakter"
                        className="aurum-input pl-10 pr-10"
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                        style={{ color: 'var(--muted)' }}
                        aria-label={showPw ? 'Şifreyi gizle' : 'Şifreyi göster'}
                      >
                        {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </label>
                ) : null}

                {mode === 'magic' && otpSent ? (
                  <div className="flex flex-col gap-2 items-center py-1">
                    <span className="text-xs font-semibold text-center" style={{ color: 'var(--muted)' }}>
                      E-postana Gelen 6 Haneli Kod (veya maildeki linke tıkla)
                    </span>
                    <OtpInput value={otpCode} onChange={setOtpCode} autoFocus />
                  </div>
                ) : null}

                {mode === 'magic' && !otpSent ? (
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                    Şifre yazmadan e-posta adresine tek tıkla giriş bağlantısı ve kod gönderelim. Telefondaki Aurum hesabınla aynı maili kullanman yeterli.
                  </p>
                ) : null}

                {error ? (
                  <div
                    className="rounded-lg px-3.5 py-2.5 text-xs font-semibold flex flex-col gap-2"
                    style={{ backgroundColor: 'var(--neg-soft)', color: 'var(--neg)' }}
                  >
                    <span>{error}</span>
                    {needsVerify ? (
                      <button
                        type="button"
                        onClick={resendVerification}
                        className="text-left underline font-bold cursor-pointer"
                      >
                        Doğrulama mailini tekrar gönder
                      </button>
                    ) : null}
                  </div>
                ) : null}

                {info ? (
                  <div
                    className="rounded-lg px-3.5 py-2.5 text-xs font-semibold flex items-start gap-2"
                    style={{ backgroundColor: 'var(--pos-soft)', color: 'var(--pos)' }}
                  >
                    <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
                    <span>{info}</span>
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={loading}
                  className="aurum-btn-gold py-2.5 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 mt-1"
                >
                  <span>
                    {loading
                      ? 'İşleniyor…'
                      : mode === 'signin'
                        ? 'Giriş Yap'
                        : mode === 'signup'
                          ? 'Aurum Hesabı Oluştur'
                          : mode === 'magic'
                            ? otpSent && otpCode.length >= 6
                              ? 'Kodu Doğrula ve Gir'
                              : 'Giriş Bağlantısı Gönder'
                            : 'Sıfırlama Bağlantısı Gönder'}
                  </span>
                  <ArrowRight size={15} />
                </button>
              </form>
            )}

            <div className="flex items-center gap-3">
              <div className="h-px flex-1" style={{ backgroundColor: 'var(--border)' }} />
              <span className="text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                veya
              </span>
              <div className="h-px flex-1" style={{ backgroundColor: 'var(--border)' }} />
            </div>

            <button
              type="button"
              onClick={onDemoEnter}
              className="aurum-btn-secondary py-2.5 px-4 text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles size={14} style={{ color: 'var(--gold)' }} />
              <span>Örnek Hesapla İncele</span>
            </button>

            <div className="flex items-center justify-center gap-3 pt-1 text-[11px]" style={{ color: 'var(--muted)' }}>
              <a
                href="/gizlilik"
                onClick={(e) => {
                  if (!onNavigatePublic || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onNavigatePublic('/gizlilik');
                }}
                className="hover:underline"
                style={{ color: 'var(--muted)' }}
              >
                Gizlilik Politikası
              </a>
              <span>·</span>
              <a
                href="/destek"
                onClick={(e) => {
                  if (!onNavigatePublic || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onNavigatePublic('/destek');
                }}
                className="hover:underline"
                style={{ color: 'var(--muted)' }}
              >
                Destek &amp; İletişim
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
