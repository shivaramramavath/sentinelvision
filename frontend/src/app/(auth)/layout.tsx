import type { ReactNode } from 'react';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center bg-white px-4 py-10 text-foreground">
      <div className="w-full max-w-[400px] space-y-6">
        <div className="flex items-center justify-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-black" aria-hidden="true" />
          <span className="text-base font-semibold tracking-tight text-black">SentinelVision</span>
        </div>
        <div className="rounded-xl border border-border bg-white p-6 shadow-xs">{children}</div>
      </div>
    </main>
  );
}
