import React from 'react';
import { Check } from 'lucide-react';

export const BRAND_COLOR_PRESETS = [
  { label: 'Aurum Altın', color: '#D6BD8A' },
  { label: 'Garanti Yeşil', color: '#1E7A56' },
  { label: 'Papara / İnk', color: '#635BFF' },
  { label: 'Ziraat Kırmızı', color: '#C83E3B' },
  { label: 'Enpara Mavi', color: '#3B82F6' },
  { label: 'İş / Deniz', color: '#0E7490' },
  { label: 'Bakır / Kum', color: '#A0673A' },
  { label: 'Karbon', color: '#34353C' },
];

interface ColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
  label?: string;
}

export function ColorPicker({ value, onChange, label = 'Kart / Tema Rengi' }: ColorPickerProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-xs" style={{ color: 'var(--muted)' }}>
          {label}
        </span>
        <span className="text-[11px] font-mono uppercase" style={{ color: 'var(--muted)' }}>
          {value}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {BRAND_COLOR_PRESETS.map((p) => {
          const active = value.toLowerCase() === p.color.toLowerCase();
          return (
            <button
              key={p.color}
              type="button"
              onClick={() => onChange(p.color)}
              title={p.label}
              className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer transition-transform hover:scale-110 border"
              style={{
                backgroundColor: p.color,
                borderColor: active ? 'var(--text)' : 'rgba(255,255,255,0.2)',
              }}
            >
              {active ? <Check size={13} color="#FFFFFF" strokeWidth={2.5} /> : null}
            </button>
          );
        })}

        <label
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer border"
          style={{ backgroundColor: 'var(--surface2)', borderColor: 'var(--border)' }}
        >
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-4 h-4 rounded border-0 bg-transparent p-0 cursor-pointer"
          />
          <span>Özel Seç</span>
        </label>
      </div>
    </div>
  );
}
