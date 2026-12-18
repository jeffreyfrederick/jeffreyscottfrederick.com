import type { ImageMetadata } from 'astro';
import cartwaveIcon from '../assets/projects/cartwave.svg';
import rowanIcon from '../assets/projects/rowan.svg';
import glazelineIcon from '../assets/projects/glazeline.svg';

export type Platform = 'windows' | 'macos' | 'linux';

export const platformNames: Record<Platform, string> = {
  windows: 'Windows',
  macos: 'macOS',
  linux: 'Linux',
};

export type ProjectStatus = 'in-development' | 'released';

export const statusNames: Record<ProjectStatus, string> = {
  'in-development': 'In development',
  released: 'Released',
};

export type Project = {
  title: string;
  /**
   * URL name. The project's page is /<slug>/, and /projects/<slug> redirects
   * there (see astro.config.mjs). Because the page sits at the top level, the
   * slug must not match another top-level page such as "projects" or "articles".
   */
  slug: string;
  /**
   * The page is its own file, src/pages/<slug>.astro, built with the site's
   * layout, instead of a page in the shared [slug] route (whose pages each
   * have their own design and must not pick up the site's styles).
   */
  ownRoute?: boolean;
  description: string;
  /** App icon without its tile (from the app icon set's "No tile" SVGs). */
  icon?: ImageMetadata;
  /**
   * Empty space at the icon's left edge, as a fraction of its width (measured
   * from the SVG's painted pixels). The icon is pulled left by this much so
   * the artwork lines up with the title.
   */
  iconInset?: number;
  /** External homepage. `null` until provided. Not shown yet. */
  url: string | null;
  /** GitHub repository URL, linked from the project's card. `null` until provided (the link is then a `#` placeholder). */
  repo: string | null;
  /** Operating systems the project runs on, shown as icons. */
  platforms: Platform[];
  /** Languages and libraries, shown as tags. */
  stack: string[];
  year: number;
  status: ProjectStatus;
  tags?: string[];
  featured?: boolean;
};

/** Ordered newest first. */
export const projects: Project[] = [
  {
    title: 'Cartwave',
    slug: 'cartwave',
    icon: cartwaveIcon,
    iconInset: 0.098,
    description:
      'Cartwave is a chiptune workstation with the workflow of a modern DAW. Write music that plays on real 8-bit consoles, or with no limits at all.',
    url: null,
    repo: 'https://github.com/jeffreyfrederick/cartwave',
    platforms: ['windows', 'macos', 'linux'],
    stack: ['Rust'],
    year: 2026,
    status: 'released',
    featured: true,
  },
  {
    title: 'Rowan',
    slug: 'rowan',
    icon: rowanIcon,
    iconInset: 0.041,
    description:
      'Rowan is a fast, quiet PostgreSQL client for Windows. It never freezes on a slow query, and shows you exactly what will change before you commit.',
    url: null,
    repo: 'https://github.com/jeffreyfrederick/rowan',
    platforms: ['windows'],
    stack: ['C++', 'Qt'],
    year: 2026,
    status: 'released',
    featured: true,
  },
  {
    title: 'Glazeline',
    slug: 'glazeline',
    ownRoute: true,
    icon: glazelineIcon,
    iconInset: 0.012,
    description:
      "Glazeline is a broadcast-style ticker and info board for Windows that doesn't stutter. It's free and open source.",
    url: null,
    repo: 'https://github.com/jeffreyfrederick/glazeline',
    platforms: ['windows'],
    stack: ['C++', 'Direct2D', 'DirectWrite'],
    year: 2025,
    status: 'released',
    featured: true,
  },
];

export const featuredProjects = projects.filter((p) => p.featured).slice(0, 3);

/** The project's page on this site. */
export const projectPath = (project: Project) => `/${project.slug}/`;
