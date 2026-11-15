import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import DemoApp from './DemoApp';
import { resetDemo } from './seed';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('loads the real app with sample data, navigates its tabs, and displays a reminder', async () => {
  resetDemo();
  localStorage.setItem('digimed-demo:language', 'en');
  const { container } = render(<DemoApp />);
  await waitFor(() => expect(screen.getAllByText(/Bisoprolol/).length).toBeGreaterThan(0));
  const nav = container.querySelector('nav')!;
  fireEvent.click(nav.querySelectorAll('button')[0]);
  await waitFor(() => expect(screen.getAllByText(/Atorvastatin/).length).toBeGreaterThan(0));
  fireEvent.click(nav.querySelectorAll('button')[2]);
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Settings' })).toBeTruthy());
  expect(screen.getAllByText(/Quartalscheck/).length).toBeGreaterThan(0);
  fireEvent.click(screen.getByText('Preview reminder'));
  await waitFor(() => expect(screen.getByRole('status').textContent).toContain('SIMULATED REMINDER'), { timeout: 4000 });
  fireEvent.click(screen.getByLabelText('Dismiss reminder'));
  expect(screen.queryByRole('status')).toBeNull();
  vi.spyOn(window, 'confirm').mockReturnValue(false);
  fireEvent.click(screen.getByText('Reset demo'));
  expect(window.confirm).toHaveBeenCalled();
});
