import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Home from '@/app/page';

describe('Home page', () => {
  it('renders product name and setup message', () => {
    render(<Home />);
    expect(screen.getByRole('heading', { name: 'SentinelVision' })).toBeDefined();
    expect(screen.getByText('Setting up')).toBeDefined();
  });
});
