import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getMember } from '../member-auth';
import { readProfile } from './profile-data';
import ProfileForm from './profile-form';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Edit profile | Creators Circle', robots: { index: false, follow: false }, referrer: 'same-origin' as const };

export default async function ProfilePage() {
  const member = await getMember();
  if (!member) redirect('/member?error=login');
  const profile = await readProfile(member);
  return <div className="min-h-screen bg-[#F5F7F1] text-[#10271C]">
    <header className="bg-[#081D14] text-white"><div className="mx-auto flex max-w-[1050px] items-center justify-between gap-3 px-5 py-3 sm:px-8"><Link href="/" className="flex items-center gap-3 font-semibold"><Image src="/images/creators-circle-logo.webp" width={569} height={531} alt="Creators Circle" loading="eager" className="h-14 w-16 object-contain"/><span className="hidden sm:inline">Creators Circle</span></Link><Link href="/member" className="rounded-full border border-white/25 px-4 py-2.5 text-sm font-semibold hover:bg-white/10">Member dashboard</Link></div></header>
    <main className="mx-auto max-w-[900px] px-5 py-9 sm:px-8 sm:py-14">
      <section className="mb-7 flex items-start gap-4"><div aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#081D14] text-2xl font-bold text-[#F5B900]">{profile.values.display_name.trim().slice(0, 1).toUpperCase()}</div><div className="min-w-0"><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Edit my profile</h1><p className="mt-2 max-w-[560px] text-sm leading-6 text-[#526657]">Keep your creative details up to date. Your original application stays unchanged. If you opt into the directory, the creative fields listed in directory settings and future updates will be visible to approved members.</p></div></section>
      <section className="rounded-2xl border border-[#DDE3D9] bg-white p-5 shadow-sm sm:p-9"><p className="mb-5 text-sm text-[#526657]">Manage sharing in the <Link href="/member/directory" className="font-semibold text-[#14663B] underline">Creators Directory</Link>.</p><ProfileForm initialValues={profile.values} email={member.email} available={profile.available}/></section>
    </main>
  </div>;
}
