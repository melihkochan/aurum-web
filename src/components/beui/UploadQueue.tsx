import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, FileText, Loader2, UploadCloud, X } from 'lucide-react';

export interface UploadQueueItem {
  id: string;
  fileName: string;
  sizeBytes: number;
  status: 'uploading' | 'done' | 'error';
  progress: number;
  error?: string;
}

interface UploadQueueProps {
  items: UploadQueueItem[];
  onFilesSelected: (files: File[]) => void;
  onDismissItem: (id: string) => void;
  disabled?: boolean;
}

export function UploadQueue({ items, onFilesSelected, onDismissItem, disabled }: UploadQueueProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    onFilesSelected(Array.from(list));
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!disabled) handleFiles(e.dataTransfer.files);
        }}
        onClick={() => !disabled && inputRef.current?.click()}
        className="rounded-2xl border-2 border-dashed p-5 text-center cursor-pointer transition-colors flex flex-col items-center gap-2"
        style={{
          backgroundColor: dragging ? 'var(--gold-soft)' : 'var(--surface2)',
          borderColor: dragging ? 'var(--gold)' : 'var(--border)',
          opacity: disabled ? 0.6 : 1,
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center"
          style={{ backgroundColor: 'var(--gold-soft)', color: 'var(--gold)' }}
        >
          <UploadCloud size={20} />
        </div>
        <div className="text-xs font-bold">PDF veya Görsel Belge Sürükle / Seç</div>
        <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
          Yüklenen belgeler şifreli özel kasana kaydedilir ve mobille anında eşitlenir (Maks. 20 MB)
        </div>
      </div>

      <AnimatePresence>
        {items.map((item) => (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            className="aurum-card p-3 flex flex-col gap-2 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <FileText size={14} style={{ color: 'var(--gold)' }} className="shrink-0" />
                <span className="font-semibold truncate">{item.fileName}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {item.status === 'uploading' ? (
                  <Loader2 size={14} className="animate-spin" style={{ color: 'var(--gold)' }} />
                ) : item.status === 'done' ? (
                  <CheckCircle2 size={14} style={{ color: 'var(--pos)' }} />
                ) : null}
                <button
                  type="button"
                  onClick={() => onDismissItem(item.id)}
                  className="p-1 rounded cursor-pointer"
                  style={{ color: 'var(--muted)' }}
                >
                  <X size={13} />
                </button>
              </div>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--surface2)' }}>
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.round(item.progress * 100)}%` }}
                className="h-full rounded-full"
                style={{
                  backgroundColor:
                    item.status === 'error' ? 'var(--neg)' : item.status === 'done' ? 'var(--pos)' : 'var(--gold)',
                }}
              />
            </div>
            {item.error ? (
              <span className="text-[11px]" style={{ color: 'var(--neg)' }}>
                {item.error}
              </span>
            ) : null}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
