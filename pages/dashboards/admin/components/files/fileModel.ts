import api from '../../../../../services/api';
import { supabase } from '../../../../../services/supabase';
import { I, IconComp } from './icons';

// Data, API calls and small helpers for the Files section.

export type Role = 'viewer' | 'editor' | 'owner';
export type ShareRole = 'viewer' | 'editor';

export interface FileItem {
  id: string;
  kind: 'file' | 'folder';
  name: string;
  parent_id: string | null;
  owner_id: string | null;
  mime_type: string | null;
  size_bytes: number;
  description: string;
  color: string | null;
  team_access: ShareRole | null;
  trashed_at: string | null;
  trashed_by: string | null;
  created_at: string;
  updated_at: string;
  role: Role;
  in_trash: boolean;
}

export interface Share { file_id: string; user_id: string; role: ShareRole; shared_by: string | null; created_at: string }
export interface Admin { id: string; name: string; email: string; logo_url: string | null }
export interface Usage { total_bytes: number; mine_bytes: number; trash_bytes: number; file_count: number; max_file_bytes: number }
export interface Activity { id: string; actor_id: string | null; action: string; details: Record<string, any>; created_at: string }

export interface FilesState {
  me: string;
  admins: Admin[];
  items: FileItem[];
  shares: Share[];
  stars: string[];
  usage: Usage;
  trash_days: number;
}

export const messageOf = (error: any, fallback = 'Something went wrong. Please try again.') =>
  error?.response?.data?.message || (error?.message === 'Network Error' ? "Can't reach the server. Check your connection." : null) || error?.friendly || fallback;

export const isSetupError = (error: any) => error?.response?.data?.code === 'files_setup';

/** The server takes up to 200 items per request, so bigger selections go in parts. */
const inParts = async (ids: string[], send: (part: string[]) => Promise<unknown>) => {
  for (let i = 0; i < ids.length; i += 200) await send(ids.slice(i, i + 200));
};

export const filesApi = {
  load: () => api.get<FilesState>('/files').then(r => r.data),
  createFolder: (name: string, parent_id: string | null, color?: string | null) =>
    api.post<{ item: FileItem }>('/files/folders', { name, parent_id, color }).then(r => r.data.item),
  update: (id: string, changes: Partial<Pick<FileItem, 'name' | 'description' | 'color' | 'team_access'>>) =>
    api.patch<{ item: FileItem }>(`/files/${id}`, changes).then(r => r.data.item),
  move: (ids: string[], parent_id: string | null) => inParts(ids, part => api.post('/files/move', { ids: part, parent_id })),
  trash: (ids: string[]) => inParts(ids, part => api.post('/files/trash', { ids: part })),
  restore: (ids: string[]) => inParts(ids, part => api.post('/files/restore', { ids: part })),
  remove: (ids: string[]) => inParts(ids, part => api.post('/files/delete', { ids: part })),
  emptyTrash: () => api.post<{ deleted: number }>('/files/empty-trash').then(r => r.data.deleted),
  star: (ids: string[], starred: boolean) => inParts(ids, part => api.post('/files/star', { ids: part, starred })),
  copy: (id: string) => api.post<{ item: FileItem }>(`/files/${id}/copy`).then(r => r.data.item),
  share: (id: string, user_id: string, role: ShareRole | null) =>
    api.put<{ shares: Share[] }>(`/files/${id}/shares`, { user_id, role }).then(r => r.data.shares),
  /** The same for several items at once. */
  shareMany: (ids: string[], user_id: string, role: ShareRole | null) => inParts(ids, part => api.post('/files/share', { ids: part, user_id, role })),
  shareTeam: (ids: string[], team_access: ShareRole | null) => inParts(ids, part => api.post('/files/share', { ids: part, team_access })),
  url: (id: string, download = false) => api.get<{ url: string }>(`/files/${id}/url`, { params: download ? { download: 1 } : {} }).then(r => r.data.url),
  /** Links to several files. `download` notes the download in each file's history. */
  urls: (ids: string[], download = false) => api.post<{ urls: Record<string, string> }>('/files/urls', { ids, download }).then(r => r.data.urls),
  /** Links to the saved small previews; ids without one are left out. */
  thumbs: (ids: string[]) => api.post<{ urls: Record<string, string> }>('/files/thumbs', { ids }).then(r => r.data.urls),
  saveThumb: async (id: string, jpeg: Blob) => {
    const image = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(jpeg);
    });
    await api.put(`/files/${id}/thumb`, { image });
  },
  link: (id: string, expires_in: number) => api.post<{ url: string; expires_at: string }>(`/files/${id}/link`, { expires_in }).then(r => r.data),
  activity: (id: string) => api.get<{ activity: Activity[] }>(`/files/${id}/activity`).then(r => r.data.activity),
};

// The last list seen, kept in memory only, so Files opens at once while a fresh copy loads.
let remembered: FilesState | null = null;
let early: Promise<FilesState> | null = null;
let session = 0;
const forget = () => { remembered = null; early = null; session++; };
let sessionUser: string | null | undefined;
supabase.auth.onAuthStateChange((_event, s) => {
  const id = s?.user?.id ?? null;
  if (sessionUser !== undefined && id !== sessionUser) forget(); // someone else, or signed out
  sessionUser = id;
});

export const rememberedFiles = () => remembered;
export const rememberFiles = (state: FilesState) => { remembered = state; };

/** Fetch the list before Files is opened (called when the admin console starts). */
export function prefetchFiles() {
  if (remembered || early) return;
  const mine = session;
  const request = filesApi.load();
  early = request;
  request
    .then(state => { if (mine === session) remembered ??= state; }, () => { /* Files shows the error when opened */ })
    .finally(() => { if (early === request) early = null; });
}
/** The early request when it's still on its way, otherwise a new one. */
export const firstLoad = () => early ?? filesApi.load();

/**
 * Upload one file straight to storage (the backend only signs the request), reporting progress.
 * Returns the recorded item. `signal` cancels it.
 */
export async function uploadFile(file: File, parent_id: string | null, onProgress: (fraction: number) => void, signal: AbortSignal): Promise<FileItem> {
  const { data: sign } = await api.post<{ path: string; signed_url: string }>('/files/uploads', { name: file.name, size: file.size, mime: file.type, parent_id }, { signal });
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', sign.signed_url);
    const key = (supabase as any).supabaseKey as string | undefined;
    if (key) xhr.setRequestHeader('apikey', key);
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.upload.onprogress = e => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let message = `Upload failed (${xhr.status}).`;
      try { message = JSON.parse(xhr.responseText).message || message; } catch { /* keep default */ }
      if (/maximum allowed size|too large|413/i.test(message + xhr.status)) message = 'This file is larger than storage allows.';
      reject(Object.assign(new Error(message), { friendly: message }));
    };
    xhr.onerror = () => reject(Object.assign(new Error('Network Error'), { friendly: "Can't reach storage. Check your connection." }));
    xhr.onabort = () => reject(Object.assign(new Error('cancelled'), { cancelled: true }));
    signal.addEventListener('abort', () => xhr.abort());
    const body = new FormData();
    body.append('cacheControl', '3600');
    body.append('', file);
    xhr.send(body);
  });
  const { data } = await api.post<{ item: FileItem }>('/files/uploads/complete', { path: sign.path, name: file.name, mime: file.type, size: file.size, parent_id }, { signal });
  return data.item;
}

// ---------------------------------------------------------------------------
// File types
// ---------------------------------------------------------------------------

export type Category = 'folder' | 'pdf' | 'image' | 'video' | 'audio' | 'doc' | 'sheet' | 'slides' | 'text' | 'code' | 'archive' | 'other';

const EXT: Record<string, Category> = {
  pdf: 'pdf',
  png: 'image', jpg: 'image', jpeg: 'image', gif: 'image', webp: 'image', svg: 'image', bmp: 'image', heic: 'image', avif: 'image', ico: 'image',
  mp4: 'video', mov: 'video', webm: 'video', mkv: 'video', avi: 'video', m4v: 'video',
  mp3: 'audio', wav: 'audio', m4a: 'audio', ogg: 'audio', aac: 'audio', flac: 'audio',
  doc: 'doc', docx: 'doc', odt: 'doc', rtf: 'doc', pages: 'doc',
  xls: 'sheet', xlsx: 'sheet', csv: 'sheet', ods: 'sheet', numbers: 'sheet', tsv: 'sheet',
  ppt: 'slides', pptx: 'slides', odp: 'slides', key: 'slides',
  txt: 'text', md: 'text', log: 'text',
  json: 'code', js: 'code', ts: 'code', tsx: 'code', jsx: 'code', py: 'code', html: 'code', css: 'code', xml: 'code', sql: 'code', yml: 'code', yaml: 'code', tex: 'code', sh: 'code',
  zip: 'archive', rar: 'archive', '7z': 'archive', tar: 'archive', gz: 'archive',
};

export const extOf = (name: string) => {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
};

export function categoryOf(item: Pick<FileItem, 'kind' | 'name' | 'mime_type'>): Category {
  if (item.kind === 'folder') return 'folder';
  const byExt = EXT[extOf(item.name)];
  if (byExt) return byExt;
  const mime = item.mime_type || '';
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime.startsWith('text/')) return 'text';
  if (mime === 'application/pdf') return 'pdf';
  return 'other';
}

/** Icon path + colours per type. Colours are fixed hues that read on both themes. */
export const CATEGORY_META: Record<Category, { label: string; plural: string; icon: IconComp; tint: string; bar: string }> = {
  folder: { label: 'Folder', plural: 'Folders', tint: 'text-amber-300 bg-amber-400/10 ring-amber-400/25', bar: 'bg-amber-400',
    icon: I.folder },
  pdf: { label: 'PDF', plural: 'PDFs', tint: 'text-rose-300 bg-rose-400/10 ring-rose-400/25', bar: 'bg-rose-400',
    icon: I.pdf },
  image: { label: 'Image', plural: 'Images', tint: 'text-violet-300 bg-violet-400/10 ring-violet-400/25', bar: 'bg-violet-400',
    icon: I.image },
  video: { label: 'Video', plural: 'Videos', tint: 'text-pink-300 bg-pink-400/10 ring-pink-400/25', bar: 'bg-pink-400',
    icon: I.video },
  audio: { label: 'Audio', plural: 'Audio', tint: 'text-fuchsia-300 bg-fuchsia-400/10 ring-fuchsia-400/25', bar: 'bg-fuchsia-400',
    icon: I.audio },
  doc: { label: 'Document', plural: 'Documents', tint: 'text-sky-300 bg-sky-400/10 ring-sky-400/25', bar: 'bg-sky-400',
    icon: I.doc },
  sheet: { label: 'Spreadsheet', plural: 'Spreadsheets', tint: 'text-emerald-300 bg-emerald-400/10 ring-emerald-400/25', bar: 'bg-emerald-400',
    icon: I.sheet },
  slides: { label: 'Presentation', plural: 'Presentations', tint: 'text-orange-300 bg-orange-400/10 ring-orange-400/25', bar: 'bg-orange-400',
    icon: I.slides },
  text: { label: 'Text', plural: 'Text files', tint: 'text-gray-300 bg-white/[0.06] ring-white/15', bar: 'bg-gray-400',
    icon: I.text },
  code: { label: 'Code', plural: 'Code', tint: 'text-cyan-300 bg-cyan-400/10 ring-cyan-400/25', bar: 'bg-cyan-400',
    icon: I.code },
  archive: { label: 'Archive', plural: 'Archives', tint: 'text-yellow-300 bg-yellow-400/10 ring-yellow-400/25', bar: 'bg-yellow-400',
    icon: I.archive },
  other: { label: 'File', plural: 'Other', tint: 'text-gray-300 bg-white/[0.06] ring-white/15', bar: 'bg-gray-500',
    icon: I.other },
};

/** Type filters shown above the list (groups some categories together). */
export const TYPE_FILTERS: { value: string; label: string; match: Category[] }[] = [
  { value: 'folder', label: 'Folders', match: ['folder'] },
  { value: 'pdf', label: 'PDFs', match: ['pdf'] },
  { value: 'doc', label: 'Documents', match: ['doc', 'text'] },
  { value: 'sheet', label: 'Spreadsheets', match: ['sheet'] },
  { value: 'slides', label: 'Presentations', match: ['slides'] },
  { value: 'image', label: 'Images', match: ['image'] },
  { value: 'media', label: 'Video & audio', match: ['video', 'audio'] },
  { value: 'other', label: 'Other', match: ['code', 'archive', 'other'] },
];

/** Folder colours admins can pick. */
export const FOLDER_COLORS: Record<string, string> = {
  emerald: 'text-emerald-300 bg-emerald-400/10 ring-emerald-400/30',
  sky: 'text-sky-300 bg-sky-400/10 ring-sky-400/30',
  violet: 'text-violet-300 bg-violet-400/10 ring-violet-400/30',
  amber: 'text-amber-300 bg-amber-400/10 ring-amber-400/30',
  rose: 'text-rose-300 bg-rose-400/10 ring-rose-400/30',
  cyan: 'text-cyan-300 bg-cyan-400/10 ring-cyan-400/30',
  gray: 'text-gray-300 bg-white/[0.06] ring-white/15',
};
export const FOLDER_SWATCH: Record<string, string> = {
  emerald: 'bg-emerald-400', sky: 'bg-sky-400', violet: 'bg-violet-400', amber: 'bg-amber-400', rose: 'bg-rose-400', cyan: 'bg-cyan-400', gray: 'bg-gray-400',
};

export const tintOf = (item: FileItem) => (item.kind === 'folder' && item.color ? FOLDER_COLORS[item.color] : CATEGORY_META[categoryOf(item)].tint);

// What the built-in viewer can show.
export type PreviewKind = 'image' | 'pdf' | 'video' | 'audio' | 'text' | null;
export function previewKind(item: FileItem): PreviewKind {
  if (item.kind !== 'file') return null;
  const c = categoryOf(item);
  if (c === 'image' && extOf(item.name) !== 'heic') return 'image';
  if (c === 'pdf') return 'pdf';
  if (c === 'video' && ['mp4', 'webm', 'mov', 'm4v'].includes(extOf(item.name))) return 'video';
  if (c === 'audio') return 'audio';
  if ((c === 'text' || c === 'code' || ['csv', 'tsv'].includes(extOf(item.name))) && item.size_bytes <= 2 * 1024 * 1024) return 'text';
  return null;
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

export function formatBytes(bytes: number) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** i;
  return `${value >= 100 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
}

export function timeAgo(iso: string) {
  const diff = Date.now() - Date.parse(iso);
  const min = Math.round(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d === 1) return 'yesterday';
  if (d < 7) return `${d} days ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: new Date(iso).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
}

export const fullDate = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export const adminName = (id: string | null, admins: Admin[], me?: string | null) =>
  !id ? 'Someone' : id === me ? 'You' : admins.find(a => a.id === id)?.name || 'An admin';

export const ROLE_LABEL: Record<Role, string> = { viewer: 'Can view', editor: 'Can edit', owner: 'Owner' };

/** Saves a blob/URL download without leaving the page. */
export function triggerDownload(url: string, name?: string) {
  const a = document.createElement('a');
  a.href = url;
  if (name) a.download = name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}
