import React, { useState } from 'react';
import { ExternalLink, RotateCw, X, ZoomIn, ZoomOut } from 'lucide-react';

interface ImageViewerProps {
  open: boolean;
  title: string;
  url: string | null;
  mimeType?: string;
  onClose: () => void;
}

export function ImageViewer({ open, title, url, mimeType = '', onClose }: ImageViewerProps) {
  const [scale, setScale] = useState(1);
  const [rotate, setRotate] = useState(0);

  if (!open || !url) return null;

  const isPdf = mimeType.toLowerCase().includes('pdf') || title.toLowerCase().endsWith('.pdf');

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/85 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="h-14 px-5 flex items-center justify-between border-b border-white/10 text-white shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="text-sm font-bold truncate">{title}</span>
        <div className="flex items-center gap-2">
          {!isPdf ? (
            <>
              <button
                type="button"
                onClick={() => setScale((s) => Math.max(0.5, Number((s - 0.25).toFixed(2))))}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                title="Uzaklaştır"
              >
                <ZoomOut size={15} />
              </button>
              <button
                type="button"
                onClick={() => setScale((s) => Math.min(3, Number((s + 0.25).toFixed(2))))}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                title="Yakınlaştır"
              >
                <ZoomIn size={15} />
              </button>
              <button
                type="button"
                onClick={() => setRotate((r) => (r + 90) % 360)}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                title="Döndür"
              >
                <RotateCw size={15} />
              </button>
            </>
          ) : null}
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1.5"
          >
            <ExternalLink size={14} />
            <span>Yeni Sekmede Aç</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
            aria-label="Kapat"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <div
        className="flex-1 flex items-center justify-center p-6 overflow-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {isPdf ? (
          <iframe src={url} title={title} className="w-full h-full max-w-5xl rounded-xl bg-white" />
        ) : (
          <img
            src={url}
            alt={title}
            className="max-h-full max-w-full rounded-xl shadow-2xl transition-transform duration-150"
            style={{ transform: `scale(${scale}) rotate(${rotate}deg)` }}
          />
        )}
      </div>
    </div>
  );
}
