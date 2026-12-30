import { headers } from 'next/headers';

function safeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function getOwnerHeaderName(): string {
  return (process.env.OWNER_STUDIO_HEADER || 'x-dumont-owner').trim().toLowerCase();
}

export async function isOwnerRequest(): Promise<boolean> {
  const secret = process.env.OWNER_STUDIO_SECRET;
  if (!secret) return false; // Fail closed when env var is missing

  const hdrs = await headers();
  const supplied = hdrs.get(getOwnerHeaderName());
  if (!supplied) return false;

  return safeEquals(supplied, secret);
}

export function isAboutPagePublic(): boolean {
  return process.env.ENABLE_ABOUT_PAGE === 'true';
}
