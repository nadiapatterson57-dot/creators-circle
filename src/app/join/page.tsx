'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useActionState, useEffect, useRef, useState, type ReactNode, type ChangeEvent, type ComponentPropsWithoutRef } from 'react';
import { submitApplication, type JoinState } from './actions';

const disciplines = ['Design', 'Media', 'Content Creation', 'Technology', 'Music and Arts', 'Creative Business', 'Other'];
const levels = ['Beginner', 'Intermediate', 'Experienced'];
const fieldClass = 'mt-2 w-full rounded-xl border border-[#C7D3CA] bg-white px-4 py-3 text-base text-[#10271C] outline-none transition placeholder:text-[#728076] focus:border-[#137849] focus:ring-2 focus:ring-[#137849]/20 disabled:opacity-60';

function Field({ title, optional, children }: { title: string; optional?: boolean; children: ReactNode }) {
  return <label className="block text-sm font-semibold text-[#10271C]">{title}{optional && <span className="ml-1 font-normal text-[#526657]">(optional)</span>}{children}</label>;
}
function Input(props: ComponentPropsWithoutRef<'input'>) {
  return <input {...props} className={fieldClass} />;
}

export default function JoinPage() {
  const initial: JoinState = { status: 'idle', message: '', values: { full_name: '', email: '', phone: '', location: '', creative_discipline: '', experience_level: '', instagram_username: '', portfolio_url: '', reason_for_joining: '', consent_given: false } };
  const [state, action, busy] = useActionState(submitApplication, initial, '/join');
  const [draft, setDraft] = useState(state.values);
  const feedback = useRef<HTMLDivElement>(null);
  const { status, message } = state;
  useEffect(() => { if (status !== 'idle') feedback.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, [state, status]);
  const update = (name: keyof typeof draft, value: string | boolean) => setDraft(previous => ({ ...previous, [name]: value }));
  const field = (name: Exclude<keyof typeof draft, 'consent_given'>) => ({ name, value: draft[name], onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => update(name, event.target.value) });
  return (
    <div className="min-h-screen bg-[#F8F7F2] text-[#10271C] selection:bg-[#F5B900]">
      <header className="border-b border-white/10 bg-[#081D14] text-white">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-4 px-5 py-3 sm:px-8">
          <Link href="/" className="flex items-center gap-3" aria-label="Creators Circle home">
            <Image src="/images/creators-circle-logo.webp" width={569} height={531} alt="Creators Circle" className="h-16 w-[69px] object-contain" />
            <span className="hidden text-lg font-semibold sm:block">Creators Circle</span>
          </Link>
          <Link href="/" className="rounded-full border border-white/25 px-4 py-2.5 text-sm font-medium transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#F5B900]">Back to homepage</Link>
        </div>
      </header>
      <main className="mx-auto grid max-w-[1240px] gap-9 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[0.72fr_1fr] lg:gap-14">
        <aside className="self-start lg:sticky lg:top-8">
          <p className="mb-4 text-xs font-bold uppercase tracking-[0.17em] text-[#187C49]">Membership application</p>
          <h1 className="max-w-[480px] text-5xl font-semibold leading-[1.03] tracking-[-0.055em] sm:text-6xl">Find your people. <span className="text-[#157343]">Find your purpose.</span></h1>
          <p className="mt-6 max-w-[420px] text-lg leading-8 text-[#45594B]">Join a Christian creative community where faith, talent and meaningful connections come together.</p>
          <div className="mt-8 rounded-2xl bg-[#081D14] p-6 text-white sm:p-8">
            <h2 className="text-xl font-semibold">How membership works</h2>
            <ol className="mt-5 space-y-5 text-sm leading-6 text-[#C7D9CC]">
              <li className="flex items-start gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F5B900] font-bold text-[#081D14]">1</span><span>Tell us about yourself and your creative discipline.</span></li>
              <li className="flex items-start gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F5B900] font-bold text-[#081D14]">2</span><span>Our team reviews your membership application.</span></li>
              <li className="flex items-start gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F5B900] font-bold text-[#081D14]">3</span><span>Wait for the community team to contact you about your application.</span></li>
            </ol>
          </div>
        </aside>
        <section aria-labelledby="form-heading" className="rounded-2xl border border-[#DDE3D9] bg-white p-5 shadow-[0_12px_45px_rgba(16,39,28,0.05)] sm:p-9">
          {status === 'success' ? (
            <div ref={feedback} role="status" className="py-12 text-center sm:py-20">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#E3F5E6] text-3xl text-[#137849]" aria-hidden="true">✓</span>
              <h2 id="form-heading" className="mt-6 text-3xl font-semibold tracking-tight">Application received</h2>
              <p className="mx-auto mt-4 max-w-[380px] leading-7 text-[#45594B]">{message}</p>
              <p className="mt-3 text-sm text-[#526657]">This is an application, not an automatic membership approval.</p>
              <Link href="/" className="mt-8 inline-flex rounded-full bg-[#081D14] px-6 py-3 font-semibold text-white hover:bg-[#205437]">Return to homepage</Link>
            </div>
          ) : (
            <>
              <h2 id="form-heading" className="text-3xl font-semibold tracking-[-0.04em]">Join the Circle</h2>
              <p className="mt-2 text-sm leading-6 text-[#526657]">Complete the form below. Fields marked optional can be left blank.</p>
              <form action={action} className="mt-8" aria-busy={busy}>
                <fieldset disabled={busy} className="m-0 min-w-0 space-y-5 border-0 p-0">
                  <Field title="Full name"><Input {...field('full_name')} autoComplete="name" placeholder="Your full name" required minLength={2} maxLength={120} /></Field>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field title="Email address"><Input type="email" {...field('email')} autoComplete="email" placeholder="you@example.com" required maxLength={254} /></Field>
                    <Field title="Phone number" optional><Input type="tel" {...field('phone')} autoComplete="tel" placeholder="+234..." maxLength={40} /></Field>
                  </div>
                  <Field title="Location"><Input {...field('location')} placeholder="City, state or country" required minLength={2} maxLength={150} /></Field>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field title="Creative discipline"><select required {...field('creative_discipline')} className={fieldClass}><option value="" disabled>Select your discipline</option>{disciplines.map(d => <option key={d} value={d}>{d}</option>)}</select></Field>
                    <Field title="Experience level"><select required {...field('experience_level')} className={fieldClass}><option value="" disabled>Select your level</option>{levels.map(l => <option key={l} value={l}>{l}</option>)}</select></Field>
                  </div>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field title="Instagram username" optional><Input {...field('instagram_username')} placeholder="@yourusername" maxLength={100} /></Field>
                    <Field title="Portfolio link" optional><Input type="url" {...field('portfolio_url')} placeholder="https://..." maxLength={500} /></Field>
                  </div>
                  <Field title="Why would you like to join?" optional><textarea {...field('reason_for_joining')} rows={4} maxLength={1500} placeholder="Tell us about your creative interests and goals." className={`${fieldClass} resize-y`} /></Field>
                  <div className="hidden" aria-hidden="true"><label>Leave blank<input name="website_confirm" tabIndex={-1} autoComplete="off" /></label></div>
                  <p className="text-sm leading-6 text-[#526657]">Please review our <Link href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#14663B] underline underline-offset-2">Privacy Policy (opens in a new tab)</Link> for details about your application and privacy rights. Avoid including unnecessary sensitive personal information in optional fields.</p><label className="flex items-start gap-3 rounded-xl border border-[#DDE3D9] bg-[#F4F7F1] p-4 text-sm leading-6 text-[#45594B]"><input name="consent_given" type="checkbox" checked={draft.consent_given} onChange={event => update('consent_given', event.target.checked)} required className="mt-1 h-4 w-4 shrink-0 accent-[#137849]" /><span>I agree that Creators Circle may use my submitted details to review my membership application and contact me about it. This form does not publish my contact details.</span></label>
                  {status === 'error' && <div ref={feedback} role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{message}</div>}
                  <button type="submit" disabled={busy} className="w-full rounded-full bg-[#F5B900] px-6 py-4 text-base font-bold text-[#081D14] transition hover:bg-[#FFD34D] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#137849] disabled:cursor-wait disabled:opacity-60">{busy ? 'Submitting application…' : 'Submit application'}</button>
                  <p className="text-center text-xs leading-5 text-[#526657]">Submitting this form does not automatically approve your membership.</p>
                </fieldset>
              </form>
            </>
          )}
        </section>
      </main>
      <footer className="border-t border-[#DDE3D9] px-5 py-6 text-center text-xs text-[#526657]">Creators Circle — Create. Connect. Grow. <span aria-hidden="true">·</span> <Link href="/privacy-policy" className="font-semibold text-[#14663B] underline underline-offset-2">Privacy Policy</Link></footer>
    </div>
  );
}
