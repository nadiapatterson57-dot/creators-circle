import Image from 'next/image';
import Link from 'next/link';
import RecoveryForm from '../recovery-form';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Forgot your password? | Creators Circle', robots: { index: false, follow: false }, referrer: 'same-origin' as const };

export default function RecoveryPage() {
  return <main className="min-h-screen bg-[#081D14] px-5 py-10 text-[#10271C]"><div className="mx-auto max-w-[480px]">
    <Link href="/" className="mb-7 flex items-center gap-3 font-semibold text-white"><Image src="/images/creators-circle-logo.webp" width={569} height={531} alt="Creators Circle" loading="eager" className="h-14 w-16 object-contain" />Creators Circle</Link>
    <section className="rounded-2xl bg-[#F8F7F2] p-6 shadow-2xl sm:p-10"><h1 className="text-3xl font-semibold tracking-tight">Forgot your password?</h1>
      <p className="mt-3 text-sm leading-6 text-[#526657]">Enter the email address associated with your approved Creators Circle membership. We will email you a one-time reset code if your account is eligible.</p><RecoveryForm mode="request" />
      <Link href="/member" className="mt-6 inline-block text-sm font-semibold text-[#187C49] hover:underline">Back to member sign in</Link>
    </section>
  </div></main>;
}
