import Link from 'next/link';

export default function NotFound() {
  return (
    <main>
      <h1>Project Not Found</h1>
      <p>That project slug doesn&apos;t exist. It may have been moved or deleted.</p>
      <p>
        <Link href="/projects">← Back to all projects</Link>
      </p>
    </main>
  );
}
