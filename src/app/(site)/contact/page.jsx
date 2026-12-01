import { socials } from '@/content/socials';

export const metadata = {
  title: 'Contact',
};

export default function ContactPage() {
  return (
    <main>
      <h1>Contact</h1>
      <p>The contact form is not yet implemented. Reach me through:</p>
      <ul>
        {socials.map((social) => (
          <li key={social.platform}>
            <a href={social.url} target="_blank" rel="noopener noreferrer">
              {social.platform} — {social.handle}
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
