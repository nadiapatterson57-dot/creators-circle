'use client';

import { useRef, useState, type ChangeEvent } from 'react';

const endpoint = '/member/profile/avatar';
const MAX = 2 * 1024 * 1024;

function getInitials(name: string) {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => part.slice(0, 1).toUpperCase()).join('') || 'CC';
}

export default function ProfileAvatar({ name, editable = false, disabled = false }: { name: string; editable?: boolean; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState<string | null>(endpoint);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);

  async function change(file?: File) {
    if (busy || disabled) return;
    if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > MAX || file.size === 0)) {
      setFailed(true); setMessage('Choose a JPEG, PNG or WebP photo of 2 MB or less.'); return;
    }
    setBusy(true); setMessage(''); setFailed(false);
    try {
      const response = await fetch(endpoint, file ? { method: 'POST', body: file, headers: { 'Content-Type': file.type } } : { method: 'DELETE' });
      const result = await response.json() as { message?: string };
      if (!response.ok) throw new Error(result.message || 'Unable to update your photo.');
      setLoaded(false);
      setSrc(file ? endpoint + '?v=' + Date.now() : null);
      setMessage(result.message || 'Photo updated.');
    } catch (error) {
      setFailed(true); setMessage(error instanceof Error ? error.message : 'Unable to update your photo.');
    } finally { setBusy(false); }
  }

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void change(file);
  }

  return <div className="min-w-0">
    <div className="flex flex-wrap items-end gap-3">
      <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-[#103D28] text-3xl font-bold text-[#F5B900] shadow-sm sm:h-28 sm:w-28">
        <span aria-hidden={loaded}>{getInitials(name)}</span>
        {src && /* Private, authenticated image; bypass Next image optimization. */ <img key={src} src={src} alt={name + ' profile photo'} className={'absolute inset-0 h-full w-full object-cover ' + (loaded ? 'opacity-100' : 'opacity-0')} onLoad={() => setLoaded(true)} onError={() => { setLoaded(false); setSrc(null); }} />}
      </div>
      {editable && <div className="flex flex-wrap gap-2 pb-1">
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={choose} disabled={disabled || busy} aria-label="Choose profile photo" />
        <button type="button" disabled={disabled || busy} onClick={() => input.current?.click()} className="rounded-xl border border-[#D5E0D6] bg-white px-4 py-2.5 text-xs font-bold text-[#14663B] disabled:opacity-50">{busy ? 'Updating…' : loaded ? 'Change photo' : 'Upload photo'}</button>
        {loaded && <button type="button" disabled={disabled || busy} onClick={() => { if (window.confirm('Remove your profile photo?')) void change(); }} className="rounded-xl border border-[#D5E0D6] bg-white px-4 py-2.5 text-xs font-semibold text-[#526657] disabled:opacity-50">Remove</button>}
      </div>}
    </div>
    {editable && <><p className="mt-2 text-xs text-[#526657]">JPG, PNG or WebP · Max 2 MB · Saves separately</p>{message && <p role={failed ? 'alert' : 'status'} className={'mt-2 text-xs font-medium ' + (failed ? 'text-red-700' : 'text-[#14663B]')}>{message}</p>}</>}
  </div>;
}
