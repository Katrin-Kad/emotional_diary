import { type RouteConfig, index, layout, route } from '@react-router/dev/routes';

const placeholder = 'routes/PlaceholderPage.tsx';

export default [
  ...(process.env.NODE_ENV === 'development' ? [route('dev/ui', 'routes/UiGallery.tsx')] : []),
  layout('routes/SessionLayout.tsx', [
    layout('components/AppShell/AppShell.tsx', [
      index('routes/Home.tsx'),
      layout('routes/RequireAuth.tsx', [
        route('diary', 'pages/Diary/Diary.tsx', [
          route('history', 'pages/Diary/DiaryHistory.tsx'),
          route('entries/:entryId', 'pages/Diary/DiaryEntryRoute.tsx'),
        ]),
        route('analytics', 'pages/Stats/Stats.tsx'),
        route('profile', 'pages/Profile/Profile.tsx'),
      ]),
      route('articles', placeholder, { id: 'articles' }),
      route('articles/:slug', placeholder, { id: 'article' }),
      route('psy', placeholder, { id: 'psy' }),
      route('about', placeholder, { id: 'about' }),
      route('contacts', placeholder, { id: 'contacts' }),
      route('login', 'pages/Auth/Auth.tsx', { id: 'login' }),
      route('signup', 'pages/Auth/Auth.tsx', { id: 'signup' }),
      route('privacy', placeholder, { id: 'privacy' }),
      route('consent', placeholder, { id: 'consent' }),
      route('terms', placeholder, { id: 'terms' }),
      route('*', placeholder, { id: 'not-found' }),
    ]),
  ]),
] satisfies RouteConfig;
