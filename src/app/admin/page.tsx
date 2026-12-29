import AuthForm, { PendingSubmit } from '../components/auth-form';
import Image from 'next/image';
import Link from 'next/link';
import { adminConfig, getAdmin, adminDataClient } from './admin-auth';
import { signIn, signOut, updateApplicationStatus, activateMember } from './actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Administration | Creators Circle', robots: { index: false, follow: false } };

const PAGE_SIZE = 15;
const filters = ['all', 'pending', 'approved', 'declined'] as const;
type Filter = (typeof filters)[number];
type Query = Record<string, string | string[] | undefined>;
type Application = {
  id: string; full_name: string; email: string; phone: string | null; location: string;
  creative_discipline: string; experience_level: string; instagram_username: string | null;
  portfolio_url: string | null; reason_for_joining: string | null; status: string; created_at: string; auth_user_id: string | null;
};
const first = (v: string | string[] | undefined) => Array.isArray(v) ? v[0] : v;
const badgeStyle = (status: string) => status === 'approved' ? 'bg-[#DCF4E2] text-[#126537]' : status === 'declined' ? 'bg-red-100 text-red-800' : 'bg-[#FDF0C0] text-[#805A00]';
const capitalize = (v: string) => v.charAt(0).toUpperCase() + v.slice(1);
const formatDate = (date: string) => new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeZone: 'Africa/Lagos' }).format(new Date(date));

function Brand() {
  return <Link href="/" aria-label="Creators Circle homepage" className="flex shrink-0 items-center gap-3"><Image src="/images/creators-circle-logo.webp" width={569} height={531} alt="Creators Circle" className="h-14 w-[60px] object-contain" /><span className="hidden font-semibold text-white sm:inline">Creators Circle</span></Link>;
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const admin = await getAdmin();
  const configured = Boolean(adminConfig());

  if (!admin) {
    const error = first(query.error);
    const message = !configured || error === 'config' ? 'Administration is not configured yet. Check the required server environment variables.' : error === 'login' ? 'Sign-in failed. Check your credentials and administrator authorization.' : error === 'expired' ? 'Your session has expired. Please sign in again.' : '';
    return <main className="min-h-screen bg-[#081D14] px-5 py-8 text-white"><div className="mx-auto max-w-[1120px]"><Brand /></div><div className="mx-auto flex min-h-[75vh] max-w-[470px] items-center justify-center"><section className="w-full rounded-2xl bg-[#F8F7F2] p-7 text-[#10271C] shadow-2xl sm:p-10"><p className="mb-3 text-xs font-bold uppercase tracking-[0.15em] text-[#187C49]">Private administration</p><h1 className="text-4xl font-semibold tracking-[-0.05em]">Admin sign in</h1><p className="mt-3 text-sm leading-6 text-[#526657]">Access the membership management dashboard with your authorized account.</p>{message && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-800">{message}</p>}<AuthForm action={signIn} mode="admin" configured={configured} /><Link href="/" className="mt-6 inline-block text-sm font-semibold text-[#187C49] hover:underline">Return to website</Link></section></div></main>;
  }

  const rawFilter = first(query.status) ?? 'all';
  const filter: Filter = (filters as readonly string[]).includes(rawFilter) ? rawFilter as Filter : 'all';
  const rawPage = Number(first(query.page) ?? 1);
  const page = Number.isSafeInteger(rawPage) && rawPage >= 1 && rawPage <= 10000 ? rawPage : 1;
  let applications: Application[] = [];
  let counts: Record<Filter, number> = { all: 0, pending: 0, approved: 0, declined: 0 };
  let total = 0;
  let loadError = false;
  try {
    const client = adminDataClient();
    const countRequests = filters.map(status => {
      const q = client.from('membership_applications').select('id', { count: 'exact', head: true });
      return status === 'all' ? q : q.eq('status', status);
    });
    let list = client.from('membership_applications').select('id,full_name,email,phone,location,creative_discipline,experience_level,instagram_username,portfolio_url,reason_for_joining,status,created_at,auth_user_id', { count: 'exact' });
    if (filter !== 'all') list = list.eq('status', filter);
    const [records, ...stats] = await Promise.all([list.order('created_at', { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1), ...countRequests]);
    if (records.error || stats.some(stat => stat.error)) { loadError = true; }
    else {
      applications = (records.data ?? []) as Application[];
      total = records.count ?? 0;
      counts = Object.fromEntries(filters.map((status, i) => [status, stats[i].count ?? 0])) as Record<Filter, number>;
    }
  } catch { loadError = true; }
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const result = first(query.result);
  const activationResults: Record<string, string> = {
    updated: 'Application status updated.',
    activation_linked: 'Existing account linked. The member can sign in with their existing credentials.',
    activation_invited: 'Invitation accepted by the email service and account linked. The member should check their inbox.',
    activation_email_disabled: 'No confirmed account was found. Enable and configure invitation emails before inviting this member.',
    activation_email_failed: 'Invitation could not be sent. Check SMTP settings and rate limits, then retry.',
    activation_not_approved: 'Approve this application before activating an account.',
    activation_lookup: 'Account lookup failed. Run the automated activation SQL migration and verify permissions.',
    activation_conflict: 'Account link could not be safely matched. Review this application in Supabase.',
    activation_link_failed: 'Invitation was requested, but linking failed. Retry activation or review the record in Supabase.',
    activation_failed: 'Unable to activate the member. Please try again.',
  };
  const goodResult = ['updated', 'activation_linked', 'activation_invited'].includes(result ?? '');
  const hrefFor = (f: Filter, p = 1) => `/admin?status=${encodeURIComponent(f)}&page=${p}`;

  return <div className="min-h-screen bg-[#F5F7F1] text-[#10271C]">
    <header className="bg-[#081D14] text-white"><div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-4 px-5 py-3 sm:px-8"><Brand /><div className="flex items-center gap-4"><span className="hidden max-w-[250px] truncate text-sm text-[#B9CCC0] md:inline">{admin.email}</span><form action={signOut}><PendingSubmit label="Sign out" pendingLabel="Signing out…" className="rounded-full border border-white/30 px-4 py-2.5 text-sm font-semibold hover:bg-white/10" /></form></div></div></header>
    <main className="mx-auto max-w-[1400px] px-5 py-9 sm:px-8 sm:py-12">
      <div className="mb-8"><p className="mb-3 text-xs font-bold uppercase tracking-[0.15em] text-[#187C49]">Administration</p><h1 className="text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">Membership applications</h1><p className="mt-3 text-sm leading-6 text-[#526657]">Review incoming applications and manage membership decisions.</p><Link href="/admin/events" className="mt-5 inline-flex rounded-full bg-[#14663B] px-5 py-3 text-sm font-semibold text-white hover:bg-[#081D14]">Manage community events →</Link><Link href="/admin/academy" className="ml-2 mt-5 inline-flex rounded-full border border-[#187C49] px-5 py-3 text-sm font-semibold text-[#14663B] hover:bg-[#DDF4E3]">Manage Creative Academy →</Link></div>
      {loadError ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-800">We could not load the database records. Verify the Supabase server key and table permissions, then refresh.</div> : <>
      <div className="mb-7 grid grid-cols-2 gap-3 lg:grid-cols-4">{filters.map(f => <Link key={f} href={hrefFor(f)} aria-current={f === filter ? 'page' : undefined} className={`rounded-2xl border bg-white p-5 transition hover:border-[#187C49] ${filter === f ? 'border-[#187C49] ring-1 ring-[#187C49]' : 'border-[#DDE3D9]'}`}><p className="text-sm font-medium text-[#526657]">{f === 'all' ? 'Total applications' : capitalize(f)}</p><p className="mt-2 text-4xl font-semibold tracking-tight tabular-nums">{counts[f]}</p></Link>)}</div>
      {result && <p role="status" className={`mb-5 rounded-xl border px-4 py-3 text-sm ${goodResult ? 'border-green-200 bg-green-50 text-green-800' : 'border-red-200 bg-red-50 text-red-800'}`}>{activationResults[result] ?? 'Unable to update this application. Please try again.'}</p>}
      <section aria-labelledby="app-table" className="overflow-hidden rounded-2xl border border-[#DDE3D9] bg-white"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDE3D9] px-5 py-4 sm:px-6"><h2 id="app-table" className="text-xl font-semibold">{filter === 'all' ? 'All applications' : `${capitalize(filter)} applications`}</h2><span className="text-sm text-[#526657]">{total} {total === 1 ? 'record' : 'records'}</span></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[920px] text-left text-sm"><thead className="bg-[#EFF3ED] text-xs text-[#526657]"><tr><th scope="col" className="px-5 py-3 font-semibold">Applicant</th><th scope="col" className="px-5 py-3 font-semibold">Creative profile</th><th scope="col" className="px-5 py-3 font-semibold">Applied</th><th scope="col" className="px-5 py-3 font-semibold">Status</th><th scope="col" className="px-5 py-3 font-semibold">Review</th></tr></thead><tbody className="divide-y divide-[#E3E9E1]">{applications.map(a => <tr key={a.id} className="align-top"><td className="max-w-[280px] px-5 py-5"><p className="font-semibold break-words">{a.full_name}</p><p className="mt-1 break-all text-[#526657]">{a.email}</p>{a.phone && <p className="mt-1 break-words text-[#526657]">{a.phone}</p>}<p className="mt-1 break-words text-xs text-[#526657]">{a.location}</p></td><td className="max-w-[280px] px-5 py-5"><p className="font-medium">{a.creative_discipline}</p><p className="mt-1 text-[#526657]">{a.experience_level}</p><details className="mt-2"><summary className="cursor-pointer text-sm font-semibold text-[#14663B]">Application details</summary><div className="mt-3 space-y-2 break-words text-xs leading-5 text-[#45594B]"><p><strong>Instagram:</strong> {a.instagram_username || 'Not provided'}</p><p className="break-all"><strong>Portfolio:</strong> {a.portfolio_url || 'Not provided'}</p><p className="whitespace-pre-wrap"><strong>Reason:</strong> {a.reason_for_joining || 'Not provided'}</p></div></details></td><td className="whitespace-nowrap px-5 py-5 text-[#526657]">{formatDate(a.created_at)}</td><td className="px-5 py-5"><span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${badgeStyle(a.status)}`}>{capitalize(a.status)}</span><p className="mt-2 whitespace-nowrap text-xs font-medium text-[#526657]">{a.auth_user_id ? 'Account linked' : 'Not linked'}</p></td><td className="px-5 py-5"><form action={updateApplicationStatus} className="flex items-center gap-2"><input type="hidden" name="id" value={a.id} /><input type="hidden" name="filter" value={filter} /><input type="hidden" name="page" value={page} /><select aria-label={`Status for ${a.full_name}`} name="status" defaultValue={a.status} className="rounded-lg border border-[#D1DDD3] bg-white px-2 py-2 text-sm"><option value="pending">Pending</option><option value="approved">Approve</option><option value="declined">Decline</option></select><PendingSubmit label="Save" pendingLabel="Saving…" className="rounded-lg bg-[#081D14] px-3 py-2 font-semibold text-white hover:bg-[#205437]" /></form>{a.status === 'approved' && <form action={activateMember} className="mt-3"><input type="hidden" name="id" value={a.id} /><input type="hidden" name="filter" value={filter} /><input type="hidden" name="page" value={page} /><PendingSubmit label={a.auth_user_id ? 'Check / retry activation' : 'Activate member'} pendingLabel="Activating…" className="rounded-lg border border-[#187C49] px-3 py-2 text-sm font-semibold text-[#14663B] hover:bg-[#DCF4E2]" /></form>}</td></tr>)}</tbody></table></div>
      {!applications.length && <div className="px-6 py-16 text-center text-sm text-[#526657]">No applications on this page. Select a different filter or return to the first page.</div>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DDE3D9] px-5 py-4 text-sm text-[#526657]"><span>Page {page} of {pages}</span><div className="flex gap-2">{page > 1 && <Link href={hrefFor(filter, page - 1)} className="rounded-lg border border-[#D1DDD3] px-3 py-2 font-medium hover:bg-[#EFF3ED]">Previous</Link>}{page < pages && <Link href={hrefFor(filter, page + 1)} className="rounded-lg border border-[#D1DDD3] px-3 py-2 font-medium hover:bg-[#EFF3ED]">Next</Link>}{page > pages && <Link href={hrefFor(filter)} className="rounded-lg border border-[#D1DDD3] px-3 py-2 font-medium">First page</Link>}</div></div></section>
      </>}
      <p className="mt-6 text-xs leading-5 text-[#526657]">Approve an application, then select Activate member to link a matching account or request an invitation. Linked does not necessarily mean the member has completed password setup. Changing status to pending or declined blocks member portal access.</p>
    </main>
  </div>;
}
