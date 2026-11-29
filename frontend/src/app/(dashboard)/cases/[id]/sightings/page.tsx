import { SightingsTab } from '@/features/cases/components/sightings-tab';

export default async function CaseSightingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SightingsTab caseId={id} />;
}
