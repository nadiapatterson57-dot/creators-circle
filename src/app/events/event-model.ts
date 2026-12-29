export const categories = ['Workshop','Meetup','Conference','Webinar','Other'] as const;
export const formats = ['In person','Online','Hybrid'] as const;
export const statuses = ['draft','published','archived'] as const;
export const EVENT_FIELDS = 'id,title,category,event_format,venue,description,starts_at,ends_at,registration_url,status';
export type EventRecord = {
  id: string; title: string; category: string; event_format: string; venue: string; description: string;
  starts_at: string; ends_at: string; registration_url: string; status: string;
};
export type EventDraft = Omit<EventRecord, 'id'>;
export type EventState = { error: string; values: EventDraft };
export const emptyEvent: EventDraft = { title:'', category:'Workshop', event_format:'In person', venue:'', description:'', starts_at:'', ends_at:'', registration_url:'', status:'draft' };
const limits: Record<keyof EventDraft,number> = {title:120,category:30,event_format:30,venue:200,description:3000,starts_at:16,ends_at:16,registration_url:500,status:20};
export function validId(id: string) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id); }
export function safeRegistration(value: string) {
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : null; } catch { return null; }
}
// WAT (Africa/Lagos) is UTC+1 throughout the year.
export function watInput(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Date(date.getTime() + 3600000).toISOString().slice(0,16) : '';
}
export function watToIso(value: string) {
  if (!/^20\d{2}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(value + ':00+01:00');
  return Number.isFinite(date.getTime()) && watInput(date.toISOString()) === value ? date.toISOString() : null;
}
export function toDraft(event: EventRecord): EventDraft {
  const {id: _id, ...values} = event;
  return {...values, starts_at:watInput(event.starts_at), ends_at:watInput(event.ends_at)};
}
export function readEventForm(form: FormData) {
  const keys = Object.keys(limits) as (keyof EventDraft)[];
  const read = (key: keyof EventDraft) => { const value = form.get(key); return typeof value === 'string' ? value.trim() : ''; };
  const values = Object.fromEntries(keys.map(key=>[key,read(key).slice(0,limits[key])])) as EventDraft;
  const fail = (error: string) => ({values, error, record:null});
  if (keys.some(key => (form.has(key) && typeof form.get(key) !== 'string') || read(key).length > limits[key])) return fail('One or more fields exceed the permitted length.');
  if (values.title.length < 3 || values.venue.length < 2 || values.description.length < 10) return fail('Enter a title, venue or online platform, and a description of at least 10 characters.');
  if (!(categories as readonly string[]).includes(values.category) || !(formats as readonly string[]).includes(values.event_format) || !(statuses as readonly string[]).includes(values.status)) return fail('Choose a valid category, event format and publishing status.');
  const start = watToIso(values.starts_at), end = watToIso(values.ends_at);
  if (!start || !end || end <= start) return fail('Enter valid WAT dates and make sure the end time is after the start time.');
  if (values.registration_url && !safeRegistration(values.registration_url)) return fail('Enter a valid HTTPS registration link, or leave it blank.');
  return {values,error:'',record:{...values,starts_at:start,ends_at:end}};
}
export function eventDate(value: string) {
  return new Intl.DateTimeFormat('en-NG',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Lagos'}).format(new Date(value));
}
export function pageNumber(value?: string|string[]) {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return Number.isSafeInteger(n) && n >= 1 && n <= 10000 ? n : 1;
}
