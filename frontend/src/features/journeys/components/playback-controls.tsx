'use client';

export function PlaybackControls({
  totalSteps,
  currentStep,
  playing,
  speed,
  onTogglePlay,
  onSpeedChange,
  onScrub,
}: {
  totalSteps: number;
  currentStep: number;
  playing: boolean;
  speed: 1 | 2 | 4;
  onTogglePlay: () => void;
  onSpeedChange: (s: 1 | 2 | 4) => void;
  onScrub: (idx: number) => void;
}) {
  if (totalSteps === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3">
      <button
        type="button"
        onClick={onTogglePlay}
        className="rounded border border-border px-3 py-1 text-xs font-medium text-foreground hover:bg-muted"
      >
        {playing ? 'Pause' : 'Play'}
      </button>

      <input
        type="range"
        min={0}
        max={Math.max(0, totalSteps - 1)}
        value={currentStep}
        onChange={(e) => onScrub(Number(e.target.value))}
        className="flex-1"
        aria-label="Playback scrubber"
      />

      <div className="flex gap-1">
        {([1, 2, 4] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onSpeedChange(s)}
            className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
              speed === s
                ? 'border-foreground bg-foreground text-background'
                : 'border-border text-muted-foreground'
            }`}
          >
            {s}x
          </button>
        ))}
      </div>
    </div>
  );
}
