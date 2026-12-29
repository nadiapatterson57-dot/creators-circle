import { NextResponse } from 'next/server';
import sharp from 'sharp';
import { getMember } from '../../member-auth';
import { profileClient } from '../profile-data';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BUCKET = 'cc-member-avatars';
const MAX = 2 * 1024 * 1024;
const types = ['image/jpeg', 'image/png', 'image/webp'];
const headers = { 'Cache-Control': 'private, no-store, max-age=0', 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin', 'Vary': 'Cookie' };
const reply = (message: string, status: number) => NextResponse.json({ message }, { status, headers });

function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  try {
    if (!origin || !host || origin === 'null') return false;
    const url = new URL(origin);
    return url.host === host && (url.protocol === 'https:' || (process.env.NODE_ENV !== 'production' && url.protocol === 'http:'));
  } catch { return false; }
}

async function readLimited(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    return bytes ? Buffer.concat(chunks, bytes) : null;
  } finally { reader.releaseLock(); }
}

function objectPath(member: NonNullable<Awaited<ReturnType<typeof getMember>>>) {
  return member.auth_user_id + '/' + member.id + '/avatar.webp';
}

export async function GET() {
  const member = await getMember();
  if (!member) return reply('Sign in to view your photo.', 401);
  try {
    const { data, error } = await profileClient().storage.from(BUCKET).download(objectPath(member));
    if (error || !data) return reply('No photo available.', 404);
    if (data.size > MAX || data.type !== 'image/webp') return reply('No photo available.', 404);
    return new Response(await data.arrayBuffer(), { headers: { ...headers, 'Content-Type': 'image/webp', 'Content-Disposition': 'inline' } });
  } catch { return reply('Photo unavailable.', 503); }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply('Request not allowed.', 403);
  const member = await getMember();
  if (!member) return reply('Sign in again before uploading.', 401);
  const type = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!types.includes(type)) return reply('Choose a JPEG, PNG or WebP image.', 415);
  if (Number(request.headers.get('content-length') || 0) > MAX) return reply('Choose a photo under 2 MB.', 413);
  let image: Buffer;
  try {
    const input = await readLimited(request);
    if (!input) return reply('Choose a non-empty photo of 2 MB or less.', 413);
    const decoder = sharp(input, { limitInputPixels: 25_000_000, failOn: 'error', animated: false });
    const meta = await decoder.metadata();
    if (!meta.format || !['jpeg','png','webp'].includes(meta.format) || 'image/' + meta.format !== type || !meta.width || !meta.height || meta.width * meta.height > 25_000_000 || (meta.pages ?? 1) > 1) return reply('Choose a valid non-animated JPEG, PNG or WebP image, maximum 25 megapixels.', 400);
    // Decode and re-encode, removing EXIF/location data and untrusted original content.
    image = await decoder.rotate().resize(512, 512, { fit: 'cover', position: 'centre' }).webp({ quality: 85 }).toBuffer();
  } catch { return reply('This photo could not be processed. Try a smaller JPEG, PNG or WebP image.', 400); }
  try {
    const { error } = await profileClient().storage.from(BUCKET).upload(objectPath(member), image, { contentType: 'image/webp', upsert: true, cacheControl: '0' });
    if (error) return reply('Photo upload is unavailable. Please try again or contact the team.', 503);
    return reply('Your profile photo has been updated.', 200);
  } catch { return reply('Photo upload failed. Please try again.', 503); }
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return reply('Request not allowed.', 403);
  const member = await getMember();
  if (!member) return reply('Sign in again before removing your photo.', 401);
  try {
    const { error } = await profileClient().storage.from(BUCKET).remove([objectPath(member)]);
    return error ? reply('Unable to remove your photo. Try again.', 503) : reply('Your profile photo has been removed.', 200);
  } catch { return reply('Unable to remove your photo. Try again.', 503); }
}
