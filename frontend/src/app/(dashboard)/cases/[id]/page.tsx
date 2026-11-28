import { redirect } from 'next/navigation';

export default async function CaseDetailIndexPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/cases/${id}/overview`);
}
