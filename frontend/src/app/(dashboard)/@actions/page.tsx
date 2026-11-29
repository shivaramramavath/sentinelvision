import { ActionQueue } from '@/features/analytics/components/action-queue';
import { PriorityCases } from '@/features/analytics/components/priority-cases';

export default function ActionsSlotPage() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-foreground">Priority cases</h2>
        <PriorityCases />
      </div>
      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-foreground">Action queue</h2>
        <ActionQueue />
      </div>
    </div>
  );
}
