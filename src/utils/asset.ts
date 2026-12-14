/**
 * Public-asset URL that works both at a domain root and under a sub-path
 * (e.g. GitHub Pages project sites: username.github.io/repo-name/).
 */
export const asset = (path: string): string =>
  `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;
