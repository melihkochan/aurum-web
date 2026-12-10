import React, { useState } from 'react';
import { Check, Laptop, Link2, Lock, Plus, ShieldCheck, Smartphone, Users, X } from 'lucide-react';
import { formatDateTR, formatMoney, todayISO } from '../lib/engine';
import type { ActiveDevice, SharedRoom } from '../lib/types';
import { ColorPicker } from './beui/ColorPicker';
import { HoldActionButton } from './beui/HoldActionButton';
import { ActionSwap, AvatarGroup } from './beui/Primitives';
import { Modal } from './Modal';

interface SharedRoomsSectionProps {
  supported: boolean;
  isDemo: boolean;
  userId: string | null;
  displayName: string;
  rooms: SharedRoom[];
  initialInviteCode?: string;
  onCreateRoom: (input: {
    title: string;
    description?: string;
    unit: string;
    targetAmount: number;
    passcode?: string;
    requireApproval: boolean;
    accentColor: string;
  }) => Promise<void>;
  onJoinRoom: (input: { inviteCode: string; passcode?: string; displayName: string }) => Promise<{ ok: boolean; status?: string; error?: string }>;
  onUpdateMember: (memberId: string, patch: { status?: 'approved' | 'rejected'; canAddEntries?: boolean }) => Promise<void>;
  onAddEntry: (input: { roomId: string; title: string; amount: number; occurredOn: string; note?: string }) => Promise<void>;
  onDeleteRoom: (roomId: string) => Promise<void>;
}

export function SharedRoomsSection({
  supported,
  isDemo,
  userId,
  displayName,
  rooms,
  initialInviteCode,
  onCreateRoom,
  onJoinRoom,
  onUpdateMember,
  onAddEntry,
  onDeleteRoom,
}: SharedRoomsSectionProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(Boolean(initialInviteCode));

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetInput, setTargetInput] = useState('');
  const [passcode, setPasscode] = useState('');
  const [requireApproval, setRequireApproval] = useState(true);
  const [accentColor, setAccentColor] = useState('#D6BD8A');
  const [formErr, setFormErr] = useState('');

  const [joinCode, setJoinCode] = useState(initialInviteCode ?? '');
  const [joinPass, setJoinPass] = useState('');
  const [joinName, setJoinName] = useState(displayName || 'Üye');
  const [joinMsg, setJoinMsg] = useState<{ tone: 'err' | 'ok'; text: string } | null>(null);

  const [entryRoomId, setEntryRoomId] = useState<string | null>(null);
  const [entryTitle, setEntryTitle] = useState('');
  const [entryAmount, setEntryAmount] = useState('');
  const [entryDate, setEntryDate] = useState(todayISO());
  const [entryNote, setEntryNote] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(targetInput.replace(/[^0-9.,]/g, '').replace(',', '.')) || 0;
    if (!title.trim()) {
      setFormErr('Ortak alan adı girin.');
      return;
    }
    setFormErr('');
    try {
      await onCreateRoom({
        title,
        description,
        unit: 'TRY',
        targetAmount: target,
        passcode,
        requireApproval,
        accentColor,
      });
      setTitle('');
      setDescription('');
      setTargetInput('');
      setPasscode('');
      setCreateOpen(false);
    } catch (ex) {
      setFormErr(ex instanceof Error ? ex.message : 'Oluşturulamadı.');
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinMsg(null);
    const res = await onJoinRoom({ inviteCode: joinCode, passcode: joinPass, displayName: joinName });
    if (!res.ok) {
      setJoinMsg({ tone: 'err', text: res.error || 'Katılım başarısız.' });
      return;
    }
    setJoinMsg({
      tone: 'ok',
      text:
        res.status === 'pending'
          ? 'Katılım isteğin grup liderinin onayına gönderildi.'
          : 'Ortak alana katıldın!',
    });
    setJoinPass('');
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryRoomId) return;
    const amt = Number(entryAmount.replace(/[^0-9.,]/g, '').replace(',', '.')) || 0;
    if (!entryTitle.trim() || amt <= 0) return;
    await onAddEntry({
      roomId: entryRoomId,
      title: entryTitle,
      amount: amt,
      occurredOn: entryDate,
      note: entryNote,
    });
    setEntryTitle('');
    setEntryAmount('');
    setEntryNote('');
    setEntryRoomId(null);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">Ortak Borç & Taksit Alanları ({rooms.length})</h2>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Şifreli davet linkiyle arkadaşını/aileni ekle, grup lideri olarak katılım ve yazma izinlerini yönet
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setJoinOpen(true)}
            className="aurum-btn-secondary px-3.5 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Link2 size={14} />
            <span>Davet Koduyla Katıl</span>
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="aurum-btn-gold px-3.5 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} />
            <span>Yeni Ortak Alan</span>
          </button>
        </div>
      </div>

      {!supported && !isDemo ? (
        <div
          className="aurum-card p-4 text-xs"
          style={{ borderColor: 'var(--gold-border)', backgroundColor: 'var(--gold-soft)', color: 'var(--gold)' }}
        >
          Ortak borç alanlarını aktifleştirmek için Supabase SQL Editor&apos;de{' '}
          <code className="font-bold">202612090003_sessions_vault_shared_rooms.sql</code> dosyasını çalıştırın.
        </div>
      ) : null}

      {rooms.length === 0 ? (
        <div className="aurum-card p-10 text-center text-xs flex flex-col items-center gap-3" style={{ color: 'var(--muted)' }}>
          <Users size={24} style={{ color: 'var(--gold)' }} />
          <div>
            Henüz ortak borç veya taksit grubun yok. Yeni bir alan oluşturup davet linkini paylaşabilirsin.
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {rooms.map((room) => {
            const isLeader = room.ownerId === userId || isDemo;
            const myMember = room.members.find((m) => m.userId === userId);
            const canWrite = isLeader || (myMember?.status === 'approved' && myMember.canAddEntries);
            const totalPaid = room.entries.reduce((s, e) => s + e.amount, 0);
            const pct = room.targetAmount > 0 ? Math.min(100, Math.round((totalPaid / room.targetAmount) * 100)) : 0;
            const inviteUrl = `${window.location.origin}/?ortak=${room.inviteCode}`;
            const approvedMembers = room.members.filter((m) => m.status === 'approved');
            const pendingMembers = room.members.filter((m) => m.status === 'pending');

            return (
              <div key={room.id} className="aurum-card p-5 flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${room.accentColor}22`, color: room.accentColor }}
                    >
                      <Users size={18} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold">{room.title}</h3>
                        {room.hasPasscode ? (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
                            style={{ backgroundColor: 'var(--surface2)', color: 'var(--gold)' }}
                          >
                            <Lock size={10} /> Şifreli
                          </span>
                        ) : null}
                      </div>
                      {room.description ? (
                        <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                          {room.description}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <AvatarGroup members={approvedMembers.map((m) => ({ id: m.id, name: m.displayName }))} />
                  </div>
                </div>

                {/* Progress */}
                <div className="flex flex-col gap-1.5">
                  <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--surface2)' }}>
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: room.accentColor }} />
                  </div>
                  <div className="flex justify-between text-xs font-bold tabular">
                    <span>Ödenen: {formatMoney(Math.round(totalPaid * 100))}</span>
                    <span style={{ color: 'var(--muted)' }}>
                      Hedef: {formatMoney(Math.round(room.targetAmount * 100))} (%{pct})
                    </span>
                  </div>
                </div>

                {/* Share & Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold tracking-widest"
                      style={{ backgroundColor: 'var(--surface2)', color: 'var(--gold)' }}
                    >
                      Kod: {room.inviteCode}
                    </span>
                    <ActionSwap
                      label="Davet Linki Kopyala"
                      onAction={() => navigator.clipboard.writeText(inviteUrl)}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    {canWrite ? (
                      <button
                        type="button"
                        onClick={() => setEntryRoomId(room.id)}
                        className="aurum-btn-gold px-3 py-1.5 text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <Plus size={13} />
                        <span>Taksit / Ödeme Ekle</span>
                      </button>
                    ) : null}
                    {isLeader ? (
                      <HoldActionButton label="Alanı Sil" onConfirm={() => onDeleteRoom(room.id)} />
                    ) : null}
                  </div>
                </div>

                {/* Pending / Member Permissions (Leader Controls) */}
                {isLeader && (pendingMembers.length > 0 || room.members.length > 0) ? (
                  <div className="pt-3 border-t flex flex-col gap-2 text-xs" style={{ borderColor: 'var(--border)' }}>
                    <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
                      <ShieldCheck size={13} style={{ color: 'var(--gold)' }} />
                      <span>Katılımcılar & İzinler ({room.members.length})</span>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {room.members.map((m) => (
                        <div
                          key={m.id}
                          className="px-3 py-2 rounded-xl flex flex-wrap items-center justify-between gap-2"
                          style={{ backgroundColor: 'var(--surface2)' }}
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">{m.displayName}</span>
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                              style={{
                                backgroundColor:
                                  m.role === 'leader'
                                    ? 'var(--gold-soft)'
                                    : m.status === 'approved'
                                      ? 'var(--pos-soft)'
                                      : 'var(--warning-soft)',
                                color:
                                  m.role === 'leader'
                                    ? 'var(--gold)'
                                    : m.status === 'approved'
                                      ? 'var(--pos)'
                                      : 'var(--warning)',
                              }}
                            >
                              {m.role === 'leader' ? 'Lider' : m.status === 'pending' ? 'Onay Bekliyor' : 'Üye'}
                            </span>
                          </div>

                          {m.role !== 'leader' ? (
                            <div className="flex items-center gap-1.5">
                              {m.status === 'pending' ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onUpdateMember(m.id, { status: 'approved', canAddEntries: true })}
                                    className="px-2 py-1 rounded-lg font-bold cursor-pointer flex items-center gap-1"
                                    style={{ backgroundColor: 'var(--pos-soft)', color: 'var(--pos)' }}
                                  >
                                    <Check size={12} /> Onayla
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onUpdateMember(m.id, { status: 'rejected' })}
                                    className="px-2 py-1 rounded-lg font-bold cursor-pointer flex items-center gap-1"
                                    style={{ backgroundColor: 'var(--neg-soft)', color: 'var(--neg)' }}
                                  >
                                    <X size={12} /> Reddet
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onUpdateMember(m.id, { canAddEntries: !m.canAddEntries })}
                                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer border"
                                  style={{
                                    backgroundColor: m.canAddEntries ? 'var(--gold-soft)' : 'var(--surface)',
                                    borderColor: m.canAddEntries ? 'var(--gold-border)' : 'var(--border)',
                                    color: m.canAddEntries ? 'var(--gold)' : 'var(--muted)',
                                  }}
                                >
                                  {m.canAddEntries ? 'Kayıt İzni: Açık' : 'Sadece İzle'}
                                </button>
                              )}
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {/* Recent Shared Entries */}
                {room.entries.length > 0 ? (
                  <div className="pt-2 border-t flex flex-col gap-1.5 text-xs" style={{ borderColor: 'var(--border)' }}>
                    {room.entries.slice(0, 5).map((e) => (
                      <div
                        key={e.id}
                        className="px-3 py-2 rounded-lg flex items-center justify-between"
                        style={{ backgroundColor: 'var(--surface2)' }}
                      >
                        <div>
                          <span className="font-bold">{e.title}</span>
                          <span className="ml-2" style={{ color: 'var(--muted)' }}>
                            {e.authorName} · {formatDateTR(e.occurredOn)}
                          </span>
                        </div>
                        <span className="font-bold tabular" style={{ color: 'var(--pos)' }}>
                          {formatMoney(Math.round(e.amount * 100))}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {/* Create Room Modal */}
      <Modal open={createOpen} title="Yeni Ortak Borç / Taksit Alanı" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreate} className="flex flex-col gap-3.5 text-xs">
          <label className="flex flex-col gap-1">
            <span className="font-semibold" style={{ color: 'var(--muted)' }}>
              Alan Adı
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="ör. Ortak Ev Taksiti, Düğün Altını"
              className="aurum-input"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold" style={{ color: 'var(--muted)' }}>
              Açıklama (Opsiyonel)
            </span>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="ör. Aylık ortak ödemeler burada takip edilir"
              className="aurum-input"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                Toplam Hedef (₺)
              </span>
              <input
                type="text"
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                placeholder="ör. 50000"
                className="aurum-input"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                Grup Şifresi (Opsiyonel)
              </span>
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Boş bırakılabilir"
                className="aurum-input"
              />
            </label>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={requireApproval}
              onChange={(e) => setRequireApproval(e.target.checked)}
            />
            <span className="font-semibold">Katılanlar grup lideri (ben) onaylamadan işlem ekleyemesin</span>
          </label>
          <ColorPicker value={accentColor} onChange={setAccentColor} label="Alan Rengi" />
          {formErr ? (
            <div className="p-2 rounded-lg font-semibold" style={{ backgroundColor: 'var(--neg-soft)', color: 'var(--neg)' }}>
              {formErr}
            </div>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="aurum-btn-secondary px-4 py-2 cursor-pointer">
              İptal
            </button>
            <button type="submit" className="aurum-btn-gold px-5 py-2 cursor-pointer">
              Oluştur
            </button>
          </div>
        </form>
      </Modal>

      {/* Join Room Modal */}
      <Modal open={joinOpen} title="Ortak Alana Katıl" onClose={() => setJoinOpen(false)}>
        <form onSubmit={handleJoin} className="flex flex-col gap-3.5 text-xs">
          <label className="flex flex-col gap-1">
            <span className="font-semibold" style={{ color: 'var(--muted)' }}>
              Davet Kodu
            </span>
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="ör. A7K9P2"
              className="aurum-input tracking-widest uppercase font-bold"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold" style={{ color: 'var(--muted)' }}>
              Görünecek Adın
            </span>
            <input type="text" value={joinName} onChange={(e) => setJoinName(e.target.value)} className="aurum-input" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold" style={{ color: 'var(--muted)' }}>
              Varsa Grup Şifresi
            </span>
            <input
              type="password"
              value={joinPass}
              onChange={(e) => setJoinPass(e.target.value)}
              placeholder="Şifresizse boş bırak"
              className="aurum-input"
            />
          </label>
          {joinMsg ? (
            <div
              className="p-2.5 rounded-lg font-semibold"
              style={{
                backgroundColor: joinMsg.tone === 'err' ? 'var(--neg-soft)' : 'var(--pos-soft)',
                color: joinMsg.tone === 'err' ? 'var(--neg)' : 'var(--pos)',
              }}
            >
              {joinMsg.text}
            </div>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setJoinOpen(false)} className="aurum-btn-secondary px-4 py-2 cursor-pointer">
              Kapat
            </button>
            <button type="submit" className="aurum-btn-gold px-5 py-2 cursor-pointer">
              Katıl
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Shared Entry Modal */}
      <Modal open={Boolean(entryRoomId)} title="Ortak Ödeme / Taksit Ekle" onClose={() => setEntryRoomId(null)}>
        <form onSubmit={handleAddEntry} className="flex flex-col gap-3.5 text-xs">
          <label className="flex flex-col gap-1">
            <span className="font-semibold" style={{ color: 'var(--muted)' }}>
              Başlık
            </span>
            <input
              type="text"
              value={entryTitle}
              onChange={(e) => setEntryTitle(e.target.value)}
              placeholder="ör. 3. Taksit"
              className="aurum-input"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                Tutar (₺)
              </span>
              <input
                type="text"
                value={entryAmount}
                onChange={(e) => setEntryAmount(e.target.value)}
                placeholder="ör. 4500"
                className="aurum-input"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-semibold" style={{ color: 'var(--muted)' }}>
                Tarih
              </span>
              <input type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} className="aurum-input" />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-semibold" style={{ color: 'var(--muted)' }}>
              Not
            </span>
            <input type="text" value={entryNote} onChange={(e) => setEntryNote(e.target.value)} className="aurum-input" />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEntryRoomId(null)} className="aurum-btn-secondary px-4 py-2 cursor-pointer">
              İptal
            </button>
            <button type="submit" className="aurum-btn-gold px-5 py-2 cursor-pointer">
              Ekle
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function ActiveDevicesSection({
  devices,
  currentDeviceKey,
  onRevoke,
}: {
  devices: ActiveDevice[];
  currentDeviceKey: string;
  onRevoke: (id: string) => Promise<void>;
}) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-base font-bold">Bağlı Oturumlar & Cihazlar ({devices.length})</h2>
        <p className="text-xs" style={{ color: 'var(--muted)' }}>
          iPhone, Android ve QR/E-posta ile bağlı olduğun tüm aktif Aurum oturumları
        </p>
      </div>

      {devices.length === 0 ? (
        <div className="aurum-card p-10 text-center text-xs" style={{ color: 'var(--muted)' }}>
          Henüz kayıtlı cihaz oturumu görünmüyor.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {devices.map((d) => {
            const isCurrent = d.deviceKey === currentDeviceKey;
            const isMobile = d.platform === 'ios' || d.platform === 'android';
            return (
              <div key={d.id} className="aurum-card p-5 flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center"
                      style={{
                        backgroundColor: isCurrent ? 'var(--pos-soft)' : 'var(--gold-soft)',
                        color: isCurrent ? 'var(--pos)' : 'var(--gold)',
                      }}
                    >
                      {isMobile ? <Smartphone size={18} /> : <Laptop size={18} />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold">{d.deviceLabel}</span>
                        {isCurrent ? (
                          <span
                            className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                            style={{ backgroundColor: 'var(--pos-soft)', color: 'var(--pos)' }}
                          >
                            Bu cihaz
                          </span>
                        ) : null}
                      </div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                        Platform: {d.platform.toUpperCase()} · Son görülme:{' '}
                        {new Date(d.lastSeenAt).toLocaleString('tr-TR', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {!isCurrent ? (
                  <div className="flex justify-end pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                    <HoldActionButton
                      label="Oturumu Kapat (Basılı Tut)"
                      holdingLabel="Kapatılıyor…"
                      onConfirm={() => onRevoke(d.id)}
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
