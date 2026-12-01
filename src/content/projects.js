/**
 * Content: Projects
 *
 * Single source of truth for all project data.
 * Edit here; pages pull from this array.
 * When switching to a CMS, replace this file's exports with API calls.
 *
 * Shape: { slug, title, summary, tags, coverImage, links }
 */

export const projects = [
  {
    slug: 'web-crawler-viz',
    title: 'Web Crawler Visualizer',
    summary:
      'An interactive visualizer that crawls a URL graph and renders the link network in real time. Built to explore graph algorithms and canvas rendering.',
    tags: ['JavaScript', 'Canvas API', 'Graph Algorithms'],
    coverImage: '/images/projects/web-crawler-viz-cover.webp', // placeholder path
    links: {
      live: '',
      github: 'https://github.com/your-handle/web-crawler-viz',
    },
  },
  {
    slug: 'comic-panel-generator',
    title: 'Comic Panel Generator',
    summary:
      'A tool that takes a text script and lays it out as comic-book panels with configurable grids, speech bubbles, and halftone filters.',
    tags: ['React', 'CSS Grid', 'Canvas API'],
    coverImage: '/images/projects/comic-panel-generator-cover.webp', // placeholder path
    links: {
      live: '',
      github: 'https://github.com/your-handle/comic-panel-generator',
    },
  },
];

/**
 * Helper: look up a single project by slug.
 * Returns undefined if not found — pages should handle the missing case.
 */
export function getProjectBySlug(slug) {
  return projects.find((p) => p.slug === slug);
}

/**
 * Helper: return all slugs (used by generateStaticParams).
 */
export function getAllProjectSlugs() {
  return projects.map((p) => ({ slug: p.slug }));
}
