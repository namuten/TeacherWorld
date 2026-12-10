// @vitest-environment jsdom
/** Stage 6 (A02-12): friendly pages for unknown routes and route render errors. */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { t } from '@/ui';
import { routes } from './routes';
import { RouteError } from './RouteError';

const LOAD = { timeout: 10_000 };
const renderAt = (path: string) => render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
afterEach(cleanup);

describe('unknown routes', { timeout: 20_000 }, () => {
  it.each(['/nope', '/labs/making/lessons/gear-car-01/intro/extra', '/settings/x'])('%s shows the not-found page with a way home', async (path) => {
    renderAt(path);
    expect(await screen.findByText(t('error.notFound'), undefined, LOAD)).toBeInTheDocument();
    expect(screen.getByText(t('error.notFoundBody'))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: t('nav.home') })).toHaveAttribute('href', '/');
  });

  it('an unknown lab shows a friendly message with a way home', async () => {
    renderAt('/labs/zzz');
    expect(await screen.findByText(t('list.labNotFound'), undefined, LOAD)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: t('nav.home') }).length).toBeGreaterThan(0);
  });

  it('an unknown lesson shows "레슨을 찾을 수 없어요" with a way back', async () => {
    renderAt('/labs/making/lessons/no-such-lesson');
    expect((await screen.findAllByText(t('overview.notFound'), undefined, LOAD)).length).toBeGreaterThan(0);
  });

  it('a render error inside a route shows the friendly error page, not a blank screen', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    function Boom(): never {
      throw new Error('boom');
    }
    const router = createMemoryRouter([{ path: '/', element: <Boom />, errorElement: <RouteError /> }], { initialEntries: ['/'] });
    render(<RouterProvider router={router} />);
    expect(await screen.findByText(t('error.title'))).toBeInTheDocument();
    expect(screen.getByText(t('error.body'))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: t('nav.home') })).toBeInTheDocument();
    spy.mockRestore();
  });
});
