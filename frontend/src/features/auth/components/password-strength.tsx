'use client';

import { cn } from '@/shared/utils/cn';

function evaluateStrength(password: string): {
  segments: number;
  label: 'Too short' | 'Okay' | 'Strong';
} {
  if (password.length < 10) {
    return { segments: password.length > 0 ? 1 : 0, label: 'Too short' };
  }
  let score = 2;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;
  if (score >= 4) {
    return { segments: 4, label: 'Strong' };
  }
  return { segments: score, label: 'Okay' };
}

export function PasswordStrength({ password }: { password: string }) {
  const { segments, label } = evaluateStrength(password);

  return (
    <div className="space-y-1.5 pt-1" aria-live="polite">
      <div className="grid grid-cols-4 gap-1.5">
        {[1, 2, 3, 4].map((index) => (
          <span
            key={index}
            className={cn(
              'h-1 rounded-full transition-colors',
              index <= segments
                ? segments >= 4
                  ? 'bg-emerald-600'
                  : segments >= 2
                    ? 'bg-amber-500'
                    : 'bg-red-500'
                : 'bg-muted',
            )}
          />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
