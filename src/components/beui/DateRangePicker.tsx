import React from 'react';
import { Calendar } from 'lucide-react';

export type DatePreset = 'month' | '7d' | '30d' | 'all' | 'custom';

interface DateRangePickerProps {
  preset: DatePreset;
  startDate: string;
  endDate: string;
  onPresetChange: (p: DatePreset) => void;
  onRangeChange: (start: string, end: string) => void;
}

export function DateRangePicker({
  preset,
  startDate,
  endDate,
  onPresetChange,
  onRangeChange,
}: DateRangePickerProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <div className="inline-flex items-center gap-1 p-1 rounded-xl" style={{ backgroundColor: 'var(--surface2)' }}>
        {(
          [
            { k: 'month', l: 'Bu Ay' },
            { k: '7d', l: '7 Gün' },
            { k: '30d', l: '30 Gün' },
            { k: 'all', l: 'Tümü' },
            { k: 'custom', l: 'Aralık' },
          ] as const
        ).map((item) => {
          const active = preset === item.k;
          return (
            <button
              key={item.k}
              type="button"
              onClick={() => onPresetChange(item.k)}
              className="px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer transition"
              style={{
                backgroundColor: active ? 'var(--surface)' : 'transparent',
                color: active ? 'var(--gold)' : 'var(--muted)',
              }}
            >
              {item.l}
            </button>
          );
        })}
      </div>

      {preset === 'custom' ? (
        <div className="flex items-center gap-1.5">
          <Calendar size={14} style={{ color: 'var(--gold)' }} />
          <input
            type="date"
            value={startDate}
            onChange={(e) => onRangeChange(e.target.value, endDate)}
            className="aurum-input py-1.5 px-2.5 text-xs w-auto"
          />
          <span style={{ color: 'var(--muted)' }}>→</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => onRangeChange(startDate, e.target.value)}
            className="aurum-input py-1.5 px-2.5 text-xs w-auto"
          />
        </div>
      ) : null}
    </div>
  );
}
