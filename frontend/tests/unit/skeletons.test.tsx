import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  CardSkeleton,
  ChartSkeleton,
  DashboardSkeleton,
  DetailSkeleton,
  FormSkeleton,
  PageSkeleton,
  TableSkeleton,
} from '@/shared/components/feedback/skeletons';

describe('Skeleton library', () => {
  it('renders all 7 skeleton variants with configurable size props', () => {
    render(
      <div>
        <TableSkeleton rows={3} columns={2} />
        <CardSkeleton cards={2} />
        <ChartSkeleton bars={4} />
        <FormSkeleton fields={3} />
        <DetailSkeleton rows={2} />
        <PageSkeleton rows={2} columns={2} />
        <DashboardSkeleton cards={2} rows={2} columns={2} />
      </div>,
    );

    expect(screen.getAllByLabelText('Loading table').length).toBe(3);
    expect(screen.getByLabelText('Loading cards')).toBeDefined();
    expect(screen.getAllByLabelText('Loading chart').length).toBe(2);
    expect(screen.getByLabelText('Loading form')).toBeDefined();
    expect(screen.getByLabelText('Loading detail')).toBeDefined();
    expect(screen.getByLabelText('Loading page')).toBeDefined();
    expect(screen.getByLabelText('Loading dashboard')).toBeDefined();
  });
});
