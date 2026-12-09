import { navigate } from '../router.jsx';

/** Change page without adding a history entry, so Back does not bounce. */
export const redirect = (to: string) => navigate(to, { replace: true });

/**
 * Where to go after signing in: the home page, unless another protected page was
 * requested. Only internal paths are allowed.
 */
export const safeNext = (next: string | null) =>
  next && next !== '/account' && /^\/(?!\/)[A-Za-z0-9\-/_]*$/.test(next) ? next : '/';
