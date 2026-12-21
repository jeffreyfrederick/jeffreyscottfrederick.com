/**
 * Site-wide configuration. Every external destination lives here so it can be
 * filled in once.
 *
 * Values set to `null` have not been provided yet. Links that depend on them
 * render with a `#` placeholder (see `linkTo`) and are reported during the
 * build, so nothing ships pointing at a guessed URL.
 */
export const site = {
  name: 'Jeffrey Scott Frederick',
  tagline: 'Software & Design',
  /** Hero meta line under the name. */
  role: '[Software Engineer] · [Lake Saint Louis, MO]',
  description:
    'Jeffrey Scott Frederick designs and engineers free, open source software.',
  email: 'hello@jeffreyscottfrederick.com',

  /** Production origin, e.g. "https://example.com". Enables canonical URLs and the sitemap. */
  url: 'https://jeffreyscottfrederick.com' as string | null,
  /** GitHub profile URL. */
  github: 'https://github.com/jeffreyfrederick' as string | null,
  /** Sponsor / donation page URL (public GoFundMe page). Every Support Me link
   *  uses it, in a new tab. */
  support: 'https://www.gofundme.com/f/keeping-my-home-with-a-terminal-brain-tumor' as string | null,
} as const;

export type NavItem = { label: string; href: string; section?: 'home' | 'projects' | 'articles' };

/**
 * Primary navigation. Projects and Articles go to their full listing pages.
 * Contact and Support Me are rendered separately as chips in the header (see
 * SiteHeader.astro).
 */
export const nav: NavItem[] = [
  { label: 'Home', href: '/', section: 'home' },
  { label: 'Projects', href: '/projects/', section: 'projects' },
  { label: 'Articles', href: '/articles/', section: 'articles' },
];

const reported = new Set<string>();

/**
 * Resolve a possibly-missing destination. Missing values fall back to `#` and
 * are logged once at build time so placeholders are easy to find.
 */
export function linkTo(url: string | null | undefined, name: string): string {
  if (url) return url;
  if (!reported.has(name)) {
    reported.add(name);
    console.warn(`[site] Placeholder link: no URL configured for "${name}".`);
  }
  return '#';
}
