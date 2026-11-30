'use client';

import { useVirtualizer } from '@tanstack/react-virtual';
import { useRef, type ReactNode } from 'react';
import { cn } from '@/shared/utils/cn';

export interface VirtualListProps<T> {
  items: readonly T[];
  renderRow: (item: T, index: number) => ReactNode;
  rowHeight?: number;
  overscan?: number;
  maxHeight?: number;
  virtualThreshold?: number;
  getKey?: (item: T, index: number) => string | number;
  className?: string;
}

export function VirtualList<T>({
  items,
  renderRow,
  rowHeight = 44,
  overscan = 8,
  maxHeight = 560,
  virtualThreshold = 50,
  getKey,
  className,
}: VirtualListProps<T>) {
  const parentRef = useRef<HTMLDivElement>(null);
  const shouldVirtualise = items.length > virtualThreshold;

  const virtualizer = useVirtualizer({
    count: shouldVirtualise ? items.length : 0,
    getScrollElement: () => parentRef.current,
    estimateSize: () => rowHeight,
    overscan,
  });

  if (!shouldVirtualise) {
    return (
      <div className={cn('divide-y divide-border', className)}>
        {items.map((item, index) => (
          <div key={getKey ? getKey(item, index) : index}>{renderRow(item, index)}</div>
        ))}
      </div>
    );
  }

  return (
    <div
      ref={parentRef}
      style={{ maxHeight }}
      className={cn('overflow-y-auto contain-strict', className)}
    >
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          width: '100%',
          position: 'relative',
        }}
      >
        {virtualizer.getVirtualItems().map((virtualRow) => {
          const item = items[virtualRow.index];
          return (
            <div
              key={getKey ? getKey(item, virtualRow.index) : virtualRow.key}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: `${virtualRow.size}px`,
                transform: `translateY(${virtualRow.start}px)`,
              }}
              className="border-b border-border"
            >
              {renderRow(item, virtualRow.index)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
