import { ForbiddenView } from '@/features/auth/components/forbidden-view';

export default function ForbiddenPage() {
  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-background p-6">
      <ForbiddenView />
    </main>
  );
}
