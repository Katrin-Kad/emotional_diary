import { matchPath } from 'react-router';

const protectedPaths = ['/diary', '/analytics', '/profile'];

export function nextPageSearch(destination: string): string {
  return '?next=/' + encodeURIComponent(destination.slice(1));
}

export function readNextPage(search: string): string | null {
  const target = new URLSearchParams(search).get('next');
  if (!target) return null;

  const pathname = target.split(/[?#]/, 1)[0];
  return protectedPaths.some((path) => matchPath(path, pathname)) ? target : null;
}
