/**
 * API Route: POST /api/contact
 *
 * STUB ONLY — not yet implemented.
 * Returns 501 Not Implemented until a provider (Resend, Formspree, etc.) is chosen
 * and CONTACT_FORM_PROVIDER_KEY is configured.
 *
 * When implementing:
 * 1. Choose a provider and add its SDK (ask first — no unilateral installs).
 * 2. Validate the request body (name, email, message).
 * 3. Rate-limit by IP or email.
 * 4. Send the email / trigger the webhook.
 */

export async function POST() {
  return Response.json(
    {
      error: 'Not Implemented',
      message:
        'The contact form endpoint is not yet wired up. Check back soon.',
    },
    { status: 501 },
  );
}
