'use client';

import { useActionState, useEffect, useRef, useState, type ChangeEvent } from 'react';
import Link from 'next/link';
import { saveProfile, type ProfileState } from './actions';
import type { ProfileValues } from './profile-data';

const disciplines = ['Design','Media','Content Creation','Technology','Music and Arts','Creative Business','Other'];
const levels = ['Beginner','Intermediate','Experienced'];
const input = 'mt-2 w-full min-w-0 rounded-xl border border-[#D1DDD3] bg-white px-4 py-3 text-base text-[#10271C] outline-none focus:border-[#187C49] focus:ring-2 focus:ring-[#187C49]/20 disabled:opacity-60';

export default function ProfileForm({ initialValues, email, available }: { initialValues: ProfileValues; email: string; available: boolean }) {
  const initial: ProfileState = { status: 'idle', message: '', values: initialValues };
  const [state, action, pending] = useActionState(saveProfile, initial, '/member/profile');
  const [draft, setDraft] = useState(state.values);
  const feedback = useRef<HTMLDivElement>(null);
  const field = (name: keyof ProfileValues) => ({
    name, value: draft[name], onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setDraft(previous => ({ ...previous, [name]: event.target.value })),
  });
  useEffect(() => { if (state.status !== 'idle') feedback.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, [state]);
  return <form action={action} aria-busy={pending} className="space-y-6">
    {!available && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">The profile service is temporarily unavailable. Your original application is safe. Try again later.</div>}
    <fieldset disabled={!available || pending} className="min-w-0 space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-semibold">Display name<input {...field('display_name')} autoComplete="name" required minLength={2} maxLength={120} className={input} /></label>
        <label className="block text-sm font-semibold">Account email<input type="email" value={email} readOnly className={input + ' bg-[#F4F6F2]'} /><span className="mt-1 block text-xs font-normal text-[#526657]">Your sign-in email cannot be changed here.</span></label>
        <label className="block text-sm font-semibold">Location<input {...field('location')} required minLength={2} maxLength={150} className={input} placeholder="City, state or country" /></label>
        <label className="block text-sm font-semibold">Phone number (optional)<input {...field('phone')} type="tel" autoComplete="tel" maxLength={40} className={input} /></label>
        <label className="block text-sm font-semibold">Creative discipline<select {...field('creative_discipline')} required className={input}>{disciplines.map(x => <option key={x} value={x}>{x}</option>)}</select></label>
        <label className="block text-sm font-semibold">Experience level<select {...field('experience_level')} required className={input}>{levels.map(x => <option key={x} value={x}>{x}</option>)}</select></label>
        <label className="block text-sm font-semibold">Instagram username (optional)<input {...field('instagram_username')} maxLength={100} className={input} placeholder="@yourname" /></label>
        <label className="block text-sm font-semibold">Portfolio link (optional)<input {...field('portfolio_url')} type="url" maxLength={500} className={input} placeholder="https://..." /></label>
      </div>
      <label className="block text-sm font-semibold">About me (optional)<textarea {...field('bio')} rows={5} maxLength={600} className={input + ' resize-y'} placeholder="Tell us about your creative work, interests and goals." /><span className="mt-1 block text-right text-xs font-normal text-[#526657]">{draft.bio.length}/600</span></label>
    </fieldset>
    {state.message && <div ref={feedback} role={state.status === 'error' ? 'alert' : 'status'} className={'rounded-xl border p-4 text-sm leading-6 ' + (state.status === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-green-200 bg-green-50 text-[#14663B]')}>{state.message}</div>}
    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end"><Link href="/member" className="rounded-full border border-[#D1DDD3] px-6 py-3 text-center text-sm font-bold hover:bg-[#EFF3ED]">Back to dashboard</Link><button type="submit" disabled={!available || pending} className="rounded-full bg-[#F5B900] px-7 py-3.5 text-sm font-bold text-[#081D14] hover:bg-[#FFD34D] disabled:cursor-not-allowed disabled:opacity-60">{pending ? 'Saving profile…' : 'Save profile'}</button></div>
  </form>;
}
