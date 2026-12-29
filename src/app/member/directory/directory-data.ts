import 'server-only';
import { profileClient, disciplines } from '../profile/profile-data';
import type { Member } from '../member-auth';

export type DirectoryEntry = {
  display_name: string;
  creative_discipline: string;
  experience_level: string;
  bio: string;
  instagram_username: string;
  portfolio_url: string;
};
export const PAGE_SIZE = 24;
export const MAX_PAGE = 1001;

export function directoryFilters(query: { q?: string | string[]; category?: string | string[]; page?: string | string[] }) {
  const first = (value?: string | string[]) => Array.isArray(value) ? value[0] ?? '' : value ?? '';
  const search = first(query.q).trim().slice(0, 100);
  const category = first(query.category);
  const rawPage = Number(first(query.page));
  return {
    search,
    discipline: (disciplines as readonly string[]).includes(category) ? category : '',
    page: Number.isSafeInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, MAX_PAGE) : 1,
  };
}
export async function readDirectory(member: Member, filters: ReturnType<typeof directoryFilters>) {
  try {
    const client = profileClient();
    const [visibility, entries] = await Promise.all([
      client.from('member_profiles').select('directory_visible')
        .eq('application_id', member.id).eq('auth_user_id', member.auth_user_id).maybeSingle(),
      client.rpc('cc_list_directory', {
        p_application_id: member.id, p_auth_user_id: member.auth_user_id,
        p_search: filters.search, p_discipline: filters.discipline, p_offset: (filters.page - 1) * PAGE_SIZE,
      }),
    ]);
    return {
      visible: visibility.data?.directory_visible === true,
      hasProfile: Boolean(visibility.data),
      visibilityAvailable: !visibility.error,
      available: !entries.error && Array.isArray(entries.data),
      entries: (Array.isArray(entries.data) && !entries.error ? entries.data.slice(0, PAGE_SIZE) : []) as DirectoryEntry[],
      hasNext: !entries.error && Array.isArray(entries.data) && entries.data.length > PAGE_SIZE && filters.page < MAX_PAGE,
    };
  } catch {
    return { visible: false, hasProfile: false, visibilityAvailable: false, available: false, entries: [] as DirectoryEntry[], hasNext: false };
  }
}
export function portfolioLink(value: string) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
export function instagramLink(value: string) {
  const handle = value.trim().replace(/^@/, '');
  return /^[a-zA-Z0-9._]{1,30}$/.test(handle) ? 'https://www.instagram.com/' + encodeURIComponent(handle) + '/' : null;
}
