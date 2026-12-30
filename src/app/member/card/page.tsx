import Link from 'next/link';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getMember } from '../member-auth';
import { profileClient } from '../profile/profile-data';
import { PendingSubmit } from '../../components/auth-form';
import CardImage from './card-image';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Membership ID | Creators Circle', robots: {index:false,follow:false}, referrer:'no-referrer' as const };

function site() {
  try {
    const u = new URL(process.env.CC_CARD_ORIGIN?.trim() || '');
    if (u.username || u.password || u.search || u.hash || u.pathname !== '/') return '';
    if (u.protocol === 'https:' || (process.env.NODE_ENV !== 'production' && u.protocol==='http:')) return u.origin;
  } catch { return ''; }
  return '';
}

async function change(form:FormData) {
  'use server';
  const m=await getMember();
  if(!m) redirect('/member?error=login');
  const action=String(form.get('choice')), expected=String(form.get('expected')||'');
  let ok=false;
  if(['issue','replace','disable'].includes(action) && (site() || action==='disable') &&
      (action==='issue'||form.get('confirm')==='yes')) {
    try {
      const {data,error}=await profileClient().rpc('cc_card_change',{
        p_app:m.id,p_user:m.auth_user_id,p_action:action,p_expected:expected||null
      });
      ok=!error && data===true;
    } catch { ok=false; }
  }
  revalidatePath('/member/card');
  redirect('/member/card?notice='+(ok?action:'failed'));
}

const gold='rounded-xl bg-[#F5B900] px-5 py-3 text-sm font-bold text-[#081D14] disabled:opacity-60';
export default async function CardPage({searchParams}:{searchParams:Promise<{notice?:string}>}) {
  const m=await getMember();
  if(!m) redirect('/member?error=login');
  const {notice}=await searchParams;
  const origin=site();
  const {data:card,error}=await profileClient().from('cc_membership_cards')
    .select('member_no,scan_key,issued_at,enabled').eq('application_id',m.id).eq('user_id',m.auth_user_id).maybeSingle();
  const messages:Record<string,string>={issue:'Card issued.',replace:'New QR issued. Previous copies are invalid.',disable:'QR disabled. Your membership is unchanged.',failed:'Change not confirmed. Refresh to check the latest card before retrying.'};
  return <main className="min-h-screen bg-[#F4F6F1] px-4 py-8 text-[#10271C]">
    <div className="mx-auto max-w-2xl space-y-5">
      <Link className="text-sm font-semibold text-[#14663B]" href="/member">← Member dashboard</Link>
      <h1 className="text-3xl font-bold tracking-tight">My membership ID</h1>
      {notice && Object.prototype.hasOwnProperty.call(messages,notice) && <p role="status">{messages[notice]}</p>}
      {error ? <p role="alert">Cards are unavailable. Ask the team to check the card migration.</p> : <>
        {!origin && <p role="alert">Card links are not configured. Set CC_CARD_ORIGIN to the website origin.</p>}
        {origin && card?.enabled && <CardImage name={m.full_name.trim()} number={card.member_no} issued={new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeZone:'Africa/Lagos'}).format(new Date(card.issued_at))} url={origin+'/verify#'+card.scan_key}/>}
        <section className="space-y-4 rounded-2xl border border-[#DDE5DB] bg-white p-6 text-sm leading-6">
          <h2 className="text-lg font-bold">{card?.enabled?'Manage your card':card?'Your QR is disabled':'Get your digital ID'}</h2>
          <p>Anyone with the QR can check your current membership, initials and member number. Your downloaded card includes your application name and photo when available. Share it only with people you trust.</p>
          {!card && origin && <form action={change}><input type="hidden" name="choice" value="issue"/><PendingSubmit label="Create my card" pendingLabel="Creating…" className={gold}/></form>}
          {card && <>{card.enabled && <p>Lost a copy? Replace the QR to invalidate every earlier copy, or disable verification until you need it again.</p>}
          <form action={change} className="space-y-4">
            <input type="hidden" name="expected" value={card.scan_key}/>
            <label className="flex items-start gap-2"><input className="mt-1.5" type="checkbox" required name="confirm" value="yes"/>I understand previous copies will no longer verify.</label>
            <div className="flex flex-wrap gap-3">{origin && <button name="choice" value="replace" className={gold}>{card.enabled?'Replace QR':'Issue a new QR'}</button>}
            {card.enabled && <button name="choice" value="disable" className="rounded-xl border border-red-200 px-5 py-3 font-semibold text-red-800">Disable QR</button>}</div>
          </form></>}
        </section>
      </>}
    </div>
  </main>;
}
