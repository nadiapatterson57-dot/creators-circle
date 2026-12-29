import 'server-only';
import nodemailer from 'nodemailer';
import { eventDate } from '../../events/event-model';

const escapeHtml=(value:string)=>value.replace(/[&<>"']/g,char=>(({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' } as Record<string,string>)[char]??char));
export async function sendEventConfirmation(email:string,name:string,event:{title:string;starts_at:string;ends_at:string;venue:string}):Promise<'sent'|'skipped'|'failed'> {
  const user=process.env.EVENT_SMTP_USER?.trim(),pass=process.env.EVENT_SMTP_PASSWORD?.trim();
  if(!user||!pass)return 'skipped';
  const host=process.env.EVENT_SMTP_HOST?.trim()||'smtp.gmail.com';
  const port=Number(process.env.EVENT_SMTP_PORT||465);
  if(![465,587].includes(port))return 'failed';
  try{
    const transport=nodemailer.createTransport({host,port,secure:port===465,requireTLS:port===587,auth:{user,pass},connectionTimeout:8000,greetingTimeout:8000,socketTimeout:12000});
    const info=await transport.sendMail({
      from:{name:'Creators Circle',address:process.env.EVENT_SMTP_FROM?.trim()||user},
      to:email,subject:'Registration confirmed — '+event.title.replace(/[\r\n]+/g,' ').slice(0,120),
      html:`<!doctype html><html><body style="margin:0;padding:24px;background:#f5f7f1;font-family:Arial,sans-serif;color:#10271c"><table role="presentation" width="100%" style="max-width:600px;margin:auto;background:#fff;border:1px solid #dde3d9;border-radius:16px;overflow:hidden"><tr><td style="padding:28px;background:#081d14;color:white"><div style="font-size:14px;font-weight:bold;color:#f5b900">CREATORS CIRCLE</div><h1 style="font-size:26px;margin:12px 0 0">Your place is confirmed.</h1></td></tr><tr><td style="padding:28px"><p>Hello ${escapeHtml(name)},</p><p style="line-height:1.7">Thank you for registering for <strong>${escapeHtml(event.title)}</strong>. We look forward to seeing you!</p><div style="padding:18px;background:#f5f7f1;border-radius:10px;line-height:1.8"><strong>EVENT DETAILS</strong><br>Starts: ${escapeHtml(eventDate(event.starts_at))} WAT<br>Ends: ${escapeHtml(eventDate(event.ends_at))} WAT<br>Venue/platform: ${escapeHtml(event.venue)}</div><p style="line-height:1.7">Manage your reservation from your Creators Circle member portal. If event details change, please check your portal.</p><p>Warm regards,<br><strong>The Creators Circle Team</strong></p></td></tr><tr><td style="background:#081d14;color:#f5b900;text-align:center;padding:18px;font-size:12px">Create. Connect. Grow.</td></tr></table></body></html>`,
      text:`Hello ${name},\n\nYour registration for ${event.title} is confirmed. We look forward to seeing you!\n\nEVENT DETAILS\nStarts: ${eventDate(event.starts_at)} WAT\nEnds: ${eventDate(event.ends_at)} WAT\nVenue/platform: ${event.venue}\n\nYou can manage your reservation from your Creators Circle member portal.\n\nCreate. Connect. Grow.\nThe Creators Circle Team`
    });
    return info.accepted.length>0?'sent':'failed';
  }catch{return 'failed';}
}
