'use client';

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface DriftPoint {
  date: string;
  psi?: number;
  ks?: number;
}

export function DriftChart({ data }: { data: DriftPoint[] }) {
  const valid = data.filter((d) => typeof d.psi === 'number');
  if (valid.length === 0) {
    return (
      <div className="flex h-[240px] items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
        Not enough data yet
      </div>
    );
  }

  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={[...valid].reverse()}>
          <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
          <XAxis dataKey="date" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} />
          <Tooltip />
          <ReferenceLine y={0.2} stroke="#ef4444" strokeDasharray="4 4" />
          <Line type="monotone" dataKey="psi" stroke="#3b82f6" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="ks" stroke="#10b981" strokeWidth={1.5} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
