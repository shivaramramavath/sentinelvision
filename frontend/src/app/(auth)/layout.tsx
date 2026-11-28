import type { ReactNode } from 'react';

export default function GroupLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1280px] items-center justify-center p-6">
      {children}
    </main>
  );
}
