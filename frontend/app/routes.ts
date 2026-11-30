import { type RouteConfig, index, layout, route } from '@react-router/dev/routes';

export default [
  route('login', 'pages/Auth/Auth.tsx'),
  layout('routes/ProtectedRoute.tsx', [
    layout('components/AppShell/AppShell.tsx', [
      index('routes/RootRedirect.tsx'),
      route('diary', 'pages/Diary/Diary.tsx'),
      route('analytics', 'pages/Stats/Stats.tsx'),
    ]),
  ]),
] satisfies RouteConfig;
