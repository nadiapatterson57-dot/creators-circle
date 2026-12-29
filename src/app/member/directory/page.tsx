import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getMember } from '../member-auth';
import { disciplines } from '../profile/profile-data';
import { PendingSubmit } from '../../components/auth-form';
import { changeDirectoryVisibility } from './actions';
import { directoryFilters, readDirectory, instagramLink, portfolioLink, type DirectoryEntry } from './directory-data';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Creators Directory | Creators Circle', robots: { index: false, follow: false }, referrer: 'same-origin' as const };

function CreatorCard({ creator }: { creator: DirectoryEntry }) {
  const instagram = instagramLink(creator.instagram_username);
  const portfolio = portfolioLink(creator.portfolio_url);
  const initials = creator.display_name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0] ?? '').join('').toUpperCase();
  return <article className="flex min-w-0 flex-col rounded-2xl border border-[#DDE3D9] bg-white p-6 shadow-sm">
    <div className="flex items-start gap-4">
      <div aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#DDF4E3] text-xl font-bold text-[#14663B]">{initials}</div>
      <div className="min-w-0"><h3 className="break-words text-lg font-semibold tracking-tight">{creator.display_name}</h3><p className="mt-1 break-words text-sm text-[#526657]">{creator.creative_discipline}</p><p className="mt-2 inline-flex rounded-full bg-[#FCECC0] px-2.5 py-1 text-xs font-semibold text-[#745708]">{creator.experience_level}</p></div>
    </div>
    <p className="mt-5 flex-1 whitespace-pre-wrap break-words text-sm leading-6 text-[#526657]">{creator.bio || 'This creator has not added a bio yet.'}</p>
    {(portfolio || instagram) && <div className="mt-5 flex flex-wrap gap-2 border-t border-[#DDE3D9] pt-4">
      {portfolio && <a href={portfolio} target="_blank" rel="noopener noreferrer" className="rounded-full border border-[#187C49] px-4 py-2 text-sm font-semibold text-[#14663B] hover:bg-[#DDF4E3]">Portfolio ↗</a>}
      {instagram && <a href={instagram} target="_blank" rel="noopener noreferrer" className="rounded-full border border-[#DDE3D9] px-4 py-2 text-sm font-semibold text-[#14663B] hover:bg-[#DDF4E3]">Instagram ↗</a>}
    </div>}
  </article>;
}

type Query = { q?: string | string[]; category?: string | string[]; page?: string | string[]; notice?: string | string[] };

export default async function DirectoryPage({ searchParams }: { searchParams: Promise<Query> }) {
  const member = await getMember();
  if (!member) redirect('/member');
  const query = await searchParams;
  const filters = directoryFilters(query);
  const directory = await readDirectory(member, filters);
  const notice = Array.isArray(query.notice) ? query.notice[0] : query.notice;
  const status = notice === 'shown' && directory.visible ? 'Your creative profile is now visible to approved members.' : notice === 'hidden' && directory.visibilityAvailable && !directory.visible ? 'Your profile has been removed from the directory.' : notice === 'profile' ? 'Save your member profile first, then return here to choose visibility.' : notice === 'error' ? 'Your visibility could not be updated. Please try again.' : '';
  function pageHref(page: number) {
    const params = new URLSearchParams();
    if (filters.search) params.set('q', filters.search);
    if (filters.discipline) params.set('category', filters.discipline);
    params.set('page', String(page));
    return '/member/directory?' + params.toString();
  }
  return <div className="min-h-screen bg-[#F5F7F1] text-[#10271C]">
    <header className="bg-[#081D14] text-white"><div className="mx-auto flex max-w-[1320px] items-center justify-between gap-3 px-5 py-3 sm:px-8">
      <Link href="/member" className="flex items-center gap-3"><Image src="/images/creators-circle-logo.webp" alt="Creators Circle" width={569} height={531} className="h-16 w-[69px] object-contain" /><span className="hidden text-lg font-semibold sm:inline">Creators Circle</span></Link>
      <Link href="/member" className="rounded-full border border-white/25 px-4 py-2.5 text-sm font-semibold hover:bg-white/10">← Dashboard</Link>
    </div></header>
    <main className="mx-auto max-w-[1320px] px-5 py-8 sm:px-8 sm:py-12">
      <section className="rounded-2xl bg-[#081D14] p-7 text-white sm:p-10">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B9D2C1]">Members only</p>
        <h1 className="mt-4 text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">Meet the <span className="text-[#F5B900]">creators.</span></h1>
        <p className="mt-4 max-w-[640px] leading-7 text-[#B9CCC0]">Discover creative talent within the Circle, explore portfolios and find people to collaborate with.</p>
      </section>
      <section className="mt-6 rounded-2xl border border-[#DDE3D9] bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold tracking-tight">Your directory visibility</h2>
          {directory.visibilityAvailable && directory.hasProfile && <span className={directory.visible ? 'rounded-full bg-[#DDF4E3] px-3 py-1 text-xs font-bold text-[#14663B]' : 'rounded-full bg-[#FCECC0] px-3 py-1 text-xs font-bold text-[#745708]'}>{directory.visible ? 'Visible to members' : 'Hidden'}</span>}
        </div>
        <p className="mt-3 max-w-[850px] text-sm leading-6 text-[#526657]">If you join the directory, approved members can see your display name, creative discipline, experience level, bio, Instagram username and portfolio link, including future updates. Your registered email, phone number and location will not be listed. Avoid including private information in your bio or links. You can hide your profile at any time.</p>
        {status && <p role="status" className="mt-4 rounded-xl bg-[#F5F7F1] p-3 text-sm font-medium">{status}</p>}
        {!directory.visibilityAvailable ? <p role="alert" className="mt-4 text-sm text-amber-800">Visibility settings are unavailable right now. Please try again later.</p> : !directory.hasProfile ? <Link href="/member/profile" className="mt-5 inline-flex rounded-full bg-[#F5B900] px-5 py-3 text-sm font-bold text-[#081D14]">Save your profile first</Link> : <div className="mt-5 flex flex-wrap items-center gap-3">
          <form action={changeDirectoryVisibility}><input type="hidden" name="visibility" value={directory.visible ? 'hide' : 'show'} /><PendingSubmit label={directory.visible ? 'Hide my profile' : 'Show my profile to members'} pendingLabel="Saving…" className="rounded-full bg-[#14663B] px-5 py-3 text-sm font-semibold text-white hover:bg-[#081D14]" /></form>
          <Link href="/member/profile" className="rounded-full border border-[#DDE3D9] px-5 py-3 text-sm font-semibold text-[#14663B] hover:bg-[#F5F7F1]">Edit profile</Link>
        </div>}
      </section>
      <section className="mt-8" aria-labelledby="directory-results">
        <h2 id="directory-results" className="text-2xl font-semibold tracking-tight">Explore the community</h2>
        <form action="/member/directory" method="get" className="mt-4 grid gap-3 rounded-2xl border border-[#DDE3D9] bg-white p-5 sm:grid-cols-[1fr_240px_auto] sm:items-end">
          <label className="min-w-0 text-sm font-semibold">Search creators<input type="search" name="q" defaultValue={filters.search} maxLength={100} placeholder="Name, skill or keyword" className="mt-2 block w-full rounded-xl border border-[#C9D5C9] bg-white px-4 py-3 text-sm font-normal outline-none focus:border-[#14663B] focus:ring-2 focus:ring-[#14663B]/20" /></label>
          <label className="text-sm font-semibold">Creative discipline<select name="category" defaultValue={filters.discipline} className="mt-2 block w-full rounded-xl border border-[#C9D5C9] bg-white px-4 py-3 text-sm font-normal outline-none focus:border-[#14663B]"><option value="">All disciplines</option>{disciplines.map(d => <option key={d} value={d}>{d}</option>)}</select></label>
          <button type="submit" className="rounded-full bg-[#F5B900] px-6 py-3 text-sm font-bold text-[#081D14] hover:bg-[#FFD34D]">Search</button>
        </form>
        {(filters.search || filters.discipline) && <Link href="/member/directory" className="mt-3 inline-flex text-sm font-semibold text-[#14663B] underline">Clear filters</Link>}
        {!directory.available ? <p role="alert" className="mt-5 rounded-xl border border-[#DDE3D9] bg-white p-6 text-sm text-[#526657]">The directory is temporarily unavailable. Please try again later.</p> : directory.entries.length === 0 ? <div className="mt-5 rounded-2xl border border-[#DDE3D9] bg-white p-8 text-center"><h3 className="text-lg font-semibold">{filters.search || filters.discipline ? 'No matching creators' : 'No creators to display yet'}</h3><p className="mt-2 text-sm text-[#526657]">{filters.search || filters.discipline ? 'Try another keyword or creative discipline.' : 'Profiles appear here when approved members choose to share them.'}</p></div> : <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{directory.entries.map((creator, index) => <CreatorCard key={index} creator={creator} />)}</div>}
        {directory.available && (filters.page > 1 || directory.hasNext) && <nav aria-label="Directory pages" className="mt-6 flex items-center justify-center gap-4 text-sm">
          {filters.page > 1 && <Link href={pageHref(filters.page - 1)} className="rounded-full border border-[#DDE3D9] bg-white px-5 py-2.5 font-semibold">Previous</Link>}
          <span className="text-[#526657]">Page {filters.page}</span>
          {directory.hasNext && <Link href={pageHref(filters.page + 1)} className="rounded-full border border-[#DDE3D9] bg-white px-5 py-2.5 font-semibold">Next</Link>}
        </nav>}
      </section>
    </main><footer className="border-t border-[#DDE3D9] px-5 py-5 text-center text-xs text-[#526657]">Creators Circle — Create. Connect. Grow.</footer>
  </div>;
}
