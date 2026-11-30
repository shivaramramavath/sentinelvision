'use client';

import { CheckCircle2, XCircle } from 'lucide-react';

export function PromotionGates({
  shadowDays,
  minShadowDays = 3,
  agreementRate,
  minAgreementRate = 0.9,
}: {
  shadowDays: number;
  minShadowDays?: number;
  agreementRate: number;
  minAgreementRate?: number;
}) {
  const daysOk = shadowDays >= minShadowDays;
  const noRegression = shadowDays > 0 && agreementRate >= minAgreementRate;

  const items = [
    {
      label: `Minimum shadow days (${shadowDays}/${minShadowDays}d)`,
      ok: daysOk,
    },
    {
      label: `No regression (agreement ${(agreementRate * 100).toFixed(1)}% >= ${(minAgreementRate * 100).toFixed(0)}%)`,
      ok: noRegression,
    },
    {
      label: 'Admin step-up approval required',
      ok: true,
    },
  ];

  return (
    <ul className="space-y-2 text-xs">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2">
          {item.ok ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />
          ) : (
            <XCircle className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          )}
          <span className="text-foreground">{item.label}</span>
        </li>
      ))}
    </ul>
  );
}
