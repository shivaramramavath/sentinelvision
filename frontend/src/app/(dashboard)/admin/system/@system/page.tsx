import { StatusDot } from '@/shared/components/data-display/status-dot';
import { HealthService } from '@/server/health.service';

export default async function SystemStatusSlotPage() {
  const healthService = new HealthService();
  const report = await healthService.getReadiness();
  const entries = Object.entries(report.checks);

  return (
    <div className="rounded-lg border border-border bg-card" data-testid="system-status-slot">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <span className="text-sm font-medium text-foreground">Dependency Readiness</span>
        <StatusDot
          status={report.status === 'ok' ? 'online' : 'degraded'}
          label={report.status === 'ok' ? 'All Systems Operational' : 'Degraded'}
        />
      </div>
      <div className="divide-y divide-border">
        {entries.map(([name, probe]) => (
          <div key={name} className="flex h-11 items-center justify-between px-4 text-sm">
            <span className="font-medium capitalize text-foreground">{name}</span>
            <div className="flex items-center gap-6">
              <span className="font-mono text-xs text-muted-foreground">{probe.latencyMs} ms</span>
              <StatusDot
                status={probe.status === 'up' ? 'online' : 'offline'}
                label={probe.status === 'up' ? 'Up' : 'Down'}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
