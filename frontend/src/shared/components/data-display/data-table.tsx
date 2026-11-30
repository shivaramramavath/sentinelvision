'use client';

import { flexRender, type RowData } from '@tanstack/react-table';
import {
  getCoreRowModel,
  useLegacyTable,
  type LegacyColumnDef,
} from '@tanstack/react-table/legacy';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';
import type { ReactNode } from 'react';
import { VirtualList } from '@/shared/components/virtual-list';

export interface DataTableProps<TData extends RowData> {
  columns: LegacyColumnDef<TData, unknown>[];
  data: TData[];
  emptyState?: ReactNode;
  onRowClick?: (row: TData) => void;
}

export function DataTable<TData extends RowData>({
  columns,
  data,
  emptyState,
  onRowClick,
}: DataTableProps<TData>) {
  const table = useLegacyTable<TData>({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const rows = table.getRowModel().rows;

  if (rows.length === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  if (rows.length > 50) {
    return (
      <div className="rounded-md border border-border">
        <div className="grid h-11 grid-flow-col auto-cols-fr items-center border-b border-border px-4 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {table.getHeaderGroups()[0]?.headers.map((header) => (
            <div key={header.id}>
              {header.isPlaceholder
                ? null
                : flexRender(header.column.columnDef.header, header.getContext())}
            </div>
          ))}
        </div>
        <VirtualList
          items={rows}
          rowHeight={44}
          virtualThreshold={50}
          getKey={(r) => r.id}
          renderRow={(row) => (
            <div
              data-state={row.getIsSelected() ? 'selected' : undefined}
              className={
                onRowClick
                  ? 'grid h-11 cursor-pointer grid-flow-col auto-cols-fr items-center px-4 text-sm hover:bg-muted/50'
                  : 'grid h-11 grid-flow-col auto-cols-fr items-center px-4 text-sm hover:bg-muted/50'
              }
              onClick={onRowClick ? () => onRowClick(row.original) : undefined}
            >
              {row.getVisibleCells().map((cell) => (
                <div key={cell.id} className="truncate py-2">
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </div>
              ))}
            </div>
          )}
        />
      </div>
    );
  }

  return (
    <div className="rounded-md border border-border">
      <Table>
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id} className="h-11 hover:bg-transparent">
              {headerGroup.headers.map((header) => (
                <TableHead
                  key={header.id}
                  className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
                >
                  {header.isPlaceholder
                    ? null
                    : flexRender(header.column.columnDef.header, header.getContext())}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {rows.length > 0 ? (
            rows.map((row) => (
              <TableRow
                key={row.id}
                data-state={row.getIsSelected() ? 'selected' : undefined}
                className={onRowClick ? 'h-11 cursor-pointer' : 'h-11'}
                onClick={onRowClick ? () => onRowClick(row.original) : undefined}
              >
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id} className="py-2">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : (
            <TableRow className="h-11">
              <TableCell
                colSpan={columns.length}
                className="text-center text-sm text-muted-foreground"
              >
                No records found.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
