'use client';

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface PrecisionPoint {
  date: string;
  reviewerPrecision: number | null;
}

export function PrecisionChart({ data, biasNote }: { data: PrecisionPoint[]; biasNote?: string }) {
  const valid = data.filter((d) => typeof d.reviewerPrecision === 'number');
  if (valid.length === 0) {
    return (
      <div className="flex h-[240px] items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
        Not enough data yet
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="h-[220px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={[...valid].reverse()}>
            <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
            <XAxis dataKey="date" tick={{ fontSize: 11 }} />
            <YAxis domain={[0, 1]} tick={{ fontSize: 11 }} />
            <Tooltip />
            <Line
              type="monotone"
              dataKey="reviewerPrecision"
              stroke="#8b5cf6"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {biasNote && <p className="text-[11px] text-muted-foreground">{biasNote}</p>}
    </div>
  );
}
