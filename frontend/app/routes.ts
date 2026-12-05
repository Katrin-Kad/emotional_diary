import { type RouteConfig, index, layout, route } from '@react-router/dev/routes';

const placeholder = 'routes/PlaceholderPage.tsx';

export default [
  layout('routes/SessionLayout.tsx', [
    index('routes/Home.tsx'),
    layout('routes/RequireAuth.tsx', [
      layout('components/AppShell/AppShell.tsx', [
        route('diary', 'pages/Diary/Diary.tsx'),
        route('analytics', 'pages/Stats/Stats.tsx'),
        route('profile', placeholder, { id: 'profile' }),
      ]),
    ]),
  ]),
  route('articles', placeholder, { id: 'articles' }),
  route('articles/:slug', placeholder, { id: 'article' }),
  route('psy', placeholder, { id: 'psy' }),
  route('login', 'pages/Auth/Auth.tsx', { id: 'login' }),
  route('signup', 'pages/Auth/Auth.tsx', { id: 'signup' }),
  route('privacy', placeholder, { id: 'privacy' }),
  route('consent', placeholder, { id: 'consent' }),
  route('terms', placeholder, { id: 'terms' }),
  route('*', placeholder, { id: 'not-found' }),
] satisfies RouteConfig;
