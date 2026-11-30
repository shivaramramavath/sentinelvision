import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { t, translateErrorCode } from '@/lib/i18n';
import { ViewStateRenderer } from '@/shared/components/view-state';

describe('Phase 50: i18n and ViewStateRenderer', () => {
  it('resolves message keys and backend error codes from messages/en.ts', () => {
    expect(t('offline.banner')).toBe('You are offline. Changes will not be saved.');
    expect(translateErrorCode('FORBIDDEN')).toBe(
      'You do not have permission to perform this action.',
    );
    expect(translateErrorCode('UNKNOWN_CODE', 'Fallback')).toBe('Fallback');
  });

  it('renders loading, empty, error, and ready states', () => {
    const { rerender } = render(
      <ViewStateRenderer state={{ status: 'loading' }}>
        {() => <span>Loaded</span>}
      </ViewStateRenderer>,
    );
    expect(document.querySelector('[data-view-state="loading"]')).not.toBeNull();

    rerender(
      <ViewStateRenderer state={{ status: 'empty' }} emptyTitle="Empty list">
        {() => <span>Loaded</span>}
      </ViewStateRenderer>,
    );
    expect(screen.getByText('Empty list')).toBeTruthy();

    const retry = vi.fn();
    rerender(
      <ViewStateRenderer
        state={{
          status: 'error',
          error: new Error('Request failed'),
          retry,
        }}
      >
        {() => <span>Loaded</span>}
      </ViewStateRenderer>,
    );
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();

    rerender(
      <ViewStateRenderer state={{ status: 'ready', data: 'Done' }}>
        {(val) => <span>{val}</span>}
      </ViewStateRenderer>,
    );
    expect(screen.getByText('Done')).toBeTruthy();
  });
});
