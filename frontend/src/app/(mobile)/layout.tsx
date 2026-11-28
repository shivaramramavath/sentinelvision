import type { ReactNode } from 'react';

export default function MobileLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[440px] flex-col justify-center p-4">
      <div className="mb-6 flex items-center justify-center gap-2">
        <span className="h-2 w-2 rounded-full bg-black" aria-hidden="true" />
        <span className="text-sm font-semibold tracking-tight">SentinelVision</span>
      </div>
      {children}
    </main>
  );
}
