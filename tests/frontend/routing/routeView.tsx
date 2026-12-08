import { cleanup, render } from '@testing-library/react';
import type { RouteConfigEntry } from '@react-router/dev/routes';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { afterEach, beforeEach, vi } from 'vitest';
import Root from '../../../frontend/app/root';
import routeConfig from '../../../frontend/app/routes';
import { store } from '../../../frontend/app/shared/store';
import { setSession } from '../../../frontend/app/shared/store/auth/authSlice';

const modules = import.meta.glob<{ default: React.ComponentType }>(
  [
    '../../../frontend/app/routes/*.tsx',
    '../../../frontend/app/pages/*/*.tsx',
    '../../../frontend/app/components/AppShell/AppShell.tsx',
  ],
  { eager: true },
);

function toRoute(entry: RouteConfigEntry): RouteObject {
  const Component = modules[`../../../frontend/app/${entry.file}`].default;
  if (entry.index) return { index: true, Component };
  return { path: entry.path, Component, children: entry.children?.map(toRoute) };
}

export async function openPage(path: string) {
  const router = createMemoryRouter(
    [{ Component: Root, children: (await routeConfig).map(toRoute) }],
    {
      initialEntries: [path],
    },
  );
  render(<RouterProvider router={router} />);
  return router;
}

export function setupRouteTests() {
  beforeEach(() => {
    store.dispatch(setSession(null));
    vi.stubGlobal('ym', vi.fn());
  });

  afterEach(() => {
    cleanup();
    document.getElementById('affecta-metrica')?.remove();
    vi.unstubAllGlobals();
  });
}
