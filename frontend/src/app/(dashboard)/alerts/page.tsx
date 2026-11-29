import { AlertList } from '@/features/alerts/components/alert-list';

export default function AlertsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Alerts</h1>
        <p className="text-sm text-muted-foreground">
          Action-required verifications and informational sighting updates.
        </p>
      </div>
      <AlertList />
    </div>
  );
}
