'use client';

import { useActionState, useEffect, useRef, useState, type ChangeEvent } from 'react';
import Link from 'next/link';
import { saveProfile, type ProfileState } from './actions';
import type { ProfileValues } from './profile-data';

const disciplines = ['Design','Media','Content Creation','Technology','Music and Arts','Creative Business','Other'];
const levels = ['Beginner','Intermediate','Experienced'];
const input = 'mt-2 w-full min-w-0 rounded-xl border border-[#D9E2D8] bg-white px-4 py-3 text-base text-[#10271C] outline-none focus:border-[#187C49] focus:ring-2 focus:ring-[#187C49]/20 disabled:opacity-60';
const panel = 'rounded-2xl border border-[#DFE6DC] bg-white p-5 sm:p-7';
const tracked: (keyof ProfileValues)[] = ['display_name','location','creative_discipline','experience_level','bio','instagram_username','portfolio_url'];
function initials(name: string) { return name.trim().split(/\s+/).filter(Boolean).slice(0,2).map(part=>part.slice(0,1).toUpperCase()).join('') || 'CC'; }

export default function ProfileForm({ initialValues, email, available }: { initialValues: ProfileValues; email: string; available: boolean }) {
  const initial: ProfileState = { status: 'idle', message: '', values: initialValues };
  const [state, action, pending] = useActionState(saveProfile, initial, '/member/profile');
  const [draft, setDraft] = useState(state.values);
  const feedback = useRef<HTMLDivElement>(null);
  const field = (name: keyof ProfileValues) => ({ name, value: draft[name], onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setDraft(previous => ({ ...previous, [name]: event.target.value })) });
  const complete = tracked.filter(key => draft[key].trim()).length;
  const percent = Math.round(complete / tracked.length * 100);
  const saved = state.status === 'success' ? state.values : initialValues;
  const dirty = (Object.keys(draft) as (keyof ProfileValues)[]).some(key => draft[key].trim() !== saved[key].trim());
  useEffect(() => { if (state.status !== 'idle') feedback.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, [state]);
  return <form action={action} aria-busy={pending} className="space-y-5">
    {!available && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">The profile service is temporarily unavailable. Your original application is safe. Try again later.</div>}
    <section aria-label="Live profile preview" className="overflow-hidden rounded-2xl border border-[#DDE6DC] bg-white shadow-sm">
      <div className="relative h-28 overflow-hidden bg-gradient-to-r from-[#081D14] via-[#123D2A] to-[#14663B] sm:h-40"><div aria-hidden="true" className="absolute -right-6 -top-20 h-64 w-64 rounded-full border-[28px] border-[#F5B900]/20"/><div aria-hidden="true" className="absolute -right-20 -top-28 h-80 w-80 rounded-full border-[2px] border-white/20"/><span className="absolute bottom-4 right-5 text-xs font-semibold tracking-wide text-white/80">CREATE. CONNECT. GROW.</span></div>
      <div className="relative px-5 pb-6 sm:px-8"><div className="-mt-10 mb-3 flex flex-wrap items-end justify-between gap-3"><div aria-hidden="true" className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-4 border-white bg-[#103D28] text-2xl font-bold text-[#F5B900] shadow-sm sm:h-24 sm:w-24 sm:text-3xl">{initials(draft.display_name)}</div><span className="rounded-full bg-[#E8F5EC] px-3 py-1.5 text-xs font-semibold text-[#14663B]">✓ Approved member</span></div><h2 className="break-words text-2xl font-bold tracking-tight sm:text-3xl">{draft.display_name.trim() || 'Your name'}</h2><p className="mt-1 break-words text-sm font-medium text-[#526657]">{draft.creative_discipline || 'Creative discipline'} · {draft.experience_level || 'Experience level'}</p><p className="mt-2 break-words text-sm text-[#526657]">{draft.location || 'Location not added'}</p>{draft.bio.trim() && <p className="mt-4 max-w-[65ch] whitespace-pre-wrap break-words text-sm leading-6 text-[#354B3E]">{draft.bio}</p>}</div>
    </section>
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <fieldset disabled={!available || pending} className="min-w-0 space-y-5">
        <section className={panel}><h2 className="text-xl font-bold">Personal information</h2><p className="mt-1 text-sm text-[#526657]">Your identity and private contact details.</p><div className="mt-5 grid gap-5 sm:grid-cols-2">
          <label className="block text-sm font-semibold">Display name<input {...field('display_name')} autoComplete="name" required minLength={2} maxLength={120} className={input}/></label>
          <label className="block text-sm font-semibold">Location<input {...field('location')} required minLength={2} maxLength={150} className={input} placeholder="City, state or country"/></label>
          <label className="block text-sm font-semibold">Account email<input type="email" value={email} readOnly className={input+' !bg-[#F2F5F0]'} /><span className="mt-1 block text-xs font-normal text-[#526657]">Sign-in email · read only</span></label>
          <label className="block text-sm font-semibold">Phone number (optional)<input {...field('phone')} type="tel" autoComplete="tel" maxLength={40} className={input}/></label>
        </div></section>
        <section className={panel}><h2 className="text-xl font-bold">Creative identity</h2><p className="mt-1 text-sm text-[#526657]">Tell the community what you do.</p><div className="mt-5 grid gap-5 sm:grid-cols-2">
          <label className="block text-sm font-semibold">Creative discipline<select {...field('creative_discipline')} required className={input}>{disciplines.map(x=><option key={x} value={x}>{x}</option>)}</select></label>
          <label className="block text-sm font-semibold">Experience level<select {...field('experience_level')} required className={input}>{levels.map(x=><option key={x} value={x}>{x}</option>)}</select></label>
          <label className="block text-sm font-semibold sm:col-span-2">About me (optional)<textarea {...field('bio')} rows={4} maxLength={600} className={input+' resize-y'} placeholder="Tell us about your creative work, interests and goals."/><span className="mt-1 block text-right text-xs font-normal text-[#526657]">{draft.bio.length}/600</span></label>
        </div></section>
        <section className={panel}><h2 className="text-xl font-bold">Social links & portfolio</h2><p className="mt-1 text-sm text-[#526657]">Help other creators discover your work.</p><div className="mt-5 grid gap-5 sm:grid-cols-2">
          <label className="block text-sm font-semibold">Instagram username (optional)<input {...field('instagram_username')} maxLength={100} className={input} placeholder="@yourname"/></label>
          <label className="block text-sm font-semibold">Portfolio link (optional)<input {...field('portfolio_url')} type="url" maxLength={500} className={input} placeholder="https://..."/></label>
        </div></section>
      </fieldset>
      <aside className="space-y-5"><section className={panel}><h2 className="text-lg font-bold">Profile completeness</h2><div className="mt-4 flex items-center justify-between"><span className="text-3xl font-bold text-[#14663B]">{percent}%</span><span className="text-xs text-[#526657]">{complete}/{tracked.length} fields</span></div><div role="progressbar" aria-label="Profile completeness" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="mt-3 h-2 overflow-hidden rounded-full bg-[#E5EBE3]"><div className="h-full rounded-full bg-[#14663B] transition-all" style={{width: `${percent}%`}}/></div><p className="mt-3 text-sm leading-6 text-[#526657]">{percent===100?'Your creative profile is complete.':'Add your bio and creative links to round out your profile. Optional fields can be left blank.'}</p></section>
      <section className={panel}><h2 className="text-lg font-bold">Privacy & visibility</h2><p className="mt-2 text-sm leading-6 text-[#526657]">Your account email and phone number stay private in the member directory. The creative fields listed in directory settings are shared with approved members only if you opt in. Your original application stays unchanged.</p><Link href="/member/directory" className="mt-4 inline-flex text-sm font-bold text-[#14663B] hover:underline">Manage directory visibility →</Link><p><Link href="/privacy-policy" className="mt-3 inline-flex text-sm text-[#526657] hover:underline">Privacy policy</Link></p></section></aside>
    </div>
    {state.message && <div ref={feedback} role={state.status==='error'?'alert':'status'} className={'rounded-xl border p-4 text-sm leading-6 '+(state.status==='error'?'border-red-200 bg-red-50 text-red-800':'border-green-200 bg-green-50 text-[#14663B]')}>{state.message}</div>}
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFE6DC] bg-white p-4 sm:px-6"><p className="text-sm text-[#526657]">{pending?'Saving your changes…':dirty?'You have unsaved changes.':'Your profile is up to date.'}</p><div className="flex flex-wrap gap-3"><button type="button" disabled={!available || pending || !dirty} onClick={()=>setDraft(saved)} className="rounded-xl border border-[#D1DDD3] px-5 py-3 text-sm font-semibold disabled:opacity-50">Discard changes</button><button type="submit" disabled={!available || pending} className="rounded-xl bg-[#F5B900] px-6 py-3 text-sm font-bold text-[#081D14] hover:bg-[#FFD34D] disabled:opacity-60">{pending?'Saving…':'Save profile'}</button></div></div>
  </form>;
}
