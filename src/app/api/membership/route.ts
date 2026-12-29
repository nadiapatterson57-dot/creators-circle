import { NextRequest, NextResponse } from 'next/server';
import { allowed, submitMembership } from './submit';

export const runtime = 'nodejs';

const LIMIT = 16_384;

function reply(status: number, message: string, ok = false) {
  return NextResponse.json({ ok, message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function readBody(req: NextRequest): Promise<unknown> {
  const length = req.headers.get('content-length');
  if (length && Number(length) > LIMIT) throw new Error('too-large');
  if (!req.body) throw new Error('invalid');
  const reader = req.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let raw = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > LIMIT) { await reader.cancel(); throw new Error('too-large'); }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
    return JSON.parse(raw);
  } finally { reader.releaseLock(); }
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (origin && origin !== req.nextUrl.origin) return reply(403, 'This request is not allowed.');
  if (!req.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return reply(415, 'Invalid submission format.');
  if (!allowed(req.headers)) return reply(429, 'Too many attempts. Please wait a few minutes before trying again.');

  let parsed: unknown;
  try { parsed = await readBody(req); }
  catch (error) {
    return error instanceof Error && error.message === 'too-large' ? reply(413, 'Your application is too large.') : reply(400, 'Invalid application. Please check your details.');
  }
  const result = await submitMembership(parsed);
  return reply(result.status, result.message, result.ok);
}
