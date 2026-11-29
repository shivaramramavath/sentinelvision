import type { JourneyPathDto } from '../types/journey.types';

export function RouteSwitcher({
  best,
  alternatives,
  selectedIndex,
  onSelect,
}: {
  best: JourneyPathDto;
  alternatives: JourneyPathDto[];
  selectedIndex: number;
  onSelect: (idx: number) => void;
}) {
  const all = [best, ...alternatives];
  return (
    <div className="flex flex-wrap gap-1.5">
      {all.map((route, idx) => (
        <button
          key={idx}
          type="button"
          onClick={() => onSelect(idx)}
          className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
            selectedIndex === idx
              ? 'border-foreground bg-foreground text-background'
              : 'border-border bg-card text-foreground hover:bg-muted'
          }`}
        >
          {idx === 0 ? 'Best route' : `Alternative ${idx}`} ({route.steps.length})
        </button>
      ))}
    </div>
  );
}
