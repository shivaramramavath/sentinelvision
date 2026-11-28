import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SegmentError } from '@/shared/components/feedback/segment-error';
import { NotFoundView } from '@/shared/components/feedback/not-found-view';

describe('SegmentError & NotFoundView', () => {
  it('renders SegmentError with digest reference and calls reset on Retry', () => {
    const reset = vi.fn();
    const err = Object.assign(new Error('Boom internal stack'), { digest: 'err-ref-42' });

    render(<SegmentError error={err} reset={reset} />);

    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeDefined();
    expect(screen.getByText('Reference: err-ref-42')).toBeDefined();
    expect(screen.queryByText(/Boom internal stack/)).toBeNull();
    expect(screen.getByRole('link', { name: 'Go home' })).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it('renders NotFoundView with Go home link', () => {
    render(<NotFoundView />);
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeDefined();
    expect(screen.getByRole('link', { name: 'Go home' })).toBeDefined();
  });
});
