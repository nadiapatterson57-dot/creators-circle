import { getAdmin,adminDataClient } from '../../../admin-auth';
import { validId,eventDate } from '../../../../events/event-model';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const csv=(value:unknown)=>{
  let text=String(value??'');
  // Prevent spreadsheet formulas, including leading whitespace/control chars.
  if(/^[\s\u0000-\u001f]*[=+\-@]/.test(text)||/^[\t\r\n]/.test(text))text="'"+text;
  return '"'+text.replace(/"/g,'""')+'"';
};
export async function GET(request:Request){
  if(!await getAdmin())return new Response('Unauthorized',{status:401,headers});
  const id=new URL(request.url).searchParams.get('event')??'';
  if(!validId(id))return new Response('Invalid event',{status:400,headers});
  try{
    const client=adminDataClient();
    const event=await client.from('community_events').select('id').eq('id',id).maybeSingle();
    if(event.error||!event.data)return new Response('Event unavailable',{status:404,headers});
    const lines=[['Name','Email','Status','Registered (WAT)','Checked in (WAT)','Cancelled (WAT)'].map(csv).join(',')];
    let cursor='';
    for(let i=0;i<21;i++){
      let query=client.from('event_registrations').select('id,attendee_name,attendee_email,status,registered_at,checked_in_at,cancelled_at').eq('event_id',id).order('id').limit(500);
      if(cursor)query=query.gt('id',cursor);
      const result=await query;
      if(result.error)return new Response('Unable to export attendee records',{status:503,headers});
      const rows=result.data??[];
      if(lines.length-1+rows.length>10000)return new Response('Export exceeds 10,000 records. Contact the administrator for a larger export.',{status:413,headers});
      for(const r of rows)lines.push([r.attendee_name,r.attendee_email,r.status,eventDate(r.registered_at),r.checked_in_at?eventDate(r.checked_in_at):'',r.cancelled_at?eventDate(r.cancelled_at):''].map(csv).join(','));
      if(rows.length<500)return new Response('\ufeff'+lines.join('\r\n'),{headers:{...headers,'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="creators-circle-attendees-'+id+'.csv"'}});
      cursor=rows[rows.length-1].id;
    }
    return new Response('Export exceeds supported size',{status:413,headers});
  }catch{return new Response('Unable to export attendee records',{status:503,headers});}
}
