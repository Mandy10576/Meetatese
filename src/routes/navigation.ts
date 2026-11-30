/** Change page without adding a history entry, so Back does not bounce. */
export const redirect = (to: string) => window.location.replace(`#${to}`);

/** Only allow internal paths as a post-login destination. */
export const safeNext = (next: string | null) =>
  next && /^\/(?!\/)[A-Za-z0-9\-/_]*$/.test(next) ? next : '/account';
