import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { getMember } from '../member-auth';
import { profileClient } from '../profile/profile-data';
import { eventDate, pageNumber, validId } from '../../events/event-model';
import { PendingSubmit } from '../../components/auth-form';
import { manageBooking } from './actions';
export const dynamic='force-dynamic';
export const metadata={title:'My Events | Creators Circle',robots:{index:false,follow:false},referrer:'same-origin' as const};
type Entry={id:string;title:string;starts_at:string;ends_at:string;venue:string;registration_enabled:boolean;capacity:number|null;seats_taken:number;my_status:string|null;published:boolean};
const notices:Record<string,string>={booked:'You are registered. Your reservation is confirmed.',booked_email:'You are registered. A confirmation email was accepted by the mail service.',booked_no_email:'You are registered, but the confirmation email could not be sent.',already:'You already have a reservation.',cancelled:'Your reservation has been cancelled.',full:'This event is fully booked.',closed:'Registration or cancellation is closed.',unavailable:'This reservation or event is unavailable.',unauthorized:'Your approved membership could not be verified.',invalid:'Invalid request.',error:'Unable to process the request. Please try again.'};
const first=(v?:string|string[])=>Array.isArray(v)?v[0]:v;
export default async function MemberEvents({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  const member=await getMember();if(!member)redirect('/member');
  const query=await searchParams;const mine=first(query.view)==='mine',rawEvent=first(query.event),event=rawEvent&&validId(rawEvent)?rawEvent:null;
  const page=Math.min(1001,pageNumber(query.page));let rows:Entry[]=[],error=false,next=false;
  try{const result=await profileClient().rpc('cc_member_event_feed',{p_application_id:member.id,p_auth_user_id:member.auth_user_id,p_mine:mine,p_event_id:event,p_offset:(page-1)*12});
    if(result.error)error=true;else{const items=(result.data??[]) as Entry[];rows=items.slice(0,12);next=items.length>12&&page<1001;}}
  catch{error=true;}
  const now=Date.now(),notice=first(query.notice)||'';
  const href=(p:number)=>'/member/events?view='+(mine?'mine':'upcoming')+'&page='+p+(event?'&event='+event:'');
  return <div className="min-h-screen bg-[#F5F7F1] text-[#10271C]"><header className="bg-[#081D14] text-white"><div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-5 py-3 sm:px-8"><Link href="/member" className="flex items-center gap-3"><Image src="/images/creators-circle-logo.webp" alt="Creators Circle" width={569} height={531} className="h-14 w-16 object-contain"/><span className="hidden font-semibold sm:inline">Creators Circle</span></Link><Link href="/member" className="rounded-full border border-white/25 px-4 py-2.5 text-sm font-semibold">← Dashboard</Link></div></header>
    <main className="mx-auto max-w-[1200px] px-5 py-8 sm:px-8 sm:py-12"><section className="rounded-2xl bg-[#081D14] p-7 text-white sm:p-10"><h1 className="text-4xl font-semibold tracking-[-0.05em]">Your <span className="text-[#F5B900]">events.</span></h1><p className="mt-4 max-w-[640px] leading-7 text-[#B9CCC0]">Reserve a place at a community event and manage your bookings. Registration shares your membership name and sign-in email with the event administrators.</p></section>
      <nav className="mt-6 flex flex-wrap gap-2" aria-label="Event lists"><Link href="/member/events" className={'rounded-full px-5 py-3 text-sm font-semibold '+(!mine&&!event?'bg-[#14663B] text-white':'border border-[#DDE3D9] bg-white')}>Upcoming events</Link><Link href="/member/events?view=mine" className={'rounded-full px-5 py-3 text-sm font-semibold '+(mine?'bg-[#14663B] text-white':'border border-[#DDE3D9] bg-white')}>My registrations</Link><Link href="/events" className="rounded-full border border-[#DDE3D9] bg-white px-5 py-3 text-sm font-semibold">Public events</Link></nav>
      {Object.hasOwn(notices,notice)&&<p role="status" className="mt-5 rounded-xl border border-[#DDE3D9] bg-white p-4 text-sm font-medium">{notices[notice]}</p>}
      {error?<p role="alert" className="mt-5 rounded-xl bg-white p-6 text-sm text-red-800">Unable to load registrations. Please try again later.</p>:rows.length===0?<p className="mt-5 rounded-xl bg-white p-6 text-sm text-[#526657]">{mine?'You have no registrations on this page.':'No available internal event registrations on this page.'}</p>:<div className="mt-5 grid gap-4 md:grid-cols-2">{rows.map(row=>{
        const beforeStart=Date.parse(row.starts_at)>now,active=row.my_status==='registered'||row.my_status==='attended';
        const spaces=row.capacity===null?null:Math.max(0,row.capacity-Number(row.seats_taken));
        const canBook=row.registration_enabled&&beforeStart&&!active&&(spaces===null||spaces>0);
        const canCancel=row.my_status==='registered'&&beforeStart;
        return <article key={row.id} className="rounded-2xl border border-[#DDE3D9] bg-white p-6"><div className="flex flex-wrap items-center justify-between gap-2"><span className="rounded-full bg-[#E3F5E6] px-3 py-1 text-xs font-bold text-[#14663B]">{row.my_status||(!row.published?'Unavailable':!beforeStart||!row.registration_enabled?'Registration closed':spaces===0?'Fully booked':'Registration open')}</span>{row.published&&row.registration_enabled&&beforeStart&&<span className="text-xs text-[#526657]">{spaces===null?'No seat limit':spaces+' seats remaining'}</span>}</div><h2 className="mt-4 break-words text-xl font-semibold">{row.title}</h2><p className="mt-2 text-sm leading-6 text-[#526657]">{eventDate(row.starts_at)} WAT – {eventDate(row.ends_at)} WAT</p>{row.venue&&<p className="mt-2 break-words text-sm font-medium">{row.venue}</p>}{!row.published&&<p className="mt-3 text-sm text-amber-800">This event is no longer published. Contact the community team for updates.</p>}
        {(canBook||canCancel)&&<form action={manageBooking} className="mt-5"><input type="hidden" name="event" value={row.id}/><input type="hidden" name="choice" value={canCancel?'cancel':'book'}/><PendingSubmit label={canCancel?'Cancel reservation':'Reserve my place'} pendingLabel="Processing…" className={canCancel?'rounded-full border border-[#DDE3D9] px-5 py-3 text-sm font-semibold text-[#526657]':'rounded-full bg-[#F5B900] px-5 py-3 text-sm font-bold text-[#081D14]'}/></form>}</article>;
      })}</div>}
      {!error&&(page>1||next)&&<nav className="mt-6 flex items-center justify-center gap-4 text-sm">{page>1&&<Link href={href(page-1)} className="font-semibold text-[#14663B]">Previous</Link>}<span>Page {page}</span>{next&&<Link href={href(page+1)} className="font-semibold text-[#14663B]">Next</Link>}</nav>}
    </main></div>;
}
