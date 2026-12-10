import React, { useEffect, useMemo, useState } from 'react';
import { Clapperboard, ExternalLink, FileText, Film, Lock, Pencil, Pin, Plus, Search, ShieldCheck, Star, Trash2, Tv, Unlock } from 'lucide-react';
import { getSignedDocumentUrl, uid } from '../lib/dataService';
import { sha256Hex } from '../lib/devicesAndRooms';
import { formatDateTR, formatMoney } from '../lib/engine';
import { type MediaSearchHit, searchMedia } from '../lib/mediaSearch';
import type { AurumSnapshot, Note, VaultDocument, WatchMediaType, WatchStatus, WatchlistItem } from '../lib/types';
import { HoldActionButton } from './beui/HoldActionButton';
import { ImageViewer } from './beui/ImageViewer';
import { OtpInput } from './beui/OtpInput';
import { SortableStack } from './beui/SortableStack';
import { UploadQueue, type UploadQueueItem } from './beui/UploadQueue';

const DOC_CATEGORIES = [
  { key: 'receipt', label: 'Fiş / Makbuz' },
  { key: 'salary_slip', label: 'Maaş Bordrosu' },
  { key: 'invoice', label: 'Fatura' },
  { key: 'bank_statement', label: 'Banka Ekstresi' },
  { key: 'rent_agreement', label: 'Kira Sözleşmesi' },
  { key: 'contract', label: 'Sözleşme' },
  { key: 'other', label: 'Diğer' },
];

export function DocumentsSection({
  data,
  isDemo,
  onUploadFile,
  onDeleteDoc,
  onSaveVaultPin,
}: {
  data: AurumSnapshot;
  isDemo: boolean;
  onUploadFile: (file: File, opts: { category: string; transactionClientId?: string }) => Promise<void>;
  onDeleteDoc: (doc: VaultDocument) => Promise<void>;
  onSaveVaultPin: (pinHash: string | null) => Promise<void>;
}) {
  const [unlocked, setUnlocked] = useState(false);
  const [pinEntry, setPinEntry] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinErr, setPinErr] = useState('');
  const [pinStatus, setPinStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [changingPin, setChangingPin] = useState(false);

  const [category, setCategory] = useState('receipt');
  const [linkTxId, setLinkTxId] = useState('');
  const [queue, setQueue] = useState<UploadQueueItem[]>([]);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [viewer, setViewer] = useState<{ title: string; url: string; mimeType: string } | null>(null);
  const [err, setErr] = useState('');

  const hasPin = Boolean(data.vaultPinHash);

  const handleUnlock = async (val?: string) => {
    const code = (val ?? pinEntry).trim();
    if (code.length < 6) {
      setPinErr('6 haneli kasa PIN kodunu gir.');
      setPinStatus('error');
      return;
    }
    const hash = await sha256Hex(code);
    if (hash !== data.vaultPinHash) {
      setPinErr('Kasa PIN kodu hatalı.');
      setPinStatus('error');
      setPinEntry('');
      return;
    }
    setPinErr('');
    setPinStatus('success');
    window.setTimeout(() => {
      setPinEntry('');
      setPinStatus('idle');
      setUnlocked(true);
    }, 440);
  };

  const handleSetupPin = async () => {
    if (pinEntry.length < 6) {
      setPinErr('6 haneli bir kasa PIN belirle.');
      setPinStatus('error');
      return;
    }
    if (pinEntry !== pinConfirm) {
      setPinErr('İki PIN kodu birbiriyle eşleşmiyor.');
      setPinStatus('error');
      return;
    }
    const hash = await sha256Hex(pinEntry);
    await onSaveVaultPin(hash);
    setPinErr('');
    setPinStatus('success');
    window.setTimeout(() => {
      setPinEntry('');
      setPinConfirm('');
      setPinStatus('idle');
      setChangingPin(false);
      setUnlocked(true);
    }, 440);
  };

  const handleFilesSelected = async (files: File[]) => {
    if (isDemo) {
      setErr('Örnek hesapta dosya yükleme kapalı; giriş yaptığında doğrudan şifreli kasana yüklenir.');
      return;
    }
    setErr('');
    for (const file of files) {
      const qid = uid('up');
      setQueue((prev) => [
        { id: qid, fileName: file.name, sizeBytes: file.size, status: 'uploading', progress: 0.35 },
        ...prev,
      ]);
      try {
        await onUploadFile(file, { category, transactionClientId: linkTxId || undefined });
        setQueue((prev) =>
          prev.map((x) => (x.id === qid ? { ...x, status: 'done', progress: 1 } : x)),
        );
      } catch (ex) {
        setQueue((prev) =>
          prev.map((x) =>
            x.id === qid
              ? { ...x, status: 'error', progress: 1, error: ex instanceof Error ? ex.message : 'Yüklenemedi.' }
              : x,
          ),
        );
      }
    }
  };

  const handleOpen = async (doc: VaultDocument) => {
    if (isDemo || !doc.storagePath) {
      setErr('Örnek hesap modunda veya buluta yüklenmemiş belgeler açılamaz.');
      return;
    }
    setOpeningId(doc.id);
    setErr('');
    try {
      const url = await getSignedDocumentUrl(doc.storagePath);
      setViewer({ title: doc.title, url, mimeType: doc.mimeType });
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Belge açılamadı.');
    } finally {
      setOpeningId(null);
    }
  };

  if (!unlocked || changingPin) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="aurum-card max-w-md w-full p-7 flex flex-col items-center text-center gap-5">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center transition-colors"
            style={{
              backgroundColor:
                pinStatus === 'success'
                  ? 'var(--pos-soft)'
                  : pinStatus === 'error'
                    ? 'var(--neg-soft)'
                    : 'var(--gold-soft)',
              color: pinStatus === 'success' ? 'var(--pos)' : pinStatus === 'error' ? 'var(--neg)' : 'var(--gold)',
              border: `1px solid ${
                pinStatus === 'success' ? 'var(--pos)' : pinStatus === 'error' ? 'var(--neg)' : 'var(--gold-border)'
              }`,
            }}
          >
            {pinStatus === 'success' ? <ShieldCheck size={24} /> : <Lock size={24} />}
          </div>

          <div>
            <h2 className="text-lg font-extrabold" style={{ color: pinStatus === 'success' ? 'var(--pos)' : 'var(--text)' }}>
              {pinStatus === 'success'
                ? 'Doğrulandı · Kasa Açılıyor'
                : changingPin
                  ? 'Kasa PIN Kodunu Değiştir'
                  : hasPin
                    ? 'Şifreli Belge Kasası'
                    : 'Kasa PIN Kodu Belirle'}
            </h2>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--muted)' }}>
              {hasPin && !changingPin
                ? 'Maaş bordrolarına, dekontlara ve fişlere erişmek için 6 haneli kasa şifreni gir.'
                : 'Belgelerini korumak için 6 haneli bir şifre oluştur. Mobilde ve webde hesabınla eşlenir.'}
            </p>
          </div>

          <div className="flex flex-col gap-3 w-full items-center">
            <OtpInput
              value={pinEntry}
              onChange={(v) => {
                setPinEntry(v);
                setPinErr('');
                setPinStatus('idle');
              }}
              status={pinStatus}
              masked
              autoFocus
              onComplete={(val) => {
                if (hasPin && !changingPin) void handleUnlock(val);
              }}
            />

            {!hasPin || changingPin ? (
              <div className="flex flex-col gap-1.5 mt-2">
                <span className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                  PIN Kodunu Tekrar Gir
                </span>
                <OtpInput
                  value={pinConfirm}
                  onChange={(v) => {
                    setPinConfirm(v);
                    setPinErr('');
                    setPinStatus('idle');
                  }}
                  status={pinStatus}
                  masked
                />
              </div>
            ) : null}
          </div>

          {pinErr ? (
            <div className="w-full p-2.5 rounded-lg text-xs font-semibold" style={{ backgroundColor: 'var(--neg-soft)', color: 'var(--neg)' }}>
              {pinErr}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-center gap-2 w-full">
            {changingPin ? (
              <button type="button" onClick={() => setChangingPin(false)} className="aurum-btn-secondary px-4 py-2 text-xs cursor-pointer">
                Vazgeç
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => (hasPin && !changingPin ? void handleUnlock() : void handleSetupPin())}
              className="aurum-btn-gold px-6 py-2.5 text-xs cursor-pointer flex items-center gap-1.5"
            >
              <ShieldCheck size={15} />
              <span>{hasPin && !changingPin ? 'Kasayı Aç' : 'PIN Belirle ve Aç'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">Belge Kasası ({data.documents.length})</h2>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Şifreli belgelerini webden yükle, işlemle ilişkilendir veya tam ekranda incele
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPinEntry('');
              setPinConfirm('');
              setChangingPin(true);
            }}
            className="aurum-btn-secondary px-3 py-1.5 text-xs cursor-pointer"
          >
            PIN Değiştir
          </button>
          <button
            type="button"
            onClick={() => setUnlocked(false)}
            className="aurum-btn-secondary px-3 py-1.5 text-xs flex items-center gap-1.5 cursor-pointer"
            style={{ color: 'var(--gold)' }}
          >
            <Unlock size={13} />
            <span>Kasayı Kilitle</span>
          </button>
        </div>
      </div>

      {/* Upload Queue */}
      <div className="aurum-card p-4 flex flex-col gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="flex flex-col gap-1">
            <span className="font-semibold" style={{ color: 'var(--muted)' }}>
              Belge Kategorisi
            </span>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="aurum-input">
              {DOC_CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold" style={{ color: 'var(--muted)' }}>
              İşlemle Eşleştir (Opsiyonel)
            </span>
            <select value={linkTxId} onChange={(e) => setLinkTxId(e.target.value)} className="aurum-input">
              <option value="">Bağlama</option>
              {data.transactions.slice(0, 30).map((t) => (
                <option key={t.id} value={t.id}>
                  {formatDateTR(t.occurredOn)} · {t.note || t.subcategory || t.categoryId} ({formatMoney(t.amountMinor)})
                </option>
              ))}
            </select>
          </label>
        </div>

        <UploadQueue
          items={queue}
          onFilesSelected={handleFilesSelected}
          onDismissItem={(id) => setQueue((prev) => prev.filter((x) => x.id !== id))}
        />
      </div>

      {err ? (
        <div className="p-3 rounded-xl text-xs font-semibold" style={{ backgroundColor: 'var(--neg-soft)', color: 'var(--neg)' }}>
          {err}
        </div>
      ) : null}

      <div className="aurum-card overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}>
              <th className="py-3 px-4">Belge</th>
              <th className="py-3 px-4">Dosya Adı</th>
              <th className="py-3 px-4">Kategori</th>
              <th className="py-3 px-4">Tarih</th>
              <th className="py-3 px-4 text-right">İşlem</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {data.documents.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center" style={{ color: 'var(--muted)' }}>
                  Henüz buluta senkronize edilmiş belge yok.
                </td>
              </tr>
            ) : (
              data.documents.map((doc) => (
                <tr key={doc.id}>
                  <td className="py-3 px-4 font-bold flex items-center gap-2">
                    <FileText size={15} style={{ color: 'var(--gold)' }} />
                    <span>{doc.title}</span>
                  </td>
                  <td className="py-3 px-4" style={{ color: 'var(--muted)' }}>
                    {doc.fileName}
                  </td>
                  <td className="py-3 px-4">{doc.category}</td>
                  <td className="py-3 px-4">{formatDateTR(doc.uploadedAt.slice(0, 10))}</td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={openingId === doc.id || !doc.storagePath}
                        onClick={() => handleOpen(doc)}
                        className="aurum-btn-secondary px-3 py-1.5 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <ExternalLink size={13} />
                        <span>{openingId === doc.id ? 'Açılıyor…' : 'Görüntüle'}</span>
                      </button>
                      <HoldActionButton label="Sil" holdingLabel="Siliniyor" onConfirm={() => onDeleteDoc(doc)} />
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ImageViewer
        open={Boolean(viewer)}
        title={viewer?.title ?? ''}
        url={viewer?.url ?? null}
        mimeType={viewer?.mimeType}
        onClose={() => setViewer(null)}
      />
    </div>
  );
}

const STATUS_LABEL: Record<WatchStatus, string> = {
  planned: 'İzlenecek',
  watching: 'İzleniyor',
  watched: 'İzlendi',
};

const NEXT_STATUS: Record<WatchStatus, WatchStatus> = {
  planned: 'watching',
  watching: 'watched',
  watched: 'planned',
};

export function NotesAndWatchlistSection({
  data,
  onSaveNote,
  onDeleteNote,
  onReorderNotes,
  onSaveWatchItem,
  onDeleteWatchItem,
}: {
  data: AurumSnapshot;
  onSaveNote: (n: Note) => Promise<void>;
  onDeleteNote: (id: string) => Promise<void>;
  onReorderNotes: (next: Note[]) => void;
  onSaveWatchItem: (item: WatchlistItem) => Promise<void>;
  onDeleteWatchItem: (id: string) => Promise<void>;
}) {
  // Notes state
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [editingNote, setEditingNote] = useState<Note | null>(null);

  const submitNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() && !noteBody.trim()) return;
    const now = new Date().toISOString();
    await onSaveNote({
      id: editingNote?.id ?? uid('note'),
      dbId: editingNote?.dbId,
      title: noteTitle.trim() || 'Not',
      body: noteBody.trim(),
      pinned: editingNote?.pinned ?? false,
      createdAt: editingNote?.createdAt ?? now,
      updatedAt: now,
    });
    setEditingNote(null);
    setNoteTitle('');
    setNoteBody('');
  };

  // Watchlist state
  const [searchQ, setSearchQ] = useState('');
  const [searchType, setSearchType] = useState<'all' | WatchMediaType>('all');
  const [hits, setHits] = useState<MediaSearchHit[]>([]);
  const [searching, setSearching] = useState(false);

  const [manualTitle, setManualTitle] = useState('');
  const [manualType, setManualType] = useState<WatchMediaType>('movie');
  const [manualYear, setManualYear] = useState('');
  const [manualNote, setManualNote] = useState('');

  useEffect(() => {
    const q = searchQ.trim();
    if (q.length < 2) {
      setHits([]);
      return;
    }
    let alive = true;
    setSearching(true);
    const t = setTimeout(() => {
      searchMedia(q, searchType)
        .then((res) => {
          if (alive) setHits(res);
        })
        .finally(() => {
          if (alive) setSearching(false);
        });
    }, 350);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [searchQ, searchType]);

  const addHit = async (hit: MediaSearchHit) => {
    const now = new Date().toISOString();
    await onSaveWatchItem({
      id: uid('watch'),
      title: hit.title,
      mediaType: hit.mediaType,
      status: 'planned',
      year: hit.year,
      posterUrl: hit.posterUrl,
      createdAt: now,
      updatedAt: now,
    });
    setSearchQ('');
    setHits([]);
  };

  const addManualWatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTitle.trim()) return;
    const now = new Date().toISOString();
    await onSaveWatchItem({
      id: uid('watch'),
      title: manualTitle.trim(),
      mediaType: manualType,
      status: 'planned',
      year: manualYear.trim() || undefined,
      note: manualNote.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    });
    setManualTitle('');
    setManualYear('');
    setManualNote('');
  };

  const orderedNotes = useMemo(() => data.notes, [data.notes]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Left: Personal Notes (Sortable Stack) */}
      <div className="xl:col-span-5 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Kişisel Notlar ({orderedNotes.length})</h2>
          <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
            Sürükleyerek sırala
          </span>
        </div>
        <form onSubmit={submitNote} className="aurum-card p-4 flex flex-col gap-3 text-xs">
          <input
            type="text"
            value={noteTitle}
            onChange={(e) => setNoteTitle(e.target.value)}
            placeholder="Not başlığı…"
            className="aurum-input font-semibold"
          />
          <textarea
            rows={3}
            value={noteBody}
            onChange={(e) => setNoteBody(e.target.value)}
            placeholder="Hatırlatma, plan veya bütçe notu…"
            className="aurum-input"
          />
          <div className="flex justify-end gap-2">
            {editingNote ? (
              <button
                type="button"
                onClick={() => {
                  setEditingNote(null);
                  setNoteTitle('');
                  setNoteBody('');
                }}
                className="aurum-btn-secondary px-3 py-1.5 cursor-pointer"
              >
                İptal
              </button>
            ) : null}
            <button type="submit" className="aurum-btn-gold px-4 py-1.5 flex items-center gap-1 cursor-pointer">
              <Plus size={14} />
              <span>{editingNote ? 'Notu Güncelle' : 'Not Ekle'}</span>
            </button>
          </div>
        </form>

        <SortableStack
          items={orderedNotes}
          onReorder={onReorderNotes}
          renderItem={(n) => (
            <div className="flex flex-col gap-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-sm">{n.title}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingNote(n);
                      setNoteTitle(n.title);
                      setNoteBody(n.body);
                    }}
                    className="p-1.5 rounded-lg cursor-pointer"
                    style={{ backgroundColor: 'var(--surface2)' }}
                  >
                    <Pencil size={12.5} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSaveNote({ ...n, pinned: !n.pinned })}
                    className="p-1.5 rounded-lg cursor-pointer"
                    style={{
                      backgroundColor: n.pinned ? 'var(--gold-soft)' : 'var(--surface2)',
                      color: n.pinned ? 'var(--gold)' : 'var(--muted)',
                    }}
                  >
                    <Pin size={12.5} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteNote(n.id)}
                    className="p-1.5 rounded-lg cursor-pointer"
                    style={{ backgroundColor: 'var(--neg-soft)', color: 'var(--neg)' }}
                  >
                    <Trash2 size={12.5} />
                  </button>
                </div>
              </div>
              {n.body ? <p style={{ color: 'var(--muted)' }}>{n.body}</p> : null}
            </div>
          )}
        />
      </div>

      {/* Right: Film & Series Watchlist */}
      <div className="xl:col-span-7 flex flex-col gap-4">
        <h2 className="text-base font-bold">Film & Dizi Takip Listesi ({data.watchlist.length})</h2>

        <div className="aurum-card p-4 flex flex-col gap-3 text-xs">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Canlı film veya dizi ara (TVMaze & iTunes)…"
                className="aurum-input pl-9"
              />
            </div>
            {(['all', 'movie', 'series'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setSearchType(t)}
                className="px-3 py-2 rounded-lg font-semibold cursor-pointer"
                style={{
                  backgroundColor: searchType === t ? 'var(--gold-soft)' : 'var(--surface2)',
                  color: searchType === t ? 'var(--gold)' : 'var(--muted)',
                }}
              >
                {t === 'all' ? 'Hepsi' : t === 'movie' ? 'Film' : 'Dizi'}
              </button>
            ))}
          </div>

          {searching ? <div style={{ color: 'var(--muted)' }}>Aranıyor…</div> : null}

          {hits.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {hits.map((h) => (
                <div
                  key={h.id}
                  className="p-2.5 rounded-xl flex items-center gap-3"
                  style={{ backgroundColor: 'var(--surface2)' }}
                >
                  {h.posterUrl ? (
                    <img src={h.posterUrl} alt={h.title} className="w-9 h-12 rounded object-cover shrink-0" />
                  ) : (
                    <div className="w-9 h-12 rounded flex items-center justify-center shrink-0" style={{ backgroundColor: 'var(--gold-soft)' }}>
                      <Clapperboard size={15} style={{ color: 'var(--gold)' }} />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="font-bold truncate">{h.title}</div>
                    <div style={{ color: 'var(--muted)' }}>
                      {h.mediaType === 'movie' ? 'Film' : 'Dizi'}
                      {h.year ? ` · ${h.year}` : ''}
                    </div>
                  </div>
                  <button type="button" onClick={() => addHit(h)} className="aurum-btn-gold px-2.5 py-1.5 cursor-pointer">
                    Ekle
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          <form onSubmit={addManualWatch} className="flex flex-wrap gap-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
            <input
              type="text"
              value={manualTitle}
              onChange={(e) => setManualTitle(e.target.value)}
              placeholder="Manuel ekle (ör. Dune Part 2)"
              className="aurum-input flex-1 min-w-[160px]"
            />
            <select value={manualType} onChange={(e) => setManualType(e.target.value as WatchMediaType)} className="aurum-input w-24">
              <option value="movie">Film</option>
              <option value="series">Dizi</option>
            </select>
            <input
              type="text"
              value={manualYear}
              onChange={(e) => setManualYear(e.target.value)}
              placeholder="Yıl"
              className="aurum-input w-20"
            />
            <input
              type="text"
              value={manualNote}
              onChange={(e) => setManualNote(e.target.value)}
              placeholder="Not"
              className="aurum-input flex-1 min-w-[140px]"
            />
            <button type="submit" className="aurum-btn-secondary px-3 py-2 cursor-pointer">
              Ekle
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {data.watchlist.map((w) => (
            <div key={w.id} className="aurum-card p-3.5 flex gap-3 items-center text-xs">
              {w.posterUrl ? (
                <img src={w.posterUrl} alt={w.title} className="w-12 h-16 rounded-lg object-cover shrink-0" />
              ) : (
                <div
                  className="w-12 h-16 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--gold-soft)', color: 'var(--gold)' }}
                >
                  {w.mediaType === 'movie' ? <Film size={18} /> : <Tv size={18} />}
                </div>
              )}
              <div className="flex-1 min-w-0 flex flex-col gap-1">
                <div className="font-bold text-sm truncate">{w.title}</div>
                <div style={{ color: 'var(--muted)' }}>
                  {w.mediaType === 'movie' ? 'Film' : 'Dizi'}
                  {w.year ? ` · ${w.year}` : ''}
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <button
                    type="button"
                    onClick={() => onSaveWatchItem({ ...w, status: NEXT_STATUS[w.status] })}
                    className="px-2.5 py-0.5 rounded-full font-semibold cursor-pointer"
                    style={{
                      backgroundColor:
                        w.status === 'watched'
                          ? 'var(--pos-soft)'
                          : w.status === 'watching'
                            ? 'var(--gold-soft)'
                            : 'var(--surface2)',
                      color:
                        w.status === 'watched'
                          ? 'var(--pos)'
                          : w.status === 'watching'
                            ? 'var(--gold)'
                            : 'var(--muted)',
                    }}
                  >
                    {STATUS_LABEL[w.status]}
                  </button>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => onSaveWatchItem({ ...w, rating: w.rating === star ? undefined : star })}
                        className="cursor-pointer"
                      >
                        <Star
                          size={13}
                          style={{
                            color: star <= (w.rating ?? 0) ? 'var(--gold)' : 'var(--muted)',
                            fill: star <= (w.rating ?? 0) ? 'var(--gold)' : 'transparent',
                          }}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                {w.note ? (
                  <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                    {w.note}
                  </div>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => onDeleteWatchItem(w.id)}
                className="p-1.5 rounded-lg cursor-pointer self-start"
                style={{ backgroundColor: 'var(--neg-soft)', color: 'var(--neg)' }}
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
