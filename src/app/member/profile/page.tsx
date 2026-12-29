import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getMember } from '../member-auth';
import { readProfile } from './profile-data';
import ProfileForm from './profile-form';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'My profile | Creators Circle', robots: { index: false, follow: false }, referrer: 'same-origin' as const };

export default async function ProfilePage() {
  const member = await getMember();
  if (!member) redirect('/member?error=login');
  const profile = await readProfile(member);
  return <div className="min-h-screen bg-[#F4F6F1] text-[#10271C]">
    <header className="bg-[#081D14] text-white"><div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8"><Link href="/" className="flex items-center gap-3 font-semibold"><Image src="/images/creators-circle-logo.webp" width={569} height={531} alt="Creators Circle" loading="eager" className="h-12 w-14 object-contain"/><span>Creators Circle</span></Link><nav aria-label="Member navigation" className="flex flex-wrap items-center gap-3 text-sm font-semibold sm:gap-5"><Link href="/member" className="hover:text-[#F5B900]">Dashboard</Link><Link href="/member/directory" className="hover:text-[#F5B900]">Directory</Link><span aria-current="page" className="rounded-lg bg-white/10 px-3 py-2 text-[#F5B900]">My profile</span></nav></div></header>
    <main className="mx-auto max-w-[1200px] px-5 py-8 sm:px-8 sm:py-12">
      <div className="mb-6"><Link href="/member" className="text-sm font-semibold text-[#14663B] hover:underline">← Back to dashboard</Link><h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">My profile</h1><p className="mt-2 text-sm leading-6 text-[#526657]">Introduce yourself to the community and keep your creative details current.</p></div>
      <ProfileForm initialValues={profile.values} email={member.email} available={profile.available}/>
    </main>
  </div>;
}
