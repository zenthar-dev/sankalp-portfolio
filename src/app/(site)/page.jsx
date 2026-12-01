import { about } from '@/content/about';
import { socials } from '@/content/socials';
import { projects } from '@/content/projects';

export default function HomePage() {
  return (
    <main>
      <h1>{about.name}</h1>
      <p>{about.tagline}</p>
      <p>
        {projects.length} projects · {socials.length} social links
      </p>
      <p>
        <em>Intro experience coming soon.</em>
      </p>
    </main>
  );
}
