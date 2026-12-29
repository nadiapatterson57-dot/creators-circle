import AuthForm from '../../components/auth-form';
import Image from 'next/image';
import Link from 'next/link';
import { completeActivation } from './actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Activate account | Creators Circle', robots: { index: false, follow: false }, referrer: 'same-origin' as const };
const errors: Record<string, string> = {
  config: 'Account activation is not configured. Contact the community team.',
  validation: 'Check your email, invitation code and matching passwords (12–72 characters).',
  code: 'The invitation code is invalid or expired. Ask the community team for a new invitation.',
  membership: 'Your approved membership could not be verified. Contact the community team.',
  password: 'Your email was verified, but the password could not be saved. Contact the community team for password recovery.',
  unavailable: 'Activation is temporarily unavailable. Contact the community team if your code no longer works.',
};

export default async function ActivationPage({searchParams}: {searchParams: Promise<Record<string,string|string[]|undefined>>}) {
  const q = await searchParams;
  const done = q.done === '1';
  const error = typeof q.error === 'string' ? errors[q.error] : undefined;
  return <main className="min-h-screen bg-[#081D14] px-5 py-10 text-[#10271C]"><div className="mx-auto max-w-[480px]"><Link href="/" className="mb-7 flex items-center gap-3 text-white font-semibold"><Image src="/images/creators-circle-logo.webp" width={569} height={531} alt="Creators Circle" className="h-14 w-16 object-contain"/>Creators Circle</Link><section className="rounded-2xl bg-[#F8F7F2] p-7 shadow-2xl sm:p-10">{done ? <><h1 className="text-3xl font-semibold tracking-tight">Account activated</h1><p className="mt-4 leading-7 text-[#526657]">Your password has been set. Sign in to access your membership dashboard.</p><Link href="/member" className="mt-7 block rounded-full bg-[#F5B900] px-5 py-3 text-center font-bold">Go to member sign in</Link></> : <><h1 className="text-3xl font-semibold tracking-tight">Activate your account</h1><p className="mt-3 text-sm leading-6 text-[#526657]">Enter the invitation code sent to your approved email address and choose your password.</p>{error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}<AuthForm action={completeActivation} mode="activation" /><Link href="/member" className="mt-6 inline-block text-sm font-semibold text-[#187C49] hover:underline">Already activated? Sign in</Link><Link href="/member/forgot-password" className="mt-3 block text-sm font-semibold text-[#187C49] hover:underline">Already verified your email? Reset your password</Link></>}</section></div></main>;
}
