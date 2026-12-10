import React from 'react';
import { Reorder } from 'motion/react';
import { GripVertical } from 'lucide-react';

interface SortableStackProps<T extends { id: string }> {
  items: T[];
  onReorder: (next: T[]) => void;
  renderItem: (item: T) => React.ReactNode;
}

export function SortableStack<T extends { id: string }>({
  items,
  onReorder,
  renderItem,
}: SortableStackProps<T>) {
  return (
    <Reorder.Group axis="y" values={items} onReorder={onReorder} className="flex flex-col gap-3">
      {items.map((item) => (
        <Reorder.Item
          key={item.id}
          value={item}
          whileDrag={{ scale: 1.02 }}
          className="aurum-card p-4 flex items-start gap-2.5 cursor-grab active:cursor-grabbing"
        >
          <span className="pt-0.5 shrink-0" style={{ color: 'var(--muted)' }} title="Sürükleyerek sırala">
            <GripVertical size={15} />
          </span>
          <div className="flex-1 min-w-0">{renderItem(item)}</div>
        </Reorder.Item>
      ))}
    </Reorder.Group>
  );
}
