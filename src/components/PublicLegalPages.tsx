import React from 'react';
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Lock,
  Mail,
  ShieldCheck,
  Smartphone,
  Trash2,
  Users,
} from 'lucide-react';
import type { ThemePref } from '../lib/types';
import { BlindsThemeToggle } from './beui/BlindsThemeToggle';

export type PublicPage = 'privacy' | 'support';

interface PublicLegalPagesProps {
  page: PublicPage;
  theme: ThemePref;
  onToggleTheme: () => void;
  onNavigate: (path: '/' | '/gizlilik' | '/destek') => void;
}

const APP_STORE_URL = (import.meta.env.VITE_APP_STORE_URL as string | undefined)?.trim() || '';
const TESTFLIGHT_URL = (import.meta.env.VITE_TESTFLIGHT_URL as string | undefined)?.trim() || '';

export function PublicLegalPages({ page, theme, onToggleTheme, onNavigate }: PublicLegalPagesProps) {
  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: '/' | '/gizlilik' | '/destek') => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}>
      {/* Sticky Public Header */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{ backgroundColor: 'color-mix(in srgb, var(--bg) 88%, transparent)', borderColor: 'var(--border)' }}
      >
        <div className="max-w-4xl mx-auto px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <a
            href="/"
            onClick={(e) => handleLink(e, '/')}
            className="flex items-center gap-2.5 no-underline"
            style={{ color: 'var(--text)' }}
          >
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center font-extrabold text-sm"
              style={{ backgroundColor: 'var(--gold-soft)', color: 'var(--gold)', border: '1px solid var(--gold-border)' }}
            >
              Au
            </div>
            <div>
              <div className="text-sm font-extrabold leading-tight">Aurum</div>
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                Kişisel Finans, Altın &amp; Yaşam Merkezi
              </div>
            </div>
          </a>

          <nav className="flex items-center gap-2">
            <a
              href="/gizlilik"
              onClick={(e) => handleLink(e, '/gizlilik')}
              className="px-3 py-1.5 rounded-lg text-xs font-bold transition no-underline"
              style={{
                backgroundColor: page === 'privacy' ? 'var(--gold-soft)' : 'transparent',
                color: page === 'privacy' ? 'var(--gold)' : 'var(--muted)',
                border: page === 'privacy' ? '1px solid var(--gold-border)' : '1px solid transparent',
              }}
            >
              Gizlilik Politikası
            </a>
            <a
              href="/destek"
              onClick={(e) => handleLink(e, '/destek')}
              className="px-3 py-1.5 rounded-lg text-xs font-bold transition no-underline"
              style={{
                backgroundColor: page === 'support' ? 'var(--gold-soft)' : 'transparent',
                color: page === 'support' ? 'var(--gold)' : 'var(--muted)',
                border: page === 'support' ? '1px solid var(--gold-border)' : '1px solid transparent',
              }}
            >
              Destek &amp; İletişim
            </a>
            <a
              href="/"
              onClick={(e) => handleLink(e, '/')}
              className="aurum-btn-secondary px-3 py-1.5 text-xs flex items-center gap-1.5 no-underline"
            >
              <ArrowLeft size={13} />
              <span>Uygulamaya Dön</span>
            </a>
            <BlindsThemeToggle theme={theme} onToggle={onToggleTheme} />
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-5 py-8 flex flex-col gap-6">
        {page === 'privacy' ? (
          <>
            <div className="aurum-card p-6 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="px-2.5 py-1 rounded-full text-[11px] font-bold"
                  style={{ backgroundColor: 'var(--gold-soft)', color: 'var(--gold)', border: '1px solid var(--gold-border)' }}
                >
                  App Store &amp; KVKK Uyumlu
                </span>
                <span className="text-xs" style={{ color: 'var(--muted)' }}>
                  Son Güncelleme: 10 Aralık 2026
                </span>
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight">Aurum Gizlilik Politikası</h1>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                Aurum; kişisel finans, altın/döviz portföyü, borç-alacak ve belge yönetimini güvenli şekilde takip etmenizi sağlayan kişisel finans uygulamasıdır. Veri sorumlusu ve geliştirici: <strong style={{ color: 'var(--text)' }}>Melih Koçan</strong> (<a href="mailto:melih-kochan@hotmail.com" className="underline" style={{ color: 'var(--gold)' }}>melih-kochan@hotmail.com</a>).
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="aurum-card p-5 flex flex-col gap-2.5">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <ShieldCheck size={16} style={{ color: 'var(--gold)' }} />
                  <span>1. Toplanan Veriler ve Kullanım Amacı</span>
                </div>
                <ul className="text-xs leading-relaxed flex flex-col gap-1.5 list-disc pl-4" style={{ color: 'var(--muted)' }}>
                  <li><strong style={{ color: 'var(--text)' }}>Hesap Bilgileri:</strong> E-posta adresi ve isteğe bağlı görünen ad (kimlik doğrulama ve bulut eşitleme için).</li>
                  <li><strong style={{ color: 'var(--text)' }}>Finansal Kayıtlar:</strong> Kullanıcının kendi girdiği hesap bakiyeleri, gelir-gider işlemleri, altın/döviz lotları, borç/alacaklar, hedefler, notlar ve katıldığı ortak borç odaları.</li>
                  <li><strong style={{ color: 'var(--text)' }}>Belge Ekleri:</strong> İsteğe bağlı yüklenen fiş, fatura veya bordro görselleri/PDF&apos;leri.</li>
                  <li><strong style={{ color: 'var(--text)' }}>Bildirim Belirteci:</strong> Yalnızca kullanıcı izin verirse anlık bildirim ve fiyat alarmı iletimi için Expo Push belirteci.</li>
                </ul>
              </div>

              <div className="aurum-card p-5 flex flex-col gap-2.5">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <Smartphone size={16} style={{ color: 'var(--gold)' }} />
                  <span>2. Cihaz İzinleri (iOS &amp; Android)</span>
                </div>
                <ul className="text-xs leading-relaxed flex flex-col gap-1.5 list-disc pl-4" style={{ color: 'var(--muted)' }}>
                  <li><strong style={{ color: 'var(--text)' }}>Kamera &amp; Fotoğraf Arşivi:</strong> Yalnızca belge/fiş/bordro yüklerken ve Web QR giriş kodunu tararken kullanılır.</li>
                  <li><strong style={{ color: 'var(--text)' }}>Face ID / Touch ID:</strong> Yalnızca cihaz içi yerel doğrulama (LocalAuthentication) amacıyla kullanılır; biyometrik veriniz hiçbir sunucuya aktarılmaz.</li>
                  <li><strong style={{ color: 'var(--text)' }}>Bildirimler:</strong> Hedef geri sayımları, borç/fatura vadeleri, fiyat alarmları ve ortak oda hareketleri için kullanılır; dilediğiniz zaman kapatılabilir.</li>
                </ul>
              </div>

              <div className="aurum-card p-5 flex flex-col gap-2.5">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <Lock size={16} style={{ color: 'var(--gold)' }} />
                  <span>3. Veri Güvenliği ve Kullanıcı İzolasyonu</span>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                  Tüm bulut verileri Supabase altyapısında <strong style={{ color: 'var(--text)' }}>Row Level Security (RLS)</strong> kurallarıyla korunur; her kullanıcı yalnızca kendi hesabına ait kayıtları görür. Yüklenen belgeler özel (private) depolama alanında saklanır ve tüm iletişim TLS şifrelemesi üzerinden gerçekleşir. Kasa kilidi PIN kodları tek yönlü SHA-256 özeti olarak tutulur.
                </p>
              </div>

              <div className="aurum-card p-5 flex flex-col gap-2.5">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <Bell size={16} style={{ color: 'var(--gold)' }} />
                  <span>4. Üçüncü Taraflar ve Reklam Politikası</span>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                  Aurum kullanıcı verilerini <strong style={{ color: 'var(--text)' }}>asla satmaz</strong>, üçüncü parti reklam ağlarıyla paylaşmaz ve reklam takip kimliği (<strong style={{ color: 'var(--text)' }}>IDFA / ATT</strong>) kullanmaz. Canlı altın/döviz fiyatları anonim genel piyasa kaynaklarından çekilir; altyapı sağlayıcıları Supabase (veritabanı/kimlik doğrulama) ve Expo Push (bildirim iletimi) ile sınırlıdır.
                </p>
              </div>
            </div>

            <div className="aurum-card p-5 flex flex-col gap-2.5">
              <div className="flex items-center gap-2 font-bold text-sm" style={{ color: 'var(--neg)' }}>
                <Trash2 size={16} />
                <span>5. Hesap ve Verileri Kalıcı Silme Hakkı</span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                Hesabınızı ve tüm bulut verilerinizi istediğiniz an mobil uygulama içinden <strong style={{ color: 'var(--text)' }}>Ayarlar → Aurum Bulut → Bulut Hesabımı Sil</strong> adımını kullanarak kalıcı olarak silebilirsiniz. Uygulamaya erişiminiz yoksa <a href="mailto:melih-kochan@hotmail.com" className="underline font-semibold" style={{ color: 'var(--gold)' }}>melih-kochan@hotmail.com</a> adresine kayıtlı e-postanızla yazarak tüm kayıtlarınızın silinmesini talep edebilirsiniz.
              </p>
            </div>

            <div className="aurum-card p-5 flex flex-col gap-2.5" style={{ borderColor: 'var(--gold-border)' }}>
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--gold)' }}>
                English Privacy Summary (App Store Review)
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                <strong style={{ color: 'var(--text)' }}>Aurum</strong> is a personal finance application developed by <strong style={{ color: 'var(--text)' }}>Melih Koçan</strong> (<a href="mailto:melih-kochan@hotmail.com" className="underline" style={{ color: 'var(--gold)' }}>melih-kochan@hotmail.com</a>). We collect only your email address (and optional display name) for authentication, user-entered personal finance records, optional user-uploaded document attachments, and an optional Expo Push token when notifications are enabled. Camera/Photo permissions are strictly used for receipt/document uploads and Web QR pairing. Face ID / Touch ID runs locally on-device only and biometric data never leaves your device. Aurum does not sell user data, show third-party ads, or use IDFA/advertising tracking. All cloud records are protected via TLS and Supabase Row Level Security (RLS) with private document storage. You can permanently delete your account and all associated cloud data anytime in the app under <strong style={{ color: 'var(--text)' }}>Ayarlar → Aurum Bulut → Bulut Hesabımı Sil</strong> (Settings → Aurum Cloud → Delete Cloud Account), or by emailing <a href="mailto:melih-kochan@hotmail.com" className="underline" style={{ color: 'var(--gold)' }}>melih-kochan@hotmail.com</a>.
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="aurum-card p-6 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="px-2.5 py-1 rounded-full text-[11px] font-bold"
                  style={{ backgroundColor: 'var(--gold-soft)', color: 'var(--gold)', border: '1px solid var(--gold-border)' }}
                >
                  Aurum Destek Merkezi
                </span>
                <span className="text-xs" style={{ color: 'var(--muted)' }}>
                  iOS · Android · Web
                </span>
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight">Destek &amp; İletişim</h1>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                Hesap erişimi, ortak borç odaları, bulut eşitleme veya veri silme talepleri için geliştirici ekiple doğrudan iletişime geçebilirsiniz.
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-3">
                <a
                  href="mailto:melih-kochan@hotmail.com?subject=Aurum%20Destek%20Talebi"
                  className="aurum-btn-gold px-4 py-2 text-xs inline-flex items-center gap-2 no-underline"
                >
                  <Mail size={14} />
                  <span>melih-kochan@hotmail.com</span>
                </a>
                <span className="text-xs" style={{ color: 'var(--muted)' }}>
                  Geliştirici: Melih Koçan
                </span>
              </div>
            </div>

            <div className="aurum-card p-5 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <Smartphone size={16} style={{ color: 'var(--gold)' }} />
                  <span>iOS Uygulaması &amp; Web Kurulumu</span>
                </div>
                {!APP_STORE_URL && !TESTFLIGHT_URL ? (
                  <span
                    className="px-2.5 py-1 rounded-full text-[11px] font-bold"
                    style={{ backgroundColor: 'var(--pos-soft)', color: 'var(--pos)' }}
                  >
                    iOS App Store &amp; TestFlight Yayını Yakında
                  </span>
                ) : null}
              </div>

              {(APP_STORE_URL || TESTFLIGHT_URL) ? (
                <div className="flex flex-wrap gap-2.5 pt-1">
                  {APP_STORE_URL ? (
                    <a
                      href={APP_STORE_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="aurum-btn-gold px-4 py-2 text-xs inline-flex items-center gap-1.5 no-underline"
                    >
                      <span>App Store&apos;dan İndir</span>
                      <ExternalLink size={13} />
                    </a>
                  ) : null}
                  {TESTFLIGHT_URL ? (
                    <a
                      href={TESTFLIGHT_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="aurum-btn-secondary px-4 py-2 text-xs inline-flex items-center gap-1.5 no-underline"
                    >
                      <span>TestFlight Beta&apos;ya Katıl</span>
                      <ExternalLink size={13} />
                    </a>
                  ) : null}
                </div>
              ) : (
                <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                  App Store inceleme süreci tamamlanana kadar iPhone veya iPad üzerinden <strong style={{ color: 'var(--text)' }}>Safari</strong> ile bu siteyi açıp <strong style={{ color: 'var(--text)' }}>Paylaş → Ana Ekrana Ekle</strong> adımını izleyerek tam ekran uygulama deneyimiyle hemen kullanabilirsiniz.
                </p>
              )}
            </div>

            <div className="aurum-card p-5 flex flex-col gap-4">
              <div className="flex items-center gap-2 font-bold text-sm">
                <HelpCircle size={16} style={{ color: 'var(--gold)' }} />
                <span>Sık Sorulan Sorular</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-xl" style={{ backgroundColor: 'var(--surface2)' }}>
                  <div className="font-bold mb-1 flex items-center gap-1.5">
                    <ShieldCheck size={13} style={{ color: 'var(--gold)' }} />
                    <span>Verilerim diğer kullanıcılar tarafından görülür mü?</span>
                  </div>
                  <p style={{ color: 'var(--muted)' }} className="leading-relaxed">
                    Hayır. Her kullanıcı yalnızca kendi e-posta hesabına ait işlemleri, hesapları ve belgeleri görür. Yalnızca davet koduyla katıldığınız Ortak Borç Odası kayıtları oda üyeleriyle paylaşılır.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl" style={{ backgroundColor: 'var(--surface2)' }}>
                  <div className="font-bold mb-1 flex items-center gap-1.5">
                    <Users size={13} style={{ color: 'var(--gold)' }} />
                    <span>Ortak Borç Odası&apos;na nasıl katılırım?</span>
                  </div>
                  <p style={{ color: 'var(--muted)' }} className="leading-relaxed">
                    Size paylaşılan <code className="font-semibold">?ortak=KOD</code> bağlantısını açın veya uygulama içi Ortak Borçlar ekranından 6 haneli davet kodunu girin. Grup lideri onayladığında odadaki hareketleri anlık görürsünüz.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl" style={{ backgroundColor: 'var(--surface2)' }}>
                  <div className="font-bold mb-1 flex items-center gap-1.5">
                    <CheckCircle2 size={13} style={{ color: 'var(--gold)' }} />
                    <span>Telefondan Web&apos;e QR ile nasıl girerim?</span>
                  </div>
                  <p style={{ color: 'var(--muted)' }} className="leading-relaxed">
                    Web giriş ekranında <strong>QR ile</strong> sekmesini açın; iPhone uygulamasında <strong>Ayarlar → Web&apos;e QR ile Bağlan</strong> menüsünden kamerayla okutun veya 8 haneli kodu yazın.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl" style={{ backgroundColor: 'var(--surface2)' }}>
                  <div className="font-bold mb-1 flex items-center gap-1.5">
                    <Trash2 size={13} style={{ color: 'var(--neg)' }} />
                    <span>Hesabımı nasıl kalıcı olarak silerim?</span>
                  </div>
                  <p style={{ color: 'var(--muted)' }} className="leading-relaxed">
                    Mobil uygulamada <strong>Ayarlar → Aurum Bulut → Bulut Hesabımı Sil</strong> butonunu kullanabilir veya destek e-postamıza talep iletebilirsiniz.
                  </p>
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t py-5 px-5 text-center text-[11px]" style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}>
        © 2026 Aurum · Melih Koçan ·{' '}
        <a href="/gizlilik" onClick={(e) => handleLink(e, '/gizlilik')} className="underline" style={{ color: 'var(--gold)' }}>
          Gizlilik Politikası
        </a>{' '}
        ·{' '}
        <a href="/destek" onClick={(e) => handleLink(e, '/destek')} className="underline" style={{ color: 'var(--gold)' }}>
          Destek
        </a>
      </footer>
    </div>
  );
}
