/**
 * Site Visibility Configuration
 * Toggle IS_SITE_HIDDEN (or set VITE_SITE_HIDDEN=false) to restore the website.
 */

const rawEnvHidden =
  typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.VITE_SITE_HIDDEN
    : undefined;

/**
 * Set to `true` to temporarily hide the website behind a standard 404 page.
 * Change to `false` when you want to reopen the website.
 */
export const IS_SITE_HIDDEN: boolean =
  rawEnvHidden === 'true'
    ? true
    : rawEnvHidden === 'false'
      ? false
      : false;
