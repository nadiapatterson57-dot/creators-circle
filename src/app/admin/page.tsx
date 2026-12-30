import { removeApplication } from './remove-application';
import AuthForm, { PendingSubmit } from '../components/auth-form';
import Image from 'next/image';
import Link from 'next/link';
import { adminConfig, getAdmin, adminDataClient } from './admin-auth';
import { signIn, signOut, updateApplicationStatus, activateMember } from './actions';
import { manageMember } from './member-lifecycle';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Administration | Creators Circle', robots: { index: false, follow: false } };

const PAGE_SIZE = 15;
const filters = ['all','pending','approved','linked','declined','deactivated'] as const;
type Filter = (typeof filters)[number];
type Query = Record<string,string|string[]|undefined>;
type Application = {
  id:string; full_name:string; email:string; phone:string|null; location:string;
  creative_discipline:string; experience_level:string; instagram_username:string|null;
  portfolio_url:string|null; reason_for_joining:string|null; status:string; created_at:string;
  auth_user_id:string|null; deactivated_at:string|null; deletion_started_at:string|null; deletion_user_id:string|null;
};
type Audit = {id:string;application_id:string;action:string;created_at:string};
const labels:Record<Filter,string>={all:'All applications',pending:'Pending review',approved:'Approved',linked:'Linked accounts',declined:'Declined',deactivated:'Deactivated'};
const first = (v:string|string[]|undefined) => Array.isArray(v)?v[0]:v;
const date = (v:string) => new Intl.DateTimeFormat('en-NG',{dateStyle:'medium',timeZone:'Africa/Lagos'}).format(new Date(v));
const fmtTime = (v:string) => new Intl.DateTimeFormat('en-NG',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Lagos'}).format(new Date(v));
const capitalize = (v:string)=>v.charAt(0).toUpperCase()+v.slice(1);
const auditLabel:Record<string,string>={deactivate:'Member deactivated',reactivate:'Member reactivated',delete_started:'Deletion initiated',delete_completed:'Deletion completed'};
const badgeStyle=(a:Application)=>a.deactivated_at?'bg-[#FCECC0] text-[#745708]':a.status==='approved'?'bg-[#E2F3E6] text-[#14663B]':a.status==='declined'?'bg-red-100 text-red-800':'bg-[#FDF0C0] text-[#805A00]';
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
  const filter:Filter = (filters as readonly string[]).includes(rawFilter) ? rawFilter as Filter : 'all';
  const rawPage=Number(first(query.page)??1);
  const page=Number.isSafeInteger(rawPage)&&rawPage>=1&&rawPage<=10000?rawPage:1;
  // Limit characters used in the PostgREST OR expression; values never contain delimiters.
  const q=(first(query.q)||'').normalize('NFKC').replace(/[^\p{L}\p{N} @.+_-]/gu,'').trim().slice(0,80);
  let applications:Application[]=[];
  let audits:Audit[]=[];
  let counts:Record<Filter,number>={all:0,pending:0,approved:0,linked:0,declined:0,deactivated:0};
  let total=0,loadError=false,auditError=false;
  try{
    const client=adminDataClient();
    const base=()=>client.from('membership_applications').select('id',{count:'exact',head:true});
    const metrics=[
      base(),base().eq('status','pending'),base().eq('status','approved'),
      base().eq('status','approved').not('auth_user_id','is',null),
      base().eq('status','declined').is('deactivated_at',null),
      base().not('deactivated_at','is',null)
    ];
    let list=client.from('membership_applications').select('id,full_name,email,phone,location,creative_discipline,experience_level,instagram_username,portfolio_url,reason_for_joining,status,created_at,auth_user_id,deactivated_at,deletion_started_at,deletion_user_id',{count:'exact'});
    if(filter==='deactivated')list=list.not('deactivated_at','is',null);
    else if(filter==='linked')list=list.eq('status','approved').not('auth_user_id','is',null);
    else if(filter==='declined')list=list.eq('status','declined').is('deactivated_at',null);
    else if(filter!=='all')list=list.eq('status',filter);
    if(q)list=list.or('full_name.ilike.%'+q+'%,email.ilike.%'+q+'%');
    const [records,history,...stats]=await Promise.all([list.order('created_at',{ascending:false}).order('id',{ascending:false}).range((page-1)*PAGE_SIZE,page*PAGE_SIZE-1),client.from('cc_member_audit').select('id,application_id,action,created_at').order('created_at',{ascending:false}).limit(8),...metrics]);
    if(records.error||stats.some(stat=>stat.error))loadError=true;
    else{applications=(records.data??[]) as Application[];total=records.count??0;counts=Object.fromEntries(filters.map((f,i)=>[f,stats[i].count??0])) as Record<Filter,number>;}
    if(history.error)auditError=true;else audits=(history.data??[]) as Audit[];
  }catch{loadError=true;}
  const pages=Math.max(1,Math.ceil(total/PAGE_SIZE));
  const result=first(query.result);
  const messages:Record<string,string>={
    record_removed:'Membership record permanently removed. Login accounts are unchanged.',
    remove_error:'Could not confirm removal. Refresh the list and check the membership removal SQL installation.',
    remove_blocked:'Removal blocked. Check the typed email, current status and linked user ID.',
    photo_pending:'Membership removed. Check the cc-member-avatars bucket for the remaining photo. Your login is unchanged.',
    updated:'Application status updated.',activation_linked:'Existing account linked.',activation_invited:'Invitation accepted by the email service and account linked.',
    activation_email_disabled:'Enable invitation emails before inviting this member.',activation_email_failed:'Invitation could not be sent. Check SMTP settings and rate limits.',
    activation_not_approved:'Approve the application before activating.',activation_lookup:'Account lookup failed. Check the activation migration.',activation_conflict:'Account could not be safely matched.',activation_link_failed:'Invitation was requested but linking failed. Retry activation.',activation_failed:'Unable to activate member.',
    deactivated:'Member access deactivated. The account and records are preserved.',reactivated:'Member access restored.',deleted:'Member account and linked application records permanently deleted.',
    protected:'The administrator account is protected.',invalid_state:'This operation is not allowed in the current member state.',confirmation:'Type the member’s exact email to confirm deletion.',
    identity_conflict:'The linked identity does not match the application. Review it in Supabase.',delete_retry:'Deletion could not be completed. If deletion began, the member stays deactivated. Review the record and retry.',auth_present:'Auth account still exists. Retry deletion.',lifecycle_failed:'Unable to update the account. Check the lifecycle SQL migration.',missing:'Member record no longer exists.'
  };
  const success=['record_removed','updated','activation_linked','activation_invited','deactivated','reactivated','deleted'].includes(result??'');
  const href=(f:Filter,p=1)=>'/admin?'+new URLSearchParams({status:f,page:String(p),...(q?{q}:{})}).toString();
  const fields=(a:Application)=><><input type="hidden" name="id" value={a.id}/><input type="hidden" name="filter" value={filter}/><input type="hidden" name="page" value={page}/><input type="hidden" name="q" value={q}/></>;
  const statKeys:Filter[]=['all','pending','approved','linked','deactivated'];
  return <div className="min-h-screen bg-[#F4F6F1] text-[#10271C]">
    <header className="bg-[#081D14] text-white"><div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8"><Brand/><div className="flex items-center gap-3"><span className="hidden max-w-[240px] truncate text-sm text-[#B9CCC0] md:inline">{admin.email}</span><form action={signOut}><PendingSubmit label="Sign out" pendingLabel="Signing out…" className="rounded-xl border border-white/25 px-4 py-2.5 text-sm font-semibold"/></form></div></div></header>
    <div className="mx-auto grid max-w-[1500px] items-start gap-5 px-4 py-6 sm:px-8 lg:grid-cols-[205px_minmax(0,1fr)] lg:py-9">
      <aside><nav aria-label="Administration navigation" className="flex flex-wrap gap-2 rounded-2xl border border-[#DFE6DC] bg-white p-3 text-sm font-semibold lg:flex-col lg:p-4"><span className="rounded-xl bg-[#E3F1E6] px-4 py-3 text-[#14663B]" aria-current="page">Overview & members</span><Link href="/admin/events" className="rounded-xl px-4 py-3 text-[#526657] hover:bg-[#F0F5EE]">Events management</Link><Link href="/admin/academy" className="rounded-xl px-4 py-3 text-[#526657] hover:bg-[#F0F5EE]">Creative academy</Link><Link href="/" className="rounded-xl px-4 py-3 text-[#526657] hover:bg-[#F0F5EE]">View website ↗</Link></nav></aside>
      <main className="min-w-0 space-y-5">
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#081D14] to-[#14663B] p-6 text-white sm:p-8"><div aria-hidden="true" className="absolute -right-20 -top-28 h-72 w-72 rounded-full border-[30px] border-[#F5B900]/20"/><div className="relative"><p className="text-xs font-semibold tracking-wide text-[#B9D2C1]">Creators Circle administration</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Community overview</h1><p className="mt-3 max-w-xl text-sm leading-6 text-[#D5E9DA]">Review applications, maintain member access and manage community programmes.</p><Link href={href('pending')} className="mt-5 inline-flex rounded-xl bg-[#F5B900] px-5 py-3 text-sm font-bold text-[#081D14]">Review pending applications →</Link></div></section>
        {loadError?<div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">Could not load membership data. Run the member lifecycle SQL migration and verify Supabase configuration.</div>:<>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">{statKeys.map(k=><Link key={k} href={href(k)} className={'rounded-2xl border bg-white p-4 hover:border-[#14663B] '+(filter===k?'border-[#14663B] ring-1 ring-[#14663B]':'border-[#DFE6DC]')}><p className="text-xs font-semibold text-[#526657]">{labels[k]}</p><p className="mt-3 text-3xl font-bold tabular-nums tracking-tight">{counts[k]}</p>{k==='linked'&&<p className="mt-1 text-[11px] text-[#526657]">Approved with Auth ID</p>}</Link>)}</div>
        {result&&<p role={success?'status':'alert'} className={'rounded-xl border px-4 py-3 text-sm '+(success?'border-green-200 bg-green-50 text-green-800':'border-red-200 bg-red-50 text-red-800')}>{messages[result]??'Unable to complete the request.'}</p>}
        <section className="rounded-2xl border border-[#DFE6DC] bg-white"><div className="border-b border-[#DFE6DC] p-5"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold tracking-tight">Membership management</h2><span className="text-sm text-[#526657]">{total} matching records</span></div><form method="GET" action="/admin" className="mt-4 flex flex-wrap items-center gap-2"><input type="hidden" name="status" value={filter}/><input name="q" defaultValue={q} maxLength={80} aria-label="Search members by name or email" placeholder="Search name or email" className="min-w-0 flex-1 rounded-xl border border-[#D5E0D6] px-4 py-3 text-sm"/><button className="rounded-xl bg-[#14663B] px-4 py-3 text-sm font-semibold text-white">Search</button>{q&&<Link href={'/admin?status='+filter} className="px-2 text-sm font-semibold text-[#14663B]">Clear</Link>}</form><nav aria-label="Member status filters" className="mt-4 flex flex-wrap gap-2">{filters.map(f=><Link key={f} href={href(f)} aria-current={f===filter?'page':undefined} className={'rounded-lg px-3 py-2 text-xs font-semibold '+(f===filter?'bg-[#14663B] text-white':'bg-[#F1F5EF] text-[#526657]')}>{labels[f]}</Link>)}</nav></div>
          <div className="divide-y divide-[#E3E9E1]">{applications.map(a=>{const protectedAccount=a.auth_user_id?.toLowerCase()===admin.id.toLowerCase()||a.deletion_user_id?.toLowerCase()===admin.id.toLowerCase()||a.email.trim().toLowerCase()===admin.email.trim().toLowerCase();return <article key={a.id} className="p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div className="flex min-w-0 items-start gap-3"><div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E5F3E8] text-sm font-bold text-[#14663B]">{a.full_name.trim().split(/\s+/).slice(0,2).map(s=>s.slice(0,1).toUpperCase()).join('')}</div><div className="min-w-0"><h3 className="break-words font-bold">{a.full_name}</h3><p className="break-all text-sm text-[#526657]">{a.email}</p><p className="mt-1 break-words text-xs text-[#526657]">{a.creative_discipline} · {a.experience_level} · {a.location}</p></div></div><div className="flex flex-wrap gap-2"><span className={'rounded-full px-3 py-1 text-xs font-semibold '+badgeStyle(a)}>{a.deletion_started_at?'Deletion pending':a.deactivated_at?'Deactivated':capitalize(a.status)}</span><span className="rounded-full bg-[#F1F5EF] px-3 py-1 text-xs font-semibold text-[#526657]">{a.auth_user_id?'Account linked':'Not linked'}</span></div></div>
            <details className="mt-3 rounded-xl bg-[#F7F9F5] p-3 text-sm"><summary className="cursor-pointer font-semibold text-[#14663B]">View application details</summary><dl className="mt-3 grid gap-3 text-xs text-[#526657] sm:grid-cols-2"><div><dt className="font-semibold">Applied</dt><dd>{date(a.created_at)}</dd></div><div><dt className="font-semibold">Phone</dt><dd>{a.phone||'Not provided'}</dd></div><div><dt className="font-semibold">Instagram</dt><dd className="break-all">{a.instagram_username||'Not provided'}</dd></div><div><dt className="font-semibold">Portfolio</dt><dd className="break-all">{a.portfolio_url||'Not provided'}</dd></div><div className="sm:col-span-2"><dt className="font-semibold">Reason for joining</dt><dd className="whitespace-pre-wrap break-words">{a.reason_for_joining||'Not provided'}</dd></div></dl></details>
            {protectedAccount?<p className="mt-3 text-xs font-semibold text-[#526657]">{a.auth_user_id?.toLowerCase()===admin.id.toLowerCase()
              ? 'Linked to the current administrator ID. Login protected.'
              : 'Administrator email or deletion record matches. Verify the linked user ID before making changes.'}</p>:a.deactivated_at?<div className="mt-4 rounded-xl border border-[#E8D8B5] bg-[#FFFBF0] p-4"><p className="text-sm font-semibold text-[#745708]">Deactivated {date(a.deactivated_at)}</p>{!a.deletion_started_at&&<form action={manageMember} className="mt-3">{fields(a)}<input type="hidden" name="choice" value="reactivate"/><PendingSubmit label="Reactivate account" pendingLabel="Restoring…" className="rounded-lg border border-[#14663B] bg-white px-3 py-2 text-sm font-bold text-[#14663B]"/></form>}<details className="mt-4"><summary className="cursor-pointer text-sm font-bold text-red-800">{a.deletion_started_at?'Retry permanent deletion':'Delete permanently'}</summary><p className="mt-2 text-xs leading-5 text-red-800">This removes the linked Auth user, application, profile, photo, event registrations and academy progress. It cannot be undone. Unlinked Auth users are never deleted by email matching.</p><form action={manageMember} className="mt-3 flex flex-wrap items-end gap-2">{fields(a)}<input type="hidden" name="choice" value="delete"/><label className="min-w-0 flex-1 text-xs font-bold text-red-800">Type the member’s exact email<input name="confirmation" type="email" required maxLength={254} autoComplete="off" className="mt-1 w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-sm text-[#10271C]" placeholder={a.email}/></label><PendingSubmit label="Permanently delete" pendingLabel="Deleting…" className="rounded-lg bg-red-700 px-4 py-2.5 text-sm font-bold text-white"/></form></details></div>:<div className="mt-4 flex flex-wrap items-center gap-3"><form action={updateApplicationStatus} className="flex flex-wrap items-center gap-2">{fields(a)}<select name="status" aria-label={'Application status for '+a.full_name} defaultValue={a.status} className="rounded-lg border border-[#D5E0D6] bg-white px-3 py-2 text-sm"><option value="pending">Pending</option><option value="approved">Approve</option><option value="declined">Decline</option></select><PendingSubmit label="Save status" pendingLabel="Saving…" className="rounded-lg bg-[#081D14] px-3 py-2 text-sm font-semibold text-white"/></form>{a.status==='approved'&&<><form action={activateMember}>{fields(a)}<PendingSubmit label={a.auth_user_id?'Check activation':'Activate member'} pendingLabel="Activating…" className="rounded-lg border border-[#14663B] px-3 py-2 text-sm font-semibold text-[#14663B]"/></form><details><summary className="cursor-pointer text-sm font-semibold text-red-700">Deactivate account</summary><form action={manageMember} className="mt-2 rounded-xl border border-red-200 bg-red-50 p-3">{fields(a)}<input type="hidden" name="choice" value="deactivate"/><p className="mb-2 text-xs text-red-800">Block member portal access and hide their directory profile. Their data is preserved.</p><PendingSubmit label="Confirm deactivation" pendingLabel="Deactivating…" className="rounded-lg bg-red-700 px-3 py-2 text-xs font-bold text-white"/></form></details></>}</div>}
            {!a.deactivated_at && !a.deletion_started_at && !a.deletion_user_id && (
              (!protectedAccount && a.status==='declined' && !a.auth_user_id) ||
              (a.status==='approved' && a.auth_user_id?.toLowerCase()===admin.id.toLowerCase()
                && a.email.trim().toLowerCase()===admin.email.trim().toLowerCase())
            ) && <details className="mt-4 rounded-xl border border-red-100 bg-red-50 p-4">
              <summary className="cursor-pointer text-sm font-semibold text-red-800">
                {protectedAccount ? 'Remove membership only' : 'Delete declined application'}
              </summary>
              <p className="mt-2 text-sm leading-6 text-red-900">
                {protectedAccount
                  ? 'This permanently removes your membership, profile, card, photo, event registrations and academy progress. Your administrator login stays active.'
                  : 'This permanently removes the declined application and any dependent membership records. No login will be deleted.'}
              </p>
              <form action={removeApplication} className="mt-3 grid max-w-lg gap-3 text-sm">
                {fields(a)}
                <input type="hidden" name="mode" value={protectedAccount?'self':'declined'}/>
                <label>Type the email shown for {a.full_name}
                  <input type="email" name="confirmation" required maxLength={254} autoComplete="off"
                    className="mt-1 block w-full rounded-lg border border-red-200 bg-white px-3 py-2"/>
                </label>
                <label className="flex items-center gap-2"><input type="checkbox" required name="ack" value="yes"/>I understand this cannot be undone.</label>
                <PendingSubmit label={protectedAccount?'Remove membership and keep admin login':'Permanently delete application'}
                  pendingLabel="Removing…" className="rounded-lg bg-red-800 px-4 py-3 font-bold text-white"/>
              </form>
            </details>}
          </article>})}{applications.length===0&&<p className="p-8 text-center text-sm text-[#526657]">No matching applications.</p>}</div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DFE6DC] p-5 text-sm text-[#526657]"><span>Page {page} of {pages}</span><div className="flex gap-3">{page>1&&<Link href={href(filter,page-1)} className="font-semibold text-[#14663B]">← Previous</Link>}{page<pages&&<Link href={href(filter,page+1)} className="font-semibold text-[#14663B]">Next →</Link>}</div></div>
        </section>
        <section className="rounded-2xl border border-[#DFE6DC] bg-white p-5"><h2 className="text-lg font-bold">Recent account activity</h2><p className="mt-1 text-xs text-[#526657]">Deactivation, reactivation and permanent deletion history.</p>{auditError?<p className="mt-3 text-sm text-red-700">Activity log unavailable.</p>:audits.length===0?<p className="mt-4 text-sm text-[#526657]">No lifecycle activity recorded yet.</p>:<ul className="mt-3 divide-y divide-[#DFE6DC]">{audits.map(a=><li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"><div><p className="font-semibold">{auditLabel[a.action]??a.action}</p><p className="mt-1 text-[#526657]">Record {a.application_id.slice(0,8)}</p></div><time dateTime={a.created_at} className="text-[#526657]">{fmtTime(a.created_at)} WAT</time></li>)}</ul>}</section>
        </>}
      </main>
    </div><footer className="border-t border-[#DFE6DC] py-5 text-center text-xs text-[#526657]">Creators Circle — Private administration</footer>
  </div>;
}
