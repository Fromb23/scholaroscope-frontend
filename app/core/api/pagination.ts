import { apiClient } from './client';

export function apiRelativePathFromTrustedNext(next: string): string {
  const base = new URL(
    String(apiClient.defaults.baseURL ?? ''),
    'http://localhost',
  );
  const nextUrl = new URL(next, base);

  if (nextUrl.origin !== base.origin) {
    throw new Error('Refusing to follow an external pagination URL.');
  }

  const basePath = base.pathname.replace(/\/$/, '');
  if (basePath && !nextUrl.pathname.startsWith(`${basePath}/`)) {
    throw new Error('Refusing to follow a pagination URL outside the API base path.');
  }

  const apiPath = basePath
    ? nextUrl.pathname.slice(basePath.length)
    : nextUrl.pathname;
  return `${apiPath || '/'}${nextUrl.search}`;
}

