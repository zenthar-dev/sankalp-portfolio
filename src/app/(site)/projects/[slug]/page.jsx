import { notFound } from 'next/navigation';
import { getProjectBySlug, getAllProjectSlugs } from '@/content/projects';

export function generateStaticParams() {
  return getAllProjectSlugs();
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const project = getProjectBySlug(slug);
  if (!project) return { title: 'Project Not Found' };
  return { title: project.title };
}

export default async function ProjectDetailPage({ params }) {
  const { slug } = await params;
  const project = getProjectBySlug(slug);

  if (!project) {
    notFound();
  }

  return (
    <main>
      <h1>{project.title}</h1>
      <p>{project.summary}</p>
      <p>
        <strong>Tags:</strong> {project.tags.join(', ')}
      </p>
      {project.links.live && (
        <p>
          <a href={project.links.live} target="_blank" rel="noopener noreferrer">
            Live Demo
          </a>
        </p>
      )}
      {project.links.github && (
        <p>
          <a href={project.links.github} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
        </p>
      )}
    </main>
  );
}
