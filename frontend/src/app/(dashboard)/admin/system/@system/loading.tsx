import { TableSkeleton } from '@/shared/components/feedback/skeletons';

export default function SystemSlotLoading() {
  return <TableSkeleton rows={5} columns={3} />;
}
