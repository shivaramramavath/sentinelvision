import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import DashboardHomePage from '@/app/(dashboard)/page';

describe('Home page', () => {
  it('renders product name and empty state description', () => {
    render(<DashboardHomePage />);
    expect(screen.getByRole('heading', { name: 'SentinelVision' })).toBeDefined();
    expect(screen.getByText('Available after phase 47')).toBeDefined();
  });
});
