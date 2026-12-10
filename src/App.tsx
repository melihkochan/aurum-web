import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  ArrowLeftRight,
  Bell,
  CheckCheck,
  Coins,
  Eye,
  EyeOff,
  FileText,
  HandCoins,
  Landmark,
  Laptop,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  StickyNote,
  Target,
  Users,
} from 'lucide-react';
import { AccountsSection, AssetsSection } from './components/AccountsAndAssetsSections';
import { AnimatedSidebar } from './components/beui/AnimatedSidebar';
import { BlindsThemeToggle } from './components/beui/BlindsThemeToggle';
import { AlertBanner, AurumLoader, GlitchNotFound } from './components/beui/Primitives';
import { DebtsSection, GoalsSection } from './components/DebtsAndGoalsSections';
import { DocumentsSection, NotesAndWatchlistSection } from './components/DocsAndNotesSections';
import { LoginView } from './components/LoginView';
import { Modal } from './components/Modal';
import { OverviewSection } from './components/OverviewSection';
import { PublicLegalPages, type PublicPage } from './components/PublicLegalPages';
import { ActiveDevicesSection, SharedRoomsSection } from './components/SharedRoomsAndDevicesSections';
import { TransactionsSection } from './components/TransactionsSection';
import {
  deleteAccountRemote,
  deleteDebtPaymentRemote,
  deleteDebtRemote,
  deleteDocumentRemote,
  deleteGoalRemote,
  deleteLotRemote,
  deleteNoteRemote,
  deleteTransactionRemote,
  deleteWatchItemRemote,
  fetchAllData,
  saveAccountRemote,
  saveDebtPaymentRemote,
  saveDebtRemote,
  saveGoalRemote,
  saveLotRemote,
  saveNoteRemote,
  saveTransactionRemote,
  saveVaultPinHashRemote,
  saveWatchItemRemote,
  uid,
  uploadDocumentFromWeb,
} from './lib/dataService';
import { buildDemoSnapshot } from './lib/demoData';
import {
  addSharedRoomEntry,
  createPriceAlert,
  createSharedRoom,
  deletePriceAlert,
  deleteSharedRoom,
  fetchActiveDevices,
  fetchNotificationEvents,
  fetchPriceAlerts,
  fetchSharedRooms,
  getWebDeviceKey,
  heartbeatWebDevice,
  joinSharedRoom,
  markAllNotificationsRead,
  revokeActiveDevice,
  revokeActiveDeviceByKey,
  rotateWebDeviceKey,
  updateSharedRoomMember,
} from './lib/devicesAndRooms';
import { accountBalances, computeHoldings, netWorth, todayISO, valueHoldings } from './lib/engine';
import { fetchLiveMarketSnapshot, SAMPLE_PRICES, type MarketSnapshot } from './lib/market';
import { supabase } from './lib/supabase';
import type {
  Account,
  ActiveDevice,
  AssetKey,
  AssetLot,
  AurumSnapshot,
  DebtPayment,
  DebtRecord,
  Goal,
  Note,
  NotificationEvent,
  PriceAlert,
  SharedRoom,
  ThemePref,
  Transaction,
  VaultDocument,
  WatchlistItem,
} from './lib/types';

type NavKey =
  | 'overview'
  | 'transactions'
  | 'accounts'
  | 'assets'
  | 'debts'
  | 'goals'
  | 'shared'
  | 'docs'
  | 'notes'
  | 'devices';

const NAV_ITEMS: Array<{ key: NavKey; label: string; icon: React.ReactNode }> = [
  { key: 'overview', label: 'Genel Bakış', icon: <LayoutDashboard size={17} /> },
  { key: 'transactions', label: 'İşlemler', icon: <ArrowLeftRight size={17} /> },
  { key: 'accounts', label: 'Hesaplar', icon: <Landmark size={17} /> },
  { key: 'assets', label: 'Altın & Döviz', icon: <Coins size={17} /> },
  { key: 'debts', label: 'Borçlar', icon: <HandCoins size={17} /> },
  { key: 'goals', label: 'Hedefler', icon: <Target size={17} /> },
  { key: 'shared', label: 'Ortak Borçlar', icon: <Users size={17} /> },
  { key: 'docs', label: 'Belgeler', icon: <FileText size={17} /> },
  { key: 'notes', label: 'Notlar & Liste', icon: <StickyNote size={17} /> },
  { key: 'devices', label: 'Cihazlar', icon: <Laptop size={17} /> },
];

function buildDemoDevices(currentKey: string): ActiveDevice[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'dev_web',
      deviceKey: currentKey,
      deviceLabel: 'Web Tarayıcı (Bu Cihaz)',
      platform: 'web',
      lastSeenAt: now,
    },
    {
      id: 'dev_ios',
      deviceKey: 'ios-melih-iphone-16',
      deviceLabel: 'Melih iPhone (Aurum iOS)',
      platform: 'ios',
      lastSeenAt: new Date(Date.now() - 1000 * 60 * 7).toISOString(),
    },
  ];
}

function buildDemoRooms(): SharedRoom[] {
  const today = todayISO();
  return [
    {
      id: 'room_demo_1',
      ownerId: 'demo',
      title: 'Ev Taksit & Ortak Gider',
      description: 'Mutfak & eşya taksitlerinin ortak paylaşım odası',
      inviteCode: 'AURUM1',
      unit: 'TRY',
      targetAmount: 24_000,
      hasPasscode: true,
      requireApproval: true,
      accentColor: '#D6BD8A',
      createdAt: new Date().toISOString(),
      members: [
        {
          id: 'mem_1',
          roomId: 'room_demo_1',
          userId: 'demo',
          displayName: 'Melih',
          role: 'leader',
          status: 'approved',
          canAddEntries: true,
          joinedAt: new Date().toISOString(),
        },
        {
          id: 'mem_2',
          roomId: 'room_demo_1',
          userId: 'friend_1',
          displayName: 'Abim',
          role: 'member',
          status: 'approved',
          canAddEntries: true,
          joinedAt: new Date().toISOString(),
        },
        {
          id: 'mem_3',
          roomId: 'room_demo_1',
          userId: 'friend_2',
          displayName: 'Kerem',
          role: 'member',
          status: 'pending',
          canAddEntries: false,
          joinedAt: new Date().toISOString(),
        },
      ],
      entries: [
        {
          id: 'ent_1',
          roomId: 'room_demo_1',
          authorId: 'demo',
          authorName: 'Melih',
          title: '1. Taksit Ödemesi',
          amount: 4_500,
          occurredOn: today,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'ent_2',
          roomId: 'room_demo_1',
          authorId: 'friend_1',
          authorName: 'Abim',
          title: '2. Taksit Payı',
          amount: 4_500,
          occurredOn: today,
          createdAt: new Date().toISOString(),
        },
      ],
    },
  ];
}

function resolvePublicRoute(pathname: string): PublicPage | 'not-found' | null {
  const p = pathname.replace(/\/+$/, '').toLowerCase() || '/';
  if (p === '/' || p === '/index.html') return null;
  if (p === '/gizlilik' || p === '/privacy') return 'privacy';
  if (p === '/destek' || p === '/support') return 'support';
  return 'not-found';
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [recoveryErr, setRecoveryErr] = useState('');
  const [recoverySaving, setRecoverySaving] = useState(false);
  const [theme, setTheme] = useState<ThemePref>('dark');
  const [hidden, setHidden] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [initialInviteCode, setInitialInviteCode] = useState<string>(() => {
    try {
      return new URLSearchParams(window.location.search).get('ortak')?.trim().toUpperCase() || '';
    } catch {
      return '';
    }
  });
  const [routeState, setRouteState] = useState<PublicPage | 'not-found' | null>(() => {
    try {
      return resolvePublicRoute(window.location.pathname);
    } catch {
      return null;
    }
  });
  const [nav, setNav] = useState<NavKey>(() => (initialInviteCode ? 'shared' : 'overview'));
  const [data, setData] = useState<AurumSnapshot | null>(null);
  const [devices, setDevices] = useState<ActiveDevice[]>([]);
  const [roomsSupported, setRoomsSupported] = useState(true);
  const [rooms, setRooms] = useState<SharedRoom[]>([]);
  const [alertsSupported, setAlertsSupported] = useState(true);
  const [priceAlerts, setPriceAlerts] = useState<PriceAlert[]>([]);
  const [notificationEvents, setNotificationEvents] = useState<NotificationEvent[]>([]);
  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [toast, setToast] = useState<{ tone: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [currentDeviceKey, setCurrentDeviceKey] = useState(() => getWebDeviceKey());
  const [authNotice, setAuthNotice] = useState('');
  const sessionStateRef = useRef<'init' | 'signed-out' | 'signed-in'>('init');
  const revokingRef = useRef(false);
  const silentTimerRef = useRef<number | null>(null);
  const [market, setMarket] = useState<MarketSnapshot>({
    prices: SAMPLE_PRICES,
    buying: {},
    changes: {},
    source: 'sample',
    updatedAt: new Date().toISOString(),
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    const onPop = () => setRouteState(resolvePublicRoute(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigatePublic = useCallback((path: '/' | '/gizlilik' | '/destek') => {
    window.history.pushState(null, '', path);
    setRouteState(resolvePublicRoute(path));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    fetchLiveMarketSnapshot().then(setMarket);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }
    const urlHasAuthCallback =
      typeof window !== 'undefined' &&
      (window.location.hash.includes('access_token=') || window.location.search.includes('code='));

    supabase.auth.getSession().then(({ data: s }) => {
      if (sessionStateRef.current === 'init') {
        if (urlHasAuthCallback && s.session) {
          setCurrentDeviceKey(rotateWebDeviceKey());
        }
        sessionStateRef.current = s.session ? 'signed-in' : 'signed-out';
        setSession(s.session);
        setAuthReady(true);
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange((ev, nextSession) => {
      if (ev === 'INITIAL_SESSION') {
        if (urlHasAuthCallback && nextSession) {
          setCurrentDeviceKey(rotateWebDeviceKey());
        }
        sessionStateRef.current = nextSession ? 'signed-in' : 'signed-out';
        setSession(nextSession);
        setAuthReady(true);
        return;
      }
      if (ev === 'SIGNED_OUT') {
        sessionStateRef.current = 'signed-out';
        revokingRef.current = false;
        setSession(null);
        return;
      }
      if (ev === 'SIGNED_IN' && nextSession) {
        if (sessionStateRef.current === 'signed-out') {
          setCurrentDeviceKey(rotateWebDeviceKey());
        }
        sessionStateRef.current = 'signed-in';
        revokingRef.current = false;
        setAuthNotice('');
        setDemoMode(false);
        setSession(nextSession);
        return;
      }
      sessionStateRef.current = nextSession ? 'signed-in' : 'signed-out';
      setSession(nextSession);
      if (nextSession) setDemoMode(false);
      if (ev === 'PASSWORD_RECOVERY') {
        setRecoveryOpen(true);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const showToast = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  }, []);

  const loadRemote = useCallback(
    async (userId: string, fallbackName?: string, opts?: { silent?: boolean }) => {
      if (revokingRef.current) return;
      const silent = Boolean(opts?.silent);
      if (!silent) setLoadingData(true);
      setSyncError('');
      try {
        const hb = await heartbeatWebDevice(userId);
        if (hb.revoked) {
          revokingRef.current = true;
          setCurrentDeviceKey(rotateWebDeviceKey());
          setAuthNotice('Bu cihazın oturumu uzaktan kapatıldı. İstediğin zaman tekrar giriş yapabilirsin.');
          setData(null);
          if (supabase) await supabase.auth.signOut({ scope: 'local' });
          return;
        }
        const [snap, devList, roomRes, alertRes, eventList] = await Promise.all([
          fetchAllData(userId, fallbackName),
          fetchActiveDevices(userId),
          fetchSharedRooms(),
          fetchPriceAlerts(userId),
          fetchNotificationEvents(userId),
        ]);
        setData(snap);
        setDevices(devList);
        setRoomsSupported(roomRes.supported);
        setRooms(roomRes.rooms);
        setAlertsSupported(alertRes.supported);
        setPriceAlerts(alertRes.alerts);
        setNotificationEvents(eventList);
        if (!silent) {
          setTheme(snap.theme);
          setHidden(snap.hideBalances);
        }
      } catch (ex) {
        if (!silent) {
          setSyncError(ex instanceof Error ? ex.message : 'Veriler alınamadı.');
        }
      } finally {
        if (!silent) setLoadingData(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (session?.user?.id) {
      const metaName =
        (session.user.user_metadata?.display_name as string | undefined) ||
        session.user.email?.split('@')[0];
      loadRemote(session.user.id, metaName);
    } else if (!demoMode) {
      setData(null);
      setDevices([]);
      setRooms([]);
    }
  }, [session?.user?.id, demoMode, loadRemote]);

  // Real-time Postgres sync + focus/visibility + quiet periodic refresh
  useEffect(() => {
    const uidActive = session?.user?.id;
    if (!uidActive || !supabase) return;
    const metaName =
      (session.user.user_metadata?.display_name as string | undefined) ||
      session.user.email?.split('@')[0];

    const scheduleSilent = () => {
      if (silentTimerRef.current) window.clearTimeout(silentTimerRef.current);
      silentTimerRef.current = window.setTimeout(() => {
        loadRemote(uidActive, metaName, { silent: true });
      }, 450);
    };

    const ch = supabase
      .channel(`aurum-live-${uidActive}`)
      .on('postgres_changes', { event: '*', schema: 'public' }, scheduleSilent)
      .subscribe();

    const onFocus = () => loadRemote(uidActive, metaName, { silent: true });
    const onVisible = () => {
      if (document.visibilityState === 'visible') loadRemote(uidActive, metaName, { silent: true });
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadRemote(uidActive, metaName, { silent: true });
      }
    }, 12000);

    return () => {
      if (silentTimerRef.current) window.clearTimeout(silentTimerRef.current);
      supabase?.removeChannel(ch);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(interval);
    };
  }, [session?.user?.id, session?.user?.email, session?.user?.user_metadata, loadRemote]);

  const enterDemo = () => {
    setDemoMode(true);
    setData(buildDemoSnapshot());
    setDevices(buildDemoDevices(currentDeviceKey));
    setRoomsSupported(true);
    setRooms(buildDemoRooms());
    setSyncError('');
  };

  const signOut = async () => {
    const uidActive = session?.user?.id;
    const keyActive = getWebDeviceKey();
    setDemoMode(false);
    setData(null);
    setDevices([]);
    setRooms([]);
    setAuthNotice('');
    if (uidActive) {
      await revokeActiveDeviceByKey(uidActive, keyActive).catch(() => {});
    }
    setCurrentDeviceKey(rotateWebDeviceKey());
    if (supabase) await supabase.auth.signOut({ scope: 'local' });
  };

  const refreshAll = async () => {
    fetchLiveMarketSnapshot().then(setMarket);
    if (session?.user?.id) {
      await loadRemote(session.user.id);
      showToast('Veriler güncellendi.');
    }
  };

  const userId = session?.user?.id ?? null;

  // --- CRUD handlers (Live Supabase + optimistic state, or in-memory Demo) ---
  const handleSaveTx = async (tx: Transaction) => {
    if (!data) return;
    if (userId) await saveTransactionRemote(userId, tx, data.accounts);
    setData((prev) => {
      if (!prev) return prev;
      const exists = prev.transactions.some((x) => x.id === tx.id);
      return {
        ...prev,
        transactions: exists ? prev.transactions.map((x) => (x.id === tx.id ? tx : x)) : [tx, ...prev.transactions],
      };
    });
  };

  const handleDeleteTx = async (txId: string) => {
    if (!data) return;
    if (userId) await deleteTransactionRemote(userId, txId);
    setData((prev) => (prev ? { ...prev, transactions: prev.transactions.filter((x) => x.id !== txId) } : prev));
  };

  const handleSaveAccount = async (acc: Account) => {
    if (!data) return;
    if (userId) await saveAccountRemote(userId, acc);
    setData((prev) => {
      if (!prev) return prev;
      const exists = prev.accounts.some((x) => x.id === acc.id);
      return {
        ...prev,
        accounts: exists ? prev.accounts.map((x) => (x.id === acc.id ? acc : x)) : [...prev.accounts, acc],
      };
    });
    if (userId && !acc.dbId) await loadRemote(userId);
  };

  const handleDeleteAccount = async (id: string) => {
    if (!data) return;
    if (userId) await deleteAccountRemote(userId, id);
    setData((prev) => (prev ? { ...prev, accounts: prev.accounts.filter((x) => x.id !== id) } : prev));
  };

  const handleSaveLot = async (lot: AssetLot) => {
    if (!data) return;
    if (userId) await saveLotRemote(userId, lot, data.accounts);
    setData((prev) => {
      if (!prev) return prev;
      const exists = prev.lots.some((x) => x.id === lot.id);
      return {
        ...prev,
        lots: exists ? prev.lots.map((x) => (x.id === lot.id ? lot : x)) : [lot, ...prev.lots],
      };
    });
  };

  const handleDeleteLot = async (id: string) => {
    if (!data) return;
    if (userId) await deleteLotRemote(userId, id);
    setData((prev) => (prev ? { ...prev, lots: prev.lots.filter((x) => x.id !== id) } : prev));
  };

  const handleSaveDebt = async (debt: DebtRecord) => {
    if (!data) return;
    let nextDbId = debt.dbId;
    if (userId) nextDbId = await saveDebtRemote(userId, debt);
    const saved = { ...debt, dbId: nextDbId };
    setData((prev) => {
      if (!prev) return prev;
      const exists = prev.debts.some((x) => x.id === saved.id);
      return {
        ...prev,
        debts: exists ? prev.debts.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...prev.debts],
      };
    });
  };

  const handleDeleteDebt = async (debtId: string) => {
    if (!data) return;
    const debt = data.debts.find((d) => d.id === debtId);
    const linkedLotIds = new Set((debt?.payments ?? []).map((p) => p.linkedLotId).filter(Boolean) as string[]);
    if (userId) {
      for (const lid of linkedLotIds) await deleteLotRemote(userId, lid);
      await deleteDebtRemote(userId, debtId);
    }
    setData((prev) =>
      prev
        ? {
            ...prev,
            debts: prev.debts.filter((d) => d.id !== debtId),
            lots: prev.lots.filter((l) => !linkedLotIds.has(l.id)),
          }
        : prev,
    );
  };

  const handleAddDebtPayment = async (debtId: string, payment: DebtPayment) => {
    if (!data) return;
    const targetDebt = data.debts.find((d) => d.id === debtId);
    if (!targetDebt) return;

    let linkedLot: AssetLot | null = null;
    if (payment.paymentSource === 'portfolio' && targetDebt.unit !== 'TRY') {
      linkedLot = {
        id: uid('lot'),
        assetKey: targetDebt.unit,
        side: targetDebt.direction === 'owe' ? 'sell' : 'buy',
        quantity: payment.quantity,
        unitPriceMinor: payment.unitPriceMinor,
        occurredOn: payment.occurredOn,
        note:
          payment.note ||
          (targetDebt.direction === 'owe' ? `${targetDebt.personName} borç ödemesi` : `${targetDebt.personName} tahsilatı`),
        createdAt: new Date().toISOString(),
      };
    }

    const fullPayment: DebtPayment = {
      ...payment,
      linkedLotId: linkedLot?.id,
    };

    if (userId) {
      if (linkedLot) await saveLotRemote(userId, linkedLot, data.accounts);
      await saveDebtPaymentRemote(userId, targetDebt, fullPayment, data.accounts);
    }

    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        debts: prev.debts.map((d) => (d.id === debtId ? { ...d, payments: [fullPayment, ...d.payments] } : d)),
        lots: linkedLot ? [linkedLot, ...prev.lots] : prev.lots,
      };
    });
  };

  const handleDeleteDebtPayment = async (debtId: string, paymentId: string) => {
    if (!data) return;
    const targetDebt = data.debts.find((d) => d.id === debtId);
    const p = targetDebt?.payments.find((x) => x.id === paymentId);
    if (userId) {
      await deleteDebtPaymentRemote(userId, paymentId);
      if (p?.linkedLotId) await deleteLotRemote(userId, p.linkedLotId);
    }
    setData((prev) =>
      prev
        ? {
            ...prev,
            debts: prev.debts.map((d) =>
              d.id === debtId ? { ...d, payments: d.payments.filter((x) => x.id !== paymentId) } : d,
            ),
            lots: p?.linkedLotId ? prev.lots.filter((l) => l.id !== p.linkedLotId) : prev.lots,
          }
        : prev,
    );
  };

  const handleSaveGoal = async (goal: Goal) => {
    if (!data) return;
    if (userId) await saveGoalRemote(userId, goal);
    setData((prev) => {
      if (!prev) return prev;
      const exists = prev.goals.some((x) => x.id === goal.id);
      return { ...prev, goals: exists ? prev.goals.map((x) => (x.id === goal.id ? goal : x)) : [goal, ...prev.goals] };
    });
  };

  const handleDeleteGoal = async (id: string) => {
    if (!data) return;
    if (userId) await deleteGoalRemote(userId, id);
    setData((prev) => (prev ? { ...prev, goals: prev.goals.filter((g) => g.id !== id) } : prev));
  };

  const handleSaveNote = async (n: Note) => {
    if (!data) return;
    const next = { ...n, updatedAt: new Date().toISOString() };
    if (userId) await saveNoteRemote(userId, next);
    setData((prev) => {
      if (!prev) return prev;
      const exists = prev.notes.some((x) => x.id === next.id);
      return { ...prev, notes: exists ? prev.notes.map((x) => (x.id === next.id ? next : x)) : [next, ...prev.notes] };
    });
  };

  const handleDeleteNote = async (id: string) => {
    if (!data) return;
    if (userId) await deleteNoteRemote(userId, id);
    setData((prev) => (prev ? { ...prev, notes: prev.notes.filter((x) => x.id !== id) } : prev));
  };

  const handleSaveWatchItem = async (item: WatchlistItem) => {
    if (!data) return;
    const next = { ...item, updatedAt: new Date().toISOString() };
    if (userId) await saveWatchItemRemote(userId, next);
    setData((prev) => {
      if (!prev) return prev;
      const exists = prev.watchlist.some((x) => x.id === next.id);
      return {
        ...prev,
        watchlist: exists ? prev.watchlist.map((x) => (x.id === next.id ? next : x)) : [next, ...prev.watchlist],
      };
    });
  };

  const handleDeleteWatchItem = async (id: string) => {
    if (!data) return;
    if (userId) await deleteWatchItemRemote(userId, id);
    setData((prev) => (prev ? { ...prev, watchlist: prev.watchlist.filter((x) => x.id !== id) } : prev));
  };

  const handleUploadFile = async (file: File, opts: { category: string; transactionClientId?: string }) => {
    if (!data) return;
    if (userId) {
      const created = await uploadDocumentFromWeb({
        userId,
        file,
        category: opts.category,
        transactionClientId: opts.transactionClientId,
        transactions: data.transactions,
      });
      setData((prev) => (prev ? { ...prev, documents: [created, ...prev.documents] } : prev));
      showToast('Belge buluta yüklendi.');
    } else {
      const now = new Date().toISOString();
      const localDoc: VaultDocument = {
        id: uid('doc'),
        title: file.name,
        category: opts.category,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        transactionId: opts.transactionClientId,
        syncStatus: 'local',
        uploadedAt: now,
        updatedAt: now,
      };
      setData((prev) => (prev ? { ...prev, documents: [localDoc, ...prev.documents] } : prev));
      showToast('Önizleme: belge eklendi.');
    }
  };

  const handleDeleteDoc = async (doc: VaultDocument) => {
    if (!data) return;
    if (userId) await deleteDocumentRemote(userId, doc);
    setData((prev) => (prev ? { ...prev, documents: prev.documents.filter((d) => d.id !== doc.id) } : prev));
    showToast('Belge silindi.', 'info');
  };

  const handleSaveVaultPin = async (pinHash: string | null) => {
    if (!data) return;
    if (userId) await saveVaultPinHashRemote(userId, pinHash);
    setData((prev) => (prev ? { ...prev, vaultPinHash: pinHash ?? undefined } : prev));
    showToast(pinHash ? 'Belge kasası şifresi kaydedildi.' : 'Kasa şifresi kaldırıldı.');
  };

  const handleReorderNotes = (nextNotes: Note[]) => {
    setData((prev) => (prev ? { ...prev, notes: nextNotes } : prev));
  };

  const handleRevokeDevice = async (id: string) => {
    if (userId) await revokeActiveDevice(userId, id);
    setDevices((prev) => prev.filter((d) => d.id !== id));
    showToast('Cihaz oturumu kapatıldı.', 'info');
  };

  const handleCreateRoom = async (input: {
    title: string;
    description?: string;
    unit: string;
    targetAmount: number;
    passcode?: string;
    requireApproval: boolean;
    accentColor: string;
  }) => {
    const ownerName = data?.profileName || session?.user?.email?.split('@')[0] || 'Melih';
    if (userId) {
      await createSharedRoom({ ownerId: userId, ownerName, ...input });
      const res = await fetchSharedRooms();
      setRooms(res.rooms);
    } else {
      const code = Math.random().toString(36).slice(2, 8).toUpperCase();
      const newRoom: SharedRoom = {
        id: uid('room'),
        ownerId: 'demo',
        title: input.title,
        description: input.description,
        inviteCode: code,
        unit: input.unit,
        targetAmount: input.targetAmount,
        hasPasscode: Boolean(input.passcode),
        requireApproval: input.requireApproval,
        accentColor: input.accentColor,
        createdAt: new Date().toISOString(),
        members: [
          {
            id: uid('mem'),
            roomId: 'demo',
            userId: 'demo',
            displayName: ownerName,
            role: 'leader',
            status: 'approved',
            canAddEntries: true,
            joinedAt: new Date().toISOString(),
          },
        ],
        entries: [],
      };
      setRooms((prev) => [newRoom, ...prev]);
    }
    showToast('Ortak oda oluşturuldu.');
  };

  const handleJoinRoom = async (input: { inviteCode: string; passcode?: string; displayName: string }) => {
    if (userId) {
      const res = await joinSharedRoom(input);
      if (res.ok) {
        const refreshed = await fetchSharedRooms();
        setRooms(refreshed.rooms);
        showToast(res.status === 'pending' ? 'Katılım isteğin lider onayına gönderildi.' : 'Ortak odaya katıldın.');
      }
      return res;
    }
    showToast('Demo modunda oda katılımı simüle edildi.', 'info');
    return { ok: true, status: 'approved' };
  };

  const handleUpdateRoomMember = async (
    memberId: string,
    patch: { status?: 'approved' | 'rejected'; canAddEntries?: boolean }
  ) => {
    if (userId) {
      await updateSharedRoomMember(memberId, patch);
      const res = await fetchSharedRooms();
      setRooms(res.rooms);
    } else {
      setRooms((prev) =>
        prev.map((r) => ({
          ...r,
          members:
            patch.status === 'rejected'
              ? r.members.filter((m) => m.id !== memberId)
              : r.members.map((m) => (m.id === memberId ? { ...m, ...patch } : m)),
        }))
      );
    }
  };

  const handleAddRoomEntry = async (input: {
    roomId: string;
    title: string;
    amount: number;
    occurredOn: string;
    note?: string;
  }) => {
    const authorName = data?.profileName || session?.user?.email?.split('@')[0] || 'Melih';
    if (userId) {
      await addSharedRoomEntry({ authorId: userId, authorName, ...input });
      const res = await fetchSharedRooms();
      setRooms(res.rooms);
    } else {
      setRooms((prev) =>
        prev.map((r) =>
          r.id === input.roomId
            ? {
                ...r,
                entries: [
                  {
                    id: uid('ent'),
                    roomId: input.roomId,
                    authorId: 'demo',
                    authorName,
                    title: input.title,
                    amount: input.amount,
                    occurredOn: input.occurredOn,
                    note: input.note,
                    createdAt: new Date().toISOString(),
                  },
                  ...r.entries,
                ],
              }
            : r
        )
      );
    }
    showToast('Ortak hareket eklendi.');
  };

  const handleDeleteRoom = async (roomId: string) => {
    if (userId) await deleteSharedRoom(roomId);
    setRooms((prev) => prev.filter((r) => r.id !== roomId));
    showToast('Ortak oda kapatıldı.', 'info');
  };

  const derived = useMemo(() => {
    if (!data) return null;
    const balances = accountBalances(data.accounts, data.transactions, data.lots, data.debts);
    const valued = valueHoldings(computeHoldings(data.lots), market.prices);
    const nw = netWorth(data.accounts, balances, valued, data.debts, market.prices);
    return { balances, valued, nw };
  }, [data, market.prices]);

  if (routeState === 'privacy' || routeState === 'support') {
    return (
      <PublicLegalPages
        page={routeState}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onNavigate={navigatePublic}
      />
    );
  }

  if (routeState === 'not-found') {
    return <GlitchNotFound onBack={() => navigatePublic('/')} />;
  }

  if (!authReady) {
    return <AurumLoader label="Aurum hazırlanıyor…" />;
  }

  if (!session && !demoMode) {
    return (
      <LoginView
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onDemoEnter={enterDemo}
        notice={authNotice}
        onDismissNotice={() => setAuthNotice('')}
        onNavigatePublic={navigatePublic}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row" style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}>
      {/* Collapsible Animated Sidebar */}
      <AnimatedSidebar
        items={NAV_ITEMS.map((item) => ({
          ...item,
          badge:
            item.key === 'devices' && devices.length > 0
              ? devices.length
              : item.key === 'shared' && rooms.length > 0
                ? rooms.length
                : undefined,
        }))}
        activeKey={nav}
        onSelect={(k) => {
          setNav(k as NavKey);
          if (k !== 'shared' && initialInviteCode) setInitialInviteCode('');
        }}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        profileName={data?.profileName ?? 'Kişisel Finans'}
        demoMode={demoMode}
        onSignOut={signOut}
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header
          className="h-16 border-b px-6 xl:px-8 flex items-center justify-between gap-4 shrink-0"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-3">
            <h1 className="text-sm font-bold">{NAV_ITEMS.find((x) => x.key === nav)?.label}</h1>
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold"
              style={{
                backgroundColor: market.source === 'live' ? 'var(--pos-soft)' : 'var(--surface2)',
                color: market.source === 'live' ? 'var(--pos)' : 'var(--muted)',
              }}
            >
              <span
                className={`w-2 h-2 rounded-full ${market.source === 'live' ? 'live-dot' : ''}`}
                style={{ backgroundColor: market.source === 'live' ? 'var(--pos)' : 'var(--muted)' }}
              />
              <span>{market.source === 'live' ? 'Canlı Piyasa' : 'Örnek Fiyatlar'}</span>
            </span>
          </div>

          <div className="flex items-center gap-2 relative">
            <button
              type="button"
              onClick={() => setNotifPopoverOpen((o) => !o)}
              className="aurum-btn-secondary p-2 cursor-pointer relative"
              title="Bildirimler"
              aria-label="Bildirimler"
            >
              <Bell size={15} />
              {notificationEvents.some((e) => !e.readAt) ? (
                <span
                  className="w-2 h-2 rounded-full absolute -top-0.5 -right-0.5"
                  style={{ backgroundColor: 'var(--gold)' }}
                />
              ) : null}
            </button>

            {notifPopoverOpen ? (
              <div
                className="absolute right-0 top-11 z-50 w-80 aurum-card p-3 shadow-2xl flex flex-col gap-2 text-xs"
                style={{ borderColor: 'var(--gold-border)' }}
              >
                <div className="flex items-center justify-between pb-1 border-b" style={{ borderColor: 'var(--border)' }}>
                  <span className="font-bold">Bildirim Akışı</span>
                  {userId && notificationEvents.some((e) => !e.readAt) ? (
                    <button
                      type="button"
                      onClick={() => {
                        void markAllNotificationsRead(userId).then(() =>
                          setNotificationEvents((prev) =>
                            prev.map((e) => ({ ...e, readAt: e.readAt || new Date().toISOString() })),
                          ),
                        );
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                      style={{ color: 'var(--gold)' }}
                    >
                      <CheckCheck size={12} />
                      <span>Tümünü Oku</span>
                    </button>
                  ) : null}
                </div>
                {notificationEvents.length === 0 ? (
                  <div className="py-4 text-center" style={{ color: 'var(--muted)' }}>
                    Henüz canlı bildirim yok.
                  </div>
                ) : (
                  <div className="max-h-72 overflow-y-auto flex flex-col gap-1.5">
                    {notificationEvents.slice(0, 10).map((ev) => (
                      <div
                        key={ev.id}
                        className="p-2 rounded-lg"
                        style={{
                          backgroundColor: ev.readAt ? 'var(--surface2)' : 'var(--gold-soft)',
                          border: ev.readAt ? '1px solid transparent' : '1px solid var(--gold-border)',
                        }}
                      >
                        <div className="font-bold">{ev.title}</div>
                        <div className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
                          {ev.body}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setHidden((h) => !h)}
              className="aurum-btn-secondary p-2 cursor-pointer"
              title={hidden ? 'Tutarları göster' : 'Tutarları gizle'}
            >
              {hidden ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
            <BlindsThemeToggle
              theme={theme}
              onToggle={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            />
            <button
              type="button"
              onClick={refreshAll}
              className="aurum-btn-secondary px-3 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw size={14} className={loadingData ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Yenile</span>
            </button>
            <button
              type="button"
              onClick={signOut}
              className="lg:hidden aurum-btn-secondary p-2 cursor-pointer"
              title="Çıkış"
            >
              <LogOut size={15} />
            </button>
          </div>
        </header>

        {demoMode ? (
          <div
            className="px-6 xl:px-8 py-2 text-xs font-semibold flex items-center justify-between"
            style={{ backgroundColor: 'var(--gold-soft)', color: 'var(--gold)' }}
          >
            <span>Örnek hesapla önizliyorsun — kendi verilerin için Aurum hesabınla giriş yap.</span>
            <button type="button" onClick={signOut} className="underline cursor-pointer">
              Giriş Yap / Hesap Aç
            </button>
          </div>
        ) : null}

        {syncError ? (
          <div className="mx-6 xl:mx-8 mt-4 p-3 rounded-xl text-xs font-semibold" style={{ backgroundColor: 'var(--neg-soft)', color: 'var(--neg)' }}>
            {syncError}
          </div>
        ) : null}

        <main className="px-6 xl:px-8 py-6 w-full flex-1">
          {!data || !derived ? (
            <AurumLoader label={loadingData ? 'Verilerin yükleniyor…' : 'Veri bekleniyor…'} />
          ) : nav === 'overview' ? (
            <OverviewSection
              data={data}
              balances={derived.balances}
              nw={derived.nw}
              market={market}
              hidden={hidden}
              onToggleHidden={() => setHidden((h) => !h)}
              onNavigate={(k) => setNav(k as NavKey)}
            />
          ) : nav === 'transactions' ? (
            <TransactionsSection
              data={data}
              hidden={hidden}
              onSaveTx={handleSaveTx}
              onDeleteTx={handleDeleteTx}
              onDeleteLot={handleDeleteLot}
              onNavigate={(k) => setNav(k as NavKey)}
            />
          ) : nav === 'accounts' ? (
            <AccountsSection
              data={data}
              balances={derived.balances}
              hidden={hidden}
              onSaveAccount={handleSaveAccount}
              onDeleteAccount={handleDeleteAccount}
            />
          ) : nav === 'assets' ? (
            <AssetsSection
              data={data}
              market={market}
              hidden={hidden}
              priceAlerts={priceAlerts}
              alertsSupported={alertsSupported}
              onSaveLot={handleSaveLot}
              onDeleteLot={handleDeleteLot}
              onCreatePriceAlert={async (input: { assetKey: AssetKey; direction: 'above' | 'below'; targetPriceMinor: number }) => {
                if (userId) {
                  await createPriceAlert(userId, input);
                  const res = await fetchPriceAlerts(userId);
                  setPriceAlerts(res.alerts);
                  showToast('Fiyat alarmı kuruldu.');
                } else {
                  setPriceAlerts((prev) => [
                    {
                      id: uid('al'),
                      ...input,
                      active: true,
                      createdAt: new Date().toISOString(),
                    },
                    ...prev,
                  ]);
                  showToast('Önizleme: fiyat alarmı eklendi.');
                }
              }}
              onDeletePriceAlert={async (id: string) => {
                if (userId) await deletePriceAlert(userId, id);
                setPriceAlerts((prev) => prev.filter((x) => x.id !== id));
              }}
            />
          ) : nav === 'debts' ? (
            <DebtsSection
              data={data}
              market={market}
              hidden={hidden}
              onSaveDebt={handleSaveDebt}
              onDeleteDebt={handleDeleteDebt}
              onAddPayment={handleAddDebtPayment}
              onDeletePayment={handleDeleteDebtPayment}
            />
          ) : nav === 'goals' ? (
            <GoalsSection data={data} hidden={hidden} onSaveGoal={handleSaveGoal} onDeleteGoal={handleDeleteGoal} />
          ) : nav === 'shared' ? (
            <SharedRoomsSection
              supported={roomsSupported}
              isDemo={demoMode}
              userId={userId ?? 'demo'}
              displayName={data.profileName || 'Melih'}
              rooms={rooms}
              initialInviteCode={initialInviteCode}
              onCreateRoom={handleCreateRoom}
              onJoinRoom={handleJoinRoom}
              onUpdateMember={handleUpdateRoomMember}
              onAddEntry={handleAddRoomEntry}
              onDeleteRoom={handleDeleteRoom}
            />
          ) : nav === 'docs' ? (
            <DocumentsSection
              data={data}
              isDemo={demoMode}
              onUploadFile={handleUploadFile}
              onDeleteDoc={handleDeleteDoc}
              onSaveVaultPin={handleSaveVaultPin}
            />
          ) : nav === 'devices' ? (
            <ActiveDevicesSection
              devices={devices}
              currentDeviceKey={currentDeviceKey}
              onRevoke={handleRevokeDevice}
            />
          ) : (
            <NotesAndWatchlistSection
              data={data}
              onSaveNote={handleSaveNote}
              onDeleteNote={handleDeleteNote}
              onReorderNotes={handleReorderNotes}
              onSaveWatchItem={handleSaveWatchItem}
              onDeleteWatchItem={handleDeleteWatchItem}
            />
          )}
        </main>
      </div>

      <AlertBanner tone={toast?.tone} message={toast?.message ?? null} onClose={() => setToast(null)} />

      <Modal open={recoveryOpen} title="Yeni Şifre Belirle" onClose={() => setRecoveryOpen(false)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!supabase || newPassword.length < 6) {
              setRecoveryErr('Yeni şifre en az 6 karakter olmalı.');
              return;
            }
            setRecoverySaving(true);
            setRecoveryErr('');
            const { error } = await supabase.auth.updateUser({ password: newPassword });
            setRecoverySaving(false);
            if (error) {
              setRecoveryErr(error.message);
            } else {
              setNewPassword('');
              setRecoveryOpen(false);
            }
          }}
          className="flex flex-col gap-3 text-xs"
        >
          <p style={{ color: 'var(--muted)' }}>
            Aurum hesabın için yeni bir şifre belirle.
          </p>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="En az 6 karakter"
            className="aurum-input"
          />
          {recoveryErr ? (
            <div className="p-2 rounded-lg font-semibold" style={{ backgroundColor: 'var(--neg-soft)', color: 'var(--neg)' }}>
              {recoveryErr}
            </div>
          ) : null}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRecoveryOpen(false)} className="aurum-btn-secondary px-4 py-2 cursor-pointer">
              Kapat
            </button>
            <button type="submit" disabled={recoverySaving} className="aurum-btn-gold px-4 py-2 cursor-pointer">
              {recoverySaving ? 'Kaydediliyor…' : 'Şifreyi Güncelle'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
