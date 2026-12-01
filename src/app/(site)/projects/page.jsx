import Link from 'next/link';
import { projects } from '@/content/projects';

export const metadata = {
  title: 'Projects',
};

export default function ProjectsPage() {
  return (
    <main>
      <h1>Projects</h1>
      <p>A collection of things I&apos;ve built, broken, and rebuilt.</p>
      <ul>
        {projects.map((project) => (
          <li key={project.slug}>
            <Link href={`/projects/${project.slug}`}>
              <strong>{project.title}</strong>
            </Link>
            <p>{project.summary}</p>
            <p>{project.tags.join(', ')}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
