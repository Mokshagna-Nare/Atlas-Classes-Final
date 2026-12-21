import api from '../../../../../services/api';
import { supabase } from '../../../../../services/supabase';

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

export const filesApi = {
  load: () => api.get<FilesState>('/files').then(r => r.data),
  createFolder: (name: string, parent_id: string | null, color?: string | null) =>
    api.post<{ item: FileItem }>('/files/folders', { name, parent_id, color }).then(r => r.data.item),
  update: (id: string, changes: Partial<Pick<FileItem, 'name' | 'description' | 'color' | 'team_access'>>) =>
    api.patch<{ item: FileItem }>(`/files/${id}`, changes).then(r => r.data.item),
  move: (ids: string[], parent_id: string | null) => api.post('/files/move', { ids, parent_id }),
  trash: (ids: string[]) => api.post('/files/trash', { ids }),
  restore: (ids: string[]) => api.post('/files/restore', { ids }),
  remove: (ids: string[]) => api.post('/files/delete', { ids }),
  emptyTrash: () => api.post<{ deleted: number }>('/files/empty-trash').then(r => r.data.deleted),
  star: (id: string, starred: boolean) => api.post(`/files/${id}/star`, { starred }),
  copy: (id: string) => api.post<{ item: FileItem }>(`/files/${id}/copy`).then(r => r.data.item),
  share: (id: string, user_id: string, role: ShareRole | null) =>
    api.put<{ shares: Share[] }>(`/files/${id}/shares`, { user_id, role }).then(r => r.data.shares),
  url: (id: string, download = false) => api.get<{ url: string }>(`/files/${id}/url`, { params: download ? { download: 1 } : {} }).then(r => r.data.url),
  urls: (ids: string[]) => api.post<{ urls: Record<string, string> }>('/files/urls', { ids }).then(r => r.data.urls),
  link: (id: string, expires_in: number) => api.post<{ url: string; expires_at: string }>(`/files/${id}/link`, { expires_in }).then(r => r.data),
  activity: (id: string) => api.get<{ activity: Activity[] }>(`/files/${id}/activity`).then(r => r.data.activity),
};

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
export const CATEGORY_META: Record<Category, { label: string; plural: string; icon: string; tint: string; bar: string }> = {
  folder: { label: 'Folder', plural: 'Folders', tint: 'text-amber-300 bg-amber-400/10 ring-amber-400/25', bar: 'bg-amber-400',
    icon: 'M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z' },
  pdf: { label: 'PDF', plural: 'PDFs', tint: 'text-rose-300 bg-rose-400/10 ring-rose-400/25', bar: 'bg-rose-400',
    icon: 'M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m.75 12l3 3m0 0l3-3m-3 3v-6m-1.5-9H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z' },
  image: { label: 'Image', plural: 'Images', tint: 'text-violet-300 bg-violet-400/10 ring-violet-400/25', bar: 'bg-violet-400',
    icon: 'M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z' },
  video: { label: 'Video', plural: 'Videos', tint: 'text-pink-300 bg-pink-400/10 ring-pink-400/25', bar: 'bg-pink-400',
    icon: 'M3.375 19.5h17.25m-17.25 0a1.125 1.125 0 01-1.125-1.125M3.375 19.5h1.5C5.496 19.5 6 18.996 6 18.375m-3.75.125V5.625m0 12.75v-1.5c0-.621.504-1.125 1.125-1.125m18.375 2.625V5.625m0 12.75c0 .621-.504 1.125-1.125 1.125m1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125m0 3.75h-1.5A1.125 1.125 0 0118 18.375M20.625 4.5H3.375m17.25 0c.621 0 1.125.504 1.125 1.125M20.625 4.5h-1.5C18.504 4.5 18 5.004 18 5.625m3.75 0v1.5c0 .621-.504 1.125-1.125 1.125M3.375 4.5c-.621 0-1.125.504-1.125 1.125M3.375 4.5h1.5C5.496 4.5 6 5.004 6 5.625m-3.75 0v1.5c0 .621.504 1.125 1.125 1.125m0 0h1.5m-1.5 0c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125m1.5-3.75C5.496 8.25 6 7.746 6 7.125v-1.5M4.875 8.25C5.496 8.25 6 8.754 6 9.375v1.5m0-5.25v5.25m0-5.25C6 5.004 6.504 4.5 7.125 4.5h9.75c.621 0 1.125.504 1.125 1.125m1.125 2.625h1.5m-1.5 0A1.125 1.125 0 0118 7.125v-1.5m1.125 2.625c-.621 0-1.125.504-1.125 1.125v1.5m2.625-2.625c.621 0 1.125.504 1.125 1.125v1.5c0 .621-.504 1.125-1.125 1.125M18 5.625v5.25M7.125 12h9.75m-9.75 0A1.125 1.125 0 016 10.875M7.125 12C6.504 12 6 12.504 6 13.125m0-2.25C6 11.496 5.496 12 4.875 12M18 10.875c0 .621-.504 1.125-1.125 1.125M18 10.875c0 .621.504 1.125 1.125 1.125m-2.25 0c.621 0 1.125.504 1.125 1.125m-12 5.25v-5.25m0 5.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125m-12 0v-1.5c0-.621-.504-1.125-1.125-1.125M18 18.375v-5.25m0 5.25v-1.5c0-.621.504-1.125 1.125-1.125M18 13.125v1.5c0 .621.504 1.125 1.125 1.125M18 13.125c0-.621.504-1.125 1.125-1.125M6 13.125v1.5c0 .621-.504 1.125-1.125 1.125M6 13.125C6 12.504 5.496 12 4.875 12m-1.5 0h1.5m-1.5 0c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125M19.125 12h1.5m0 0c.621 0 1.125.504 1.125 1.125v1.5c0 .621-.504 1.125-1.125 1.125m-17.25 0h1.5m14.25 0h1.5' },
  audio: { label: 'Audio', plural: 'Audio', tint: 'text-fuchsia-300 bg-fuchsia-400/10 ring-fuchsia-400/25', bar: 'bg-fuchsia-400',
    icon: 'M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z' },
  doc: { label: 'Document', plural: 'Documents', tint: 'text-sky-300 bg-sky-400/10 ring-sky-400/25', bar: 'bg-sky-400',
    icon: 'M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z' },
  sheet: { label: 'Spreadsheet', plural: 'Spreadsheets', tint: 'text-emerald-300 bg-emerald-400/10 ring-emerald-400/25', bar: 'bg-emerald-400',
    icon: 'M3.375 19.5h17.25m-17.25 0a1.125 1.125 0 01-1.125-1.125M3.375 19.5h7.5c.621 0 1.125-.504 1.125-1.125m-9.75 0V5.625m0 12.75v-1.5c0-.621.504-1.125 1.125-1.125m18.375 2.625V5.625m0 12.75c0 .621-.504 1.125-1.125 1.125m1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125m0 3.75h-7.5A1.125 1.125 0 0112 18.375m9.75-12.75c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125m19.5 0v1.5c0 .621-.504 1.125-1.125 1.125M2.25 5.625v1.5c0 .621.504 1.125 1.125 1.125m0 0h17.25m-17.25 0h7.5c.621 0 1.125.504 1.125 1.125M3.375 8.25c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125m17.25-3.75h-7.5c-.621 0-1.125.504-1.125 1.125m8.625-1.125c.621 0 1.125.504 1.125 1.125v1.5c0 .621-.504 1.125-1.125 1.125m-17.25 0h7.5m-7.5 0c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125M12 10.875v-1.5m0 1.5c0 .621-.504 1.125-1.125 1.125M12 10.875c0 .621.504 1.125 1.125 1.125m-2.25 0c.621 0 1.125.504 1.125 1.125M13.125 12h7.5m-7.5 0c-.621 0-1.125.504-1.125 1.125M20.625 12c.621 0 1.125.504 1.125 1.125v1.5c0 .621-.504 1.125-1.125 1.125m-17.25 0h7.5M12 14.625v-1.5m0 1.5c0 .621-.504 1.125-1.125 1.125M12 14.625c0 .621.504 1.125 1.125 1.125m-2.25 0c.621 0 1.125.504 1.125 1.125m0 1.5v-1.5m0 0c0-.621.504-1.125 1.125-1.125m0 0h7.5' },
  slides: { label: 'Presentation', plural: 'Presentations', tint: 'text-orange-300 bg-orange-400/10 ring-orange-400/25', bar: 'bg-orange-400',
    icon: 'M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5M9 11.25v-5.5m3 5.5V8.25m3 3v-2' },
  text: { label: 'Text', plural: 'Text files', tint: 'text-gray-300 bg-white/[0.06] ring-white/15', bar: 'bg-gray-400',
    icon: 'M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z' },
  code: { label: 'Code', plural: 'Code', tint: 'text-cyan-300 bg-cyan-400/10 ring-cyan-400/25', bar: 'bg-cyan-400',
    icon: 'M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5' },
  archive: { label: 'Archive', plural: 'Archives', tint: 'text-yellow-300 bg-yellow-400/10 ring-yellow-400/25', bar: 'bg-yellow-400',
    icon: 'M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5m6 4.125l2.25 2.25m0 0l2.25 2.25M12 13.875l2.25-2.25M12 13.875l-2.25 2.25M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z' },
  other: { label: 'File', plural: 'Other', tint: 'text-gray-300 bg-white/[0.06] ring-white/15', bar: 'bg-gray-500',
    icon: 'M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z' },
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
export function triggerDownload(url: string) {
  const a = document.createElement('a');
  a.href = url;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}
