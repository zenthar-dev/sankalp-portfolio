import { about } from '@/content/about';

export const metadata = {
  title: 'About',
};

export default function AboutPage() {
  return (
    <main>
      <h1>About {about.name}</h1>
      <p>{about.tagline}</p>
      <p>{about.bio}</p>
      <p>
        <strong>Location:</strong> {about.location}
      </p>
      <p>
        <strong>Available for work:</strong> {about.availableForWork ? 'Yes' : 'No'}
      </p>
      <ul>
        {about.skills.map((skill) => (
          <li key={skill}>{skill}</li>
        ))}
      </ul>
    </main>
  );
}
