import { Can } from '@/features/auth/components/can';
import { DevicesTab } from '@/features/cameras/components/devices-tab';
import { EmptyState } from '@/shared/components/feedback/empty-state';
import { PageHeader } from '@/shared/components/layout/page-header';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';

export default function CamerasPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Cameras" description="Manage fixed CCTV and mobile streaming cameras." />
      <Tabs defaultValue="cameras">
        <TabsList>
          <TabsTrigger value="cameras">Cameras</TabsTrigger>
          <Can permission="devices:approve">
            <TabsTrigger value="devices">Devices</TabsTrigger>
          </Can>
        </TabsList>
        <TabsContent value="cameras" className="pt-4">
          <EmptyState title="Cameras" description="Camera map and table arrive in phase 29." />
        </TabsContent>
        <Can permission="devices:approve">
          <TabsContent value="devices" className="pt-4">
            <DevicesTab />
          </TabsContent>
        </Can>
      </Tabs>
    </div>
  );
}
