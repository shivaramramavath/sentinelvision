const REASON_LABELS: Record<string, string> = {
  BODY_ONLY: 'Only the body matched',
  FACE_REID_DISAGREE: 'Face and body disagree',
  BELOW_AUTO_THRESHOLD: 'Confidence below auto threshold',
  IMPOSSIBLE_TRAVEL: 'Travel time too short',
  BORDERLINE_TRAVEL: 'Borderline travel speed',
  NEW_DAY_NO_FACE: 'New day without a face match',
  MULTIPLE_CASES: 'Matches more than one case',
  NEAR_HARD_NEGATIVE: 'Near a rejected look-alike',
  LOW_QUALITY: 'Low image quality',
  CAMERA_WARMING_UP: 'Camera warming up',
  DRIFT_ALERT: 'Model drift alert active',
  CONFLICTING_SIGHTING: 'Conflicts with another sighting',
  CRITICAL_CASE_REQUIRES_HUMAN: 'Critical case requires human check',
  AUTO_PAUSED: 'Auto-verification paused',
  GLOBAL_DISABLED: 'Global auto-verification off',
  CASE_AUTO_VERIFY_OFF: 'Case auto-verification off',
  CAMERA_AUTO_VERIFY_OFF: 'Camera auto-verification off',
  INSUFFICIENT_FRAMES: 'Fewer than 2 corroborating frames',
  LOW_MARGIN: 'Small margin over runner-up',
};

export function ReasonChips({ reasons }: { reasons: string[] }) {
  if (reasons.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {reasons.map((code) => (
        <span
          key={code}
          className="inline-flex items-center rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-[11px] text-muted-foreground"
        >
          {REASON_LABELS[code] ?? code}
        </span>
      ))}
    </div>
  );
}
