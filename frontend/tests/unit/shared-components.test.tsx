import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { PageHeader } from '@/shared/components/layout/page-header';
import { StatusDot } from '@/shared/components/data-display/status-dot';
import { DataTable } from '@/shared/components/data-display/data-table';
import { ConfirmDialog } from '@/shared/components/feedback/confirm-dialog';
import { CardGridSkeleton, PageSkeleton, TableSkeleton } from '@/shared/components/skeletons';

interface RowItem {
  id: string;
  name: string;
}

const columns: LegacyColumnDef<RowItem>[] = [
  { accessorKey: 'id', header: 'ID' },
  { accessorKey: 'name', header: 'Name' },
];

describe('Shared UI components', () => {
  it('renders PageHeader with title, description, and actions', () => {
    render(
      <PageHeader
        title="Cases"
        description="Investigation queue"
        actions={<button type="button">New</button>}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Cases' })).toBeDefined();
    expect(screen.getByText('Investigation queue')).toBeDefined();
    expect(screen.getByRole('button', { name: 'New' })).toBeDefined();
  });

  it('renders StatusDot with accessible label', () => {
    render(<StatusDot status="online" label="Healthy" />);
    expect(screen.getByText('Healthy')).toBeDefined();
  });

  it('renders DataTable rows and empty state', () => {
    const { rerender } = render(
      <DataTable columns={columns} data={[{ id: '1', name: 'Alpha' }]} />,
    );
    expect(screen.getByText('Alpha')).toBeDefined();

    rerender(<DataTable columns={columns} data={[]} emptyState={<div>Nothing here</div>} />);
    expect(screen.getByText('Nothing here')).toBeDefined();
  });

  it('invokes ConfirmDialog onConfirm when confirmed', () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Delete item"
        description="This action cannot be undone."
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={onConfirm}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('renders skeleton loaders', () => {
    render(
      <div>
        <TableSkeleton rows={2} columns={2} />
        <CardGridSkeleton count={2} />
        <PageSkeleton />
      </div>,
    );
    expect(screen.getAllByLabelText('Loading table').length).toBe(2);
    expect(screen.getByLabelText('Loading cards')).toBeDefined();
    expect(screen.getByLabelText('Loading page')).toBeDefined();
  });
});
