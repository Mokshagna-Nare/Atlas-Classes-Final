import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FolderTile } from '../../../../../components/appIcons';
import { PageHeader, primaryBtn, secondaryBtn } from '../../../../../components/ui/admin';
import { AdminAvatar, AvatarStack, FileGlyph, I, MenuItems, StarSolid, Toast, useMenu } from './FileParts';
import { Ico, IconComp } from './icons';
import { fillMissing, hasThumb, thumbOf } from './thumbs';
import { ConfirmDialog, MoveDialog, NameDialog, ShareDialog, ShareManyDialog } from './FileDialogs';
import FilePreview from './FilePreview';
import DetailsPanel from './DetailsPanel';
import { UploadTray, filesFromDrop, filesFromInput, useUploads } from './UploadTray';
import { ZipCards, useZips } from './ZipTray';
import { MAX_ZIP_BYTES, planZip, safeName } from './zip';
import ModalPortal from '../../../../../components/ModalPortal';
import {
  CATEGORY_META, Category, FileItem, FilesState, Share, ShareRole, TYPE_FILTERS, adminName, categoryOf, filesApi, firstLoad, formatBytes, isSetupError, messageOf,
  previewKind, rememberFiles, rememberedFiles, timeAgo, triggerDownload,
} from './fileModel';

// The Files section: a private file space for admins with folders, uploads, previews,
// stars, trash, and sharing with other admins.

type Section = 'mine' | 'shared' | 'recent' | 'starred' | 'trash';
type SortKey = 'name' | 'updated' | 'size' | 'type';
type View = 'grid' | 'list';

const SECTIONS: { id: Section; label: string; icon: IconComp }[] = [
  { id: 'mine', label: 'My files', icon: I.home },
  { id: 'shared', label: 'Shared with me', icon: I.share },
  { id: 'recent', label: 'Recent', icon: I.clock },
  { id: 'starred', label: 'Starred', icon: I.star },
  { id: 'trash', label: 'Trash', icon: I.trash },
];

const SEEN_KEY = 'atlas-files-shared-seen';
const DRAG_TYPE = 'application/x-atlas-files';

const readView = (): View => {
  try { return localStorage.getItem('atlas-files-view') === 'list' ? 'list' : 'grid'; } catch { return 'grid'; }
};

type Dialog =
  | { kind: 'folder' }
  | { kind: 'rename'; item: FileItem }
  | { kind: 'move'; items: FileItem[] }
  | { kind: 'share'; item: FileItem }
  | { kind: 'shareMany'; items: FileItem[] }
  | { kind: 'trash'; items: FileItem[] }
  | { kind: 'delete'; items: FileItem[] }
  | { kind: 'empty' };

const FilesPage: React.FC = () => {
  const [data, setData] = useState<FilesState | null>(rememberedFiles);
  const [loading, setLoading] = useState(() => !rememberedFiles());
  const [setupNeeded, setSetupNeeded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [section, setSection] = useState<Section>('mine');
  const [folderId, setFolderId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'name', dir: 1 });
  const [view, setView] = useState<View>(readView);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const anchor = useRef<string | null>(null);

  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [preview, setPreview] = useState<FileItem | null>(null);
  const [details, setDetails] = useState<FileItem | null>(null);
  const [toast, setToast] = useState<{ message: string; tone?: 'ok' | 'error'; action?: { label: string; run: () => void } } | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const thumbRequested = useRef(new Set<string>());
  const [dropping, setDropping] = useState(false);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [seenShares, setSeenShares] = useState<number>(() => Number(localStorage.getItem(SEEN_KEY) || 0));

  const fileInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const menu = useMenu();
  const busyOps = useRef(0);
  const loadSeq = useRef(0);

  const load = useCallback(async (first = false) => {
    const seq = ++loadSeq.current;
    try {
      const next = await (first ? firstLoad() : filesApi.load());
      // Skip results that are already out of date: a newer refresh is coming, or a change is still on its way to the server.
      if (seq !== loadSeq.current || busyOps.current > 0) return;
      setData(next);
      setSetupNeeded(false);
      setLoadError(null);
    } catch (err) {
      if (isSetupError(err)) setSetupNeeded(true);
      else setLoadError(messageOf(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(true); }, [load]);
  useEffect(() => { if (data) rememberFiles(data); }, [data]);
  useEffect(() => { try { localStorage.setItem('atlas-files-view', view); } catch { /* ignore */ } }, [view]);

  const say = useCallback((message: string, tone: 'ok' | 'error' = 'ok', action?: { label: string; run: () => void }) => setToast({ message, tone, action }), []);
  const closeToast = useCallback(() => setToast(null), []);
  const uploads = useUploads(useCallback(() => { load(); }, [load]), useCallback((m: string) => say(m, 'error'), [say]));
  const zips = useZips();

  // ---------------------------------------------------------------------------
  // Derived data
  // ---------------------------------------------------------------------------

  const me = data?.me || '';
  const admins = data?.admins || [];
  const items = data?.items || [];
  const byId = useMemo(() => new Map(items.map(i => [i.id, i])), [items]);
  const stars = useMemo(() => new Set(data?.stars || []), [data]);
  const sharesByItem = useMemo(() => {
    const m = new Map<string, Share[]>();
    for (const s of data?.shares || []) {
      if (!m.has(s.file_id)) m.set(s.file_id, []);
      m.get(s.file_id)!.push(s);
    }
    return m;
  }, [data]);
  const live = useMemo(() => items.filter(i => !i.in_trash), [items]);
  const childrenOf = useMemo(() => {
    const m = new Map<string, FileItem[]>();
    for (const i of live) if (i.parent_id) {
      if (!m.has(i.parent_id)) m.set(i.parent_id, []);
      m.get(i.parent_id)!.push(i);
    }
    return m;
  }, [live]);
  const sharedRoots = useMemo(() => live.filter(i => i.owner_id !== me && i.role !== 'owner' && (!i.parent_id || !byId.has(i.parent_id))), [live, me, byId]);

  const newShares = useMemo(
    () => (data?.shares || []).filter(s => s.user_id === me && Date.parse(s.created_at) > seenShares).length,
    [data, me, seenShares]
  );

  const trail = useMemo(() => {
    const out: FileItem[] = [];
    for (let cur = folderId ? byId.get(folderId) : undefined, n = 0; cur && n < 100; cur = cur.parent_id ? byId.get(cur.parent_id) : undefined, n++) out.unshift(cur);
    return out;
  }, [folderId, byId]);
  const currentFolder = trail[trail.length - 1] || null;

  // If the open folder disappears (deleted, trashed, unshared), step back to the section root.
  useEffect(() => {
    if (folderId && data && (!byId.has(folderId) || byId.get(folderId)!.in_trash)) setFolderId(null);
  }, [folderId, byId, data]);

  const searching = search.trim().length > 0;
  const listing = useMemo(() => {
    let list: FileItem[];
    const q = search.trim().toLowerCase();
    if (searching) list = (section === 'trash' ? items.filter(i => i.trashed_at) : live).filter(i => i.name.toLowerCase().includes(q) || i.description.toLowerCase().includes(q));
    else if (section === 'trash') list = items.filter(i => i.trashed_at);
    else if (section === 'recent') list = live.filter(i => i.kind === 'file').sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at)).slice(0, 60);
    else if (section === 'starred') list = live.filter(i => stars.has(i.id));
    else if (folderId) list = childrenOf.get(folderId) || [];
    else if (section === 'shared') list = sharedRoots;
    else list = live.filter(i => !i.parent_id && i.owner_id === me);

    if (typeFilter) {
      const match = TYPE_FILTERS.find(t => t.value === typeFilter)?.match || [];
      list = list.filter(i => match.includes(categoryOf(i)));
    }
    if (section === 'recent' && !searching) return list;
    const cmp = (a: FileItem, b: FileItem) => {
      if (a.kind !== b.kind) return a.kind === 'folder' ? -1 : 1;
      let r = 0;
      if (sort.key === 'name') r = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
      else if (sort.key === 'updated') r = Date.parse(a.updated_at) - Date.parse(b.updated_at);
      else if (sort.key === 'size') r = (a.kind === 'folder' ? (childrenOf.get(a.id)?.length || 0) : a.size_bytes) - (b.kind === 'folder' ? (childrenOf.get(b.id)?.length || 0) : b.size_bytes);
      else r = CATEGORY_META[categoryOf(a)].label.localeCompare(CATEGORY_META[categoryOf(b)].label) || a.name.localeCompare(b.name);
      return r * sort.dir;
    };
    return [...list].sort(cmp);
  }, [search, searching, section, items, live, stars, folderId, childrenOf, sharedRoots, me, typeFilter, sort]);

  const folders = listing.filter(i => i.kind === 'folder');
  const files = listing.filter(i => i.kind === 'file');
  const previewable = files.filter(f => !f.in_trash);

  // Where uploads / new folders go from the current screen.
  const uploadTarget = useMemo(() => {
    if (!searching && currentFolder && (section === 'mine' || section === 'shared')) {
      if (currentFolder.id.startsWith('pending-')) return { id: null, label: currentFolder.name, ok: false };
      return currentFolder.role !== 'viewer' ? { id: currentFolder.id as string | null, label: currentFolder.name, ok: true } : { id: null, label: currentFolder.name, ok: false };
    }
    return { id: null, label: 'My files', ok: true };
  }, [searching, currentFolder, section]);

  // Small previews for the images and PDFs on screen (see thumbs.ts).
  useEffect(() => {
    for (const item of listing.filter(i => hasThumb(i) && !i.in_trash && !thumbRequested.current.has(i.id)).slice(0, 100)) {
      thumbRequested.current.add(item.id);
      thumbOf(item).then(url => { if (url) setThumbs(t => ({ ...t, [item.id]: url })); });
    }
  }, [listing]);

  // Then, after a moment, previews for older files in other folders.
  const ready = !!data;
  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => { const now = rememberedFiles(); if (now) fillMissing(now.items, now.me); }, 6000);
    return () => window.clearTimeout(t);
  }, [ready]);

  // Selection is per screen.
  useEffect(() => { setSelected(new Set()); anchor.current = null; }, [section, folderId, search, typeFilter]);
  useEffect(() => {
    if (section === 'shared' && newShares) {
      const now = Date.now();
      localStorage.setItem(SEEN_KEY, String(now));
      const t = window.setTimeout(() => setSeenShares(now), 1500);
      return () => window.clearTimeout(t);
    }
  }, [section, newShares]);

  const selectedItems = listing.filter(i => selected.has(i.id));

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------

  const goSection = (s: Section) => { setSection(s); setFolderId(null); setSearch(''); };
  const openFolder = (f: FileItem) => {
    let top = f;
    for (let cur: FileItem | undefined = f; cur; cur = cur.parent_id ? byId.get(cur.parent_id) : undefined) top = cur;
    setSection(top.owner_id === me && !top.parent_id ? 'mine' : 'shared');
    setFolderId(f.id);
    setSearch('');
  };
  const open = (item: FileItem) => {
    if (item.id.startsWith('pending-') && item.kind === 'folder') { setFolderId(item.id); setSection('mine'); return; }
    if (item.in_trash) return setDetails(item);
    if (item.kind === 'folder') openFolder(item);
    else setPreview(item);
  };

  /** Change items on screen right away; the server result replaces this on the next refresh. */
  const patch = (ids: string[], change: (i: FileItem) => Partial<FileItem>) => {
    const set = new Set(ids);
    setData(d => d && { ...d, items: d.items.map(i => (set.has(i.id) ? { ...i, ...change(i) } : i)) });
  };
  /** Items below these folders, so trashing or moving a folder updates its contents too. */
  const withDescendants = (ids: string[]) => {
    const out = new Set(ids);
    let grew = true;
    while (grew) { grew = false; for (const i of items) if (i.parent_id && out.has(i.parent_id) && !out.has(i.id)) { out.add(i.id); grew = true; } }
    return [...out];
  };

  // Optimistic: the screen updates first, the server confirms in the background,
  // and anything it rejects is put back with an error message.
  const run = (work: () => Promise<unknown>, success?: string, action?: { label: string; run: () => void }, optimistic?: () => void) => {
    optimistic?.();
    if (success) say(success, 'ok', action);
    busyOps.current++;
    const done = () => { busyOps.current--; load(); };
    const before = data; // put back at once if the change fails, even when a refresh can't get through
    return work().then(done, err => { if (optimistic && before) setData(before); say(messageOf(err), 'error'); done(); });
  };

  const createFolder = (name: string, color: string | null) => {
    const parent = uploadTarget.ok ? uploadTarget.id : null;
    const taken = new Set(live.filter(i => i.parent_id === parent && (parent || i.owner_id === me)).map(i => i.name.toLowerCase()));
    let finalName = name;
    for (let n = 2; taken.has(finalName.toLowerCase()); n++) finalName = `${name} (${n})`;
    const now = new Date().toISOString();
    const tempId = `pending-${Date.now()}`;
    const temp: FileItem = {
      id: tempId, kind: 'folder', name: finalName, parent_id: parent, owner_id: me, mime_type: null, size_bytes: 0, description: '',
      color, team_access: null, trashed_at: null, trashed_by: null, created_at: now, updated_at: now, role: 'owner', in_trash: false,
    } as FileItem;
    setData(d => d && { ...d, items: [...d.items, temp] });
    say(`Created "${finalName}"`);
    busyOps.current++;
    filesApi.createFolder(name, parent, color).finally(() => { busyOps.current--; }).then(
      real => {
        setData(d => d && { ...d, items: d.items.map(i => (i.id === tempId ? { ...real, role: 'owner', in_trash: false } : i)) });
        setFolderId(f => (f === tempId ? real.id : f));
      },
      err => { setData(d => d && { ...d, items: d.items.filter(i => i.id !== tempId) }); say(messageOf(err), 'error'); },
    );
  };

  /** One file downloads as it is; several files, or a folder, download as one ZIP. */
  const download = async (list: FileItem[]) => {
    if (list.length === 1 && list[0].kind === 'file') {
      try { triggerDownload(await filesApi.url(list[0].id, true)); } catch (err) { say(messageOf(err), 'error'); }
      return;
    }
    const plan = planZip(list, childrenOf);
    if (!plan.files.length) return say(list.length === 1 ? 'This folder has no files to download.' : 'There are no files to download in these folders.', 'error');
    if (plan.bytes > MAX_ZIP_BYTES) return say(`That's ${formatBytes(plan.bytes)}. One ZIP can hold up to ${formatBytes(MAX_ZIP_BYTES)}, so choose fewer files.`, 'error');
    const today = new Date();
    const date = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map(n => String(n).padStart(2, '0')).join('-');
    const label = list.length === 1 ? list[0].name : !searching && currentFolder ? currentFolder.name : `Atlas files ${date}`;
    zips.start(plan, `${safeName(label)}.zip`);
  };

  const toggleStar = (list: FileItem[]) => {
    const makeStarred = list.some(i => !stars.has(i.id));
    // Show it at once; the server catches up.
    setData(d => d && { ...d, stars: makeStarred ? [...new Set([...d.stars, ...list.map(i => i.id)])] : d.stars.filter(id => !list.some(i => i.id === id)) });
    busyOps.current++;
    filesApi.star(list.map(i => i.id), makeStarred)
      .catch(err => say(messageOf(err), 'error'))
      .finally(() => { busyOps.current--; load(); });
  };

  const moveTo = (ids: string[], parentId: string | null, label: string) => {
    setSelected(new Set());
    return run(() => filesApi.move(ids, parentId), `Moved ${ids.length === 1 ? `"${byId.get(ids[0])?.name}"` : `${ids.length} items`} to ${label}`, undefined,
      () => patch(ids, () => ({ parent_id: parentId, updated_at: new Date().toISOString() })));
  };

  const trash = (list: FileItem[]) => {
    const ids = list.map(i => i.id);
    const now = new Date().toISOString();
    const below = withDescendants(ids).filter(id => !ids.includes(id));
    return run(() => filesApi.trash(ids), `${ids.length === 1 ? `"${list[0].name}"` : `${ids.length} items`} moved to the trash`, {
      label: 'Undo', run: () => restore(ids.map(id => byId.get(id)!).filter(Boolean), 'Restored'),
    }, () => { patch(ids, () => ({ trashed_at: now, trashed_by: me, in_trash: true })); patch(below, () => ({ in_trash: true })); });
  };

  const restore = (list: FileItem[], message?: string) => {
    const ids = list.map(i => i.id);
    return run(() => filesApi.restore(ids), message || `Restored ${list.length === 1 ? `"${list[0].name}"` : `${list.length} items`}`, undefined,
      () => { patch(ids, () => ({ trashed_at: null, trashed_by: null, in_trash: false })); patch(withDescendants(ids), i => (i.trashed_at ? {} : { in_trash: false })); setSelected(new Set()); });
  };

  /** Share, change or stop sharing several items with one admin. */
  const shareMany = (ids: string[], userId: string, role: ShareRole | null) => {
    if (!ids.length) return;
    const who = adminName(userId, admins, me);
    const what = ids.length === 1 ? '1 item' : `${ids.length} items`;
    const set = new Set(ids);
    const now = new Date().toISOString();
    return run(() => filesApi.shareMany(ids, userId, role), role ? `${who} can ${role === 'editor' ? 'edit' : 'view'} ${what}` : `${who} removed from ${what}`, undefined,
      () => setData(d => d && {
        ...d,
        shares: [
          ...d.shares.filter(s => s.user_id !== userId || !set.has(s.file_id)),
          ...(role ? ids.map(file_id => ({ file_id, user_id: userId, role, shared_by: me, created_at: now })) : []),
        ],
      }));
  };
  const shareTeam = (ids: string[], role: ShareRole | null) =>
    run(() => filesApi.shareTeam(ids, role), role ? `Every admin can ${role === 'editor' ? 'edit' : 'view'} ${ids.length} items` : 'Admin team access turned off', undefined, () => patch(ids, () => ({ team_access: role })));

  const copy = (item: FileItem) => run(() => filesApi.copy(item.id), `Copying "${item.name}"…`);

  const startUpload = (picked: ReturnType<typeof filesFromInput>) => {
    if (!picked.length || !data) return;
    if (!uploadTarget.ok) return say(`You can only view "${uploadTarget.label}", so files can't be added to it.`, 'error');
    uploads.add(picked, uploadTarget.id, uploadTarget.label, data.usage.max_file_bytes);
  };

  const itemMenu = (item: FileItem): MenuItems => {
    if (item.in_trash) {
      const canRestore = item.role === 'owner' || item.trashed_by === me;
      return [
        { label: 'Restore', icon: I.restore, onSelect: () => restore([item]), disabled: !canRestore },
        { label: 'Details', icon: I.info, onSelect: () => setDetails(item) },
        'divider',
        { label: 'Delete forever', icon: I.trash, tone: 'danger', onSelect: () => setDialog({ kind: 'delete', items: [item] }), disabled: item.role !== 'owner' },
      ];
    }
    const edit = item.role !== 'viewer';
    const out: MenuItems = [
      { label: item.kind === 'folder' ? 'Open' : previewKind(item) ? 'Preview' : 'Open', icon: item.kind === 'folder' ? I.move : I.eye, onSelect: () => open(item), hint: '↵' },
    ];
    out.push({ label: item.kind === 'file' ? 'Download' : 'Download as ZIP', icon: I.download, onSelect: () => download([item]) });
    out.push(
      'divider',
      { label: edit ? 'Share' : 'See who has access', icon: I.userPlus, onSelect: () => setDialog({ kind: 'share', item }) },
      { label: stars.has(item.id) ? 'Remove star' : 'Add star', icon: I.star, onSelect: () => toggleStar([item]) },
    );
    if (edit) {
      out.push(
        { label: item.kind === 'folder' ? 'Rename & colour' : 'Rename', icon: I.edit, onSelect: () => setDialog({ kind: 'rename', item }), hint: 'F2' },
        { label: 'Move to…', icon: I.move, onSelect: () => setDialog({ kind: 'move', items: [item] }) },
      );
    }
    if (item.kind === 'file') out.push({ label: 'Make a copy', icon: I.copy, onSelect: () => copy(item) });
    out.push({ label: 'Details', icon: I.info, onSelect: () => setDetails(item) });
    if (edit) out.push('divider', { label: 'Move to trash', icon: I.trash, tone: 'danger', onSelect: () => setDialog({ kind: 'trash', items: [item] }), hint: 'Del' });
    return out;
  };

  const newMenu: MenuItems = [
    { label: 'New folder', icon: I.folderPlus, onSelect: () => setDialog({ kind: 'folder' }) },
    'divider',
    { label: 'Upload files', icon: I.upload, onSelect: () => fileInput.current?.click() },
    { label: 'Upload a folder', icon: I.folderUp, onSelect: () => folderInput.current?.click() },
  ];

  // ---------------------------------------------------------------------------
  // Selection, keyboard, drag and drop
  // ---------------------------------------------------------------------------

  // One click opens (folders open, files preview). Selecting is done with the tick box,
  // or Ctrl/Cmd/Shift-click; once something is selected, clicks add to the selection.
  const onItemClick = (e: React.MouseEvent, item: FileItem) => {
    if (!selected.size && !e.shiftKey && !e.metaKey && !e.ctrlKey) return open(item);
    const ids = listing.map(i => i.id);
    if (e.shiftKey && anchor.current && ids.includes(anchor.current)) {
      const [a, b] = [ids.indexOf(anchor.current), ids.indexOf(item.id)].sort((x, y) => x - y);
      setSelected(new Set(ids.slice(a, b + 1)));
      return;
    }
    setSelected(s => { const n = new Set(s); n.has(item.id) ? n.delete(item.id) : n.add(item.id); return n; });
    anchor.current = item.id;
  };
  const toggleOne = (item: FileItem) => {
    setSelected(s => { const n = new Set(s); n.has(item.id) ? n.delete(item.id) : n.add(item.id); return n; });
    anchor.current = item.id;
  };

  // Select all: everything on this screen (respects the search and type filter), or one kind of it.
  const selectable = listing.filter(i => !i.id.startsWith('pending-'));
  const selectOnly = (list: FileItem[]) => { setSelected(new Set(list.map(i => i.id))); anchor.current = null; };
  const allSelected = selectable.length > 0 && selectable.every(i => selected.has(i.id));
  const toggleAll = () => selectOnly(allSelected ? [] : selectable);
  const selectMenu = (): MenuItems => {
    const kinds = new Map<Category, FileItem[]>();
    for (const i of selectable) kinds.set(categoryOf(i), [...(kinds.get(categoryOf(i)) || []), i]);
    const onlyFiles = selectable.filter(i => i.kind === 'file');
    const out: MenuItems = [{ label: 'Everything here', icon: I.check, hint: String(selectable.length), onSelect: () => selectOnly(selectable) }];
    if (kinds.size > 1) {
      out.push('divider');
      if (kinds.has('folder') && kinds.size > 2) out.push({ label: 'All files', icon: I.other, hint: String(onlyFiles.length), onSelect: () => selectOnly(onlyFiles) });
      for (const [kind, list] of kinds) out.push({ label: CATEGORY_META[kind].plural, icon: CATEGORY_META[kind].icon, hint: String(list.length), onSelect: () => selectOnly(list) });
    }
    if (selected.size) out.push('divider', { label: 'Clear selection', icon: I.close, onSelect: () => selectOnly([]) });
    return out;
  };

  const blocked = !!(dialog || preview || details);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (blocked || e.defaultPrevented) return;
      const t = e.target as HTMLElement;
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
      if (e.key === '/' && !typing) { e.preventDefault(); searchRef.current?.focus(); return; }
      if (typing) return;
      const sel = listing.filter(i => selected.has(i.id));
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); selectOnly(selectable); }
      else if (e.key === 'Escape' && sel.length) setSelected(new Set());
      else if (e.key === 'Enter' && sel.length === 1) open(sel[0]);
      else if (e.key === 'F2' && sel.length === 1 && sel[0].role !== 'viewer' && !sel[0].in_trash) setDialog({ kind: 'rename', item: sel[0] });
      else if ((e.key === 'Delete' || e.key === 'Backspace') && sel.length) {
        if (section === 'trash') { if (sel.every(i => i.role === 'owner')) setDialog({ kind: 'delete', items: sel }); }
        else if (sel.every(i => i.role !== 'viewer')) setDialog({ kind: 'trash', items: sel });
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const dragProps = (item: FileItem) => ({
    draggable: !item.in_trash && item.role !== 'viewer',
    onDragStart: (e: React.DragEvent) => {
      const ids = selected.has(item.id) ? [...selected] : [item.id];
      e.dataTransfer.setData(DRAG_TYPE, JSON.stringify(ids));
      e.dataTransfer.effectAllowed = 'move';
    },
  });
  const dropProps = (target: FileItem | null, label: string, id: string) => ({
    onDragOver: (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
      if (target && (target.role === 'viewer' || target.kind !== 'folder' || selected.has(target.id))) return;
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'move';
      setDropTarget(id);
    },
    onDragLeave: () => setDropTarget(t => (t === id ? null : t)),
    onDrop: (e: React.DragEvent) => {
      const raw = e.dataTransfer.getData(DRAG_TYPE);
      setDropTarget(null);
      if (!raw) return;
      e.preventDefault();
      e.stopPropagation();
      const ids: string[] = JSON.parse(raw).filter((x: string) => x !== target?.id);
      if (ids.length) moveTo(ids, target?.id ?? null, label);
    },
  });

  // Files dragged in from the computer.
  const dragDepth = useRef(0);
  const pageDrop = {
    onDragEnter: (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return;
      dragDepth.current++;
      setDropping(true);
    },
    onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } },
    onDragLeave: (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return;
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (!dragDepth.current) setDropping(false);
    },
    onDrop: async (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return;
      e.preventDefault();
      dragDepth.current = 0;
      setDropping(false);
      startUpload(await filesFromDrop(e.dataTransfer));
    },
  };

  // ---------------------------------------------------------------------------
  // Rendering helpers
  // ---------------------------------------------------------------------------

  const locationOf = (item: FileItem) => {
    const names: string[] = [];
    let top: FileItem = item;
    for (let cur = item.parent_id ? byId.get(item.parent_id) : undefined, n = 0; cur && n < 100; cur = cur.parent_id ? byId.get(cur.parent_id) : undefined, n++) { names.unshift(cur.name); top = cur; }
    const root = top.owner_id === me && !top.parent_id ? 'My files' : 'Shared with me';
    return [root, ...names].join(' / ');
  };
  /** Shares on the folders above an item, which reach the item too. */
  const inheritedOf = (item: FileItem) => {
    const out: { from: FileItem; shares: Share[] }[] = [];
    for (let cur = item.parent_id ? byId.get(item.parent_id) : undefined, n = 0; cur && n < 100; cur = cur.parent_id ? byId.get(cur.parent_id) : undefined, n++) {
      const s = sharesByItem.get(cur.id);
      if (s?.length) out.push({ from: cur, shares: s });
    }
    return out;
  };
  const isShared = (item: FileItem) => !!(item.team_access || sharesByItem.get(item.id)?.length);
  const sharedWith = (item: FileItem) => (sharesByItem.get(item.id) || []).map(s => s.user_id);
  const sub = (item: FileItem) =>
    item.kind === 'folder'
      ? `${childrenOf.get(item.id)?.length || 0} item${(childrenOf.get(item.id)?.length || 0) === 1 ? '' : 's'}`
      : `${formatBytes(item.size_bytes)} · ${timeAgo(item.updated_at)}`;

  const check = (item: FileItem, className = '') => (
    <button type="button" role="checkbox" aria-checked={selected.has(item.id)} aria-label={`Select ${item.name}`}
      onClick={e => { e.stopPropagation(); toggleOne(item); }}
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md ring-1 ring-inset transition ${selected.has(item.id) ? 'bg-emerald-400 text-gray-950 ring-emerald-400' : 'bg-black/30 text-transparent ring-white/25 hover:ring-white/50 light:bg-paper light:ring-gray-600'} ${className}`}>
      <Ico i={I.check} className="h-3 w-3" />
    </button>
  );

  const selectAllBtn = (
    <span className="flex shrink-0 items-center rounded-xl ring-1 ring-inset ring-white/10 light:ring-gray-700">
      <button type="button" role="checkbox" aria-checked={allSelected ? true : selected.size ? 'mixed' : false} onClick={toggleAll}
        className="flex h-9 items-center gap-2 rounded-l-xl pl-2.5 pr-2 text-xs font-semibold text-gray-300 transition hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60">
        <span className={`flex h-[18px] w-[18px] items-center justify-center rounded-md ring-1 ring-inset transition ${selected.size ? 'bg-emerald-400 text-gray-950 ring-emerald-400' : 'bg-black/30 text-transparent ring-white/25 light:bg-paper light:ring-gray-600'}`}>
          {selected.size && !allSelected ? <span className="h-0.5 w-2 rounded-full bg-gray-950" /> : <Ico i={I.check} className="h-3 w-3" />}
        </span>
        Select all
      </button>
      <button type="button" aria-label="Choose what to select" aria-haspopup="menu" onClick={e => menu.fromButton(e, selectMenu())}
        className="flex h-9 w-7 items-center justify-center rounded-r-xl border-l border-white/10 text-gray-400 transition hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 light:border-gray-700">
        <Ico i={I.chevronDown} className="h-4 w-4" />
      </button>
    </span>
  );

  const moreBtn = (item: FileItem) => item.id.startsWith('pending-') ? (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center" aria-label="Creating…">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-400/30 border-t-emerald-400" />
    </span>
  ) : (
    <button type="button" aria-label={`Actions for ${item.name}`} onClick={e => menu.fromButton(e, itemMenu(item))}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60">
      <Ico i={I.dots} className="h-5 w-5" />
    </button>
  );

  const badges = (item: FileItem) => (
    <>
      {stars.has(item.id) && <StarSolid className="h-3.5 w-3.5 shrink-0 text-amber-300" />}
      {isShared(item) && <span title="Shared"><Ico i={I.share} className="h-3.5 w-3.5 shrink-0 text-gray-500" /></span>}
    </>
  );

  const cardState = (item: FileItem) => {
    const sel = selected.has(item.id);
    const drop = dropTarget === item.id;
    return drop
      ? 'ring-2 ring-emerald-400 bg-emerald-400/10 scale-[1.02]'
      : sel
        ? 'ring-2 ring-emerald-400/70 bg-emerald-400/[0.07] light:bg-brand-pale'
        : 'ring-1 ring-white/[0.07] hover:ring-white/20 bg-gray-900/60 light:bg-paper light:ring-gray-700 light:hover:ring-gray-600';
  };

  const commonProps = (item: FileItem) => ({
    onClick: (e: React.MouseEvent) => onItemClick(e, item),
    onContextMenu: (e: React.MouseEvent) => { if (!item.id.startsWith('pending-')) menu.fromPointer(e, itemMenu(item)); else e.preventDefault(); },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.target !== e.currentTarget) return;
      if (e.key === ' ') { e.preventDefault(); toggleOne(item); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); open(item); }
    },
    tabIndex: 0,
    'aria-selected': selected.has(item.id),
    ...dragProps(item),
    ...(item.kind === 'folder' && !item.in_trash ? dropProps(item, item.name, item.id) : {}),
  });

  const FolderCard = (item: FileItem) => (
    <div key={item.id} role="option" {...commonProps(item)}
      className={`group relative flex cursor-pointer select-none items-center gap-3 rounded-2xl px-3 py-3 ring-inset transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 ${cardState(item)}`}>
      {check(item, `absolute -left-1.5 -top-1.5 z-10 shadow ${selected.size || selected.has(item.id) ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'}`)}
      <FileGlyph item={item} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-white"><span className="truncate">{item.name}</span>{badges(item)}</p>
        <p className="truncate text-[11px] text-gray-500">{searching || section === 'starred' ? locationOf(item) : sub(item)}</p>
      </div>
      {moreBtn(item)}
    </div>
  );

  const FileCard = (item: FileItem) => {
    const thumb = thumbs[item.id];
    const owner = item.owner_id !== me;
    return (
      <div key={item.id} role="option" {...commonProps(item)}
        className={`group relative flex cursor-pointer select-none flex-col overflow-hidden rounded-2xl ring-inset transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_20px_40px_-24px_rgb(var(--shadow-rgb)/calc(0.9*var(--shadow-k)))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 ${cardState(item)}`}>
        {check(item, `absolute left-2.5 top-2.5 z-10 shadow ${selected.size || selected.has(item.id) ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'}`)}
        <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-gradient-to-br from-white/[0.04] to-transparent light:from-gray-950 light:to-gray-900">
          {thumb
            ? previewKind(item) === 'pdf'
              ? <>
                  <img src={thumb} alt="" loading="lazy" className="keep-original-colors absolute inset-x-4 top-4 w-[calc(100%-2rem)] rounded-t-md bg-white object-cover object-top shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)] ring-1 ring-black/10 transition-transform duration-500 group-hover:-translate-y-1" style={{ height: 'calc(100% - 1rem)' }} />
                  <span className="absolute bottom-2 left-2 rounded-md bg-rose-500 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white shadow">PDF</span>
                </>
              : <img src={thumb} alt="" loading="lazy" className="keep-original-colors h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
            : <FileGlyph item={item} size="lg" />}
          {stars.has(item.id) && <span className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/50 backdrop-blur"><StarSolid className="h-3.5 w-3.5 text-amber-300" /></span>}
        </div>
        <div className="flex items-center gap-2.5 border-t border-white/[0.06] px-3 py-2.5 light:border-gray-700">
          <FileGlyph item={item} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-white" title={item.name}>{item.name}</p>
            <p className="flex items-center gap-1 truncate text-[11px] text-gray-500">
              {isShared(item) && <Ico i={I.share} className="h-3 w-3 shrink-0" />}
              {searching || section === 'starred' || section === 'recent' ? locationOf(item) : section === 'trash' && item.trashed_at ? `Trashed ${timeAgo(item.trashed_at)}` : owner ? `${adminName(item.owner_id, admins, me)} · ${formatBytes(item.size_bytes)}` : sub(item)}
            </p>
          </div>
          {moreBtn(item)}
        </div>
      </div>
    );
  };

  const sortHeader = (key: SortKey, label: string, className = '') => (
    <button type="button" onClick={() => setSort(s => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : key === 'name' || key === 'type' ? 1 : -1 }))}
      className={`flex items-center gap-1 text-left text-[10px] font-black uppercase tracking-[0.16em] transition hover:text-white ${sort.key === key ? 'text-gray-200' : 'text-gray-500'} ${className}`}>
      {label}
      {sort.key === key && <Ico i={I.chevronDown} className={`h-3 w-3 transition-transform ${sort.dir === 1 ? 'rotate-180' : ''}`} />}
    </button>
  );

  const ListRow = (item: FileItem) => (
    <div key={item.id} role="option" {...commonProps(item)}
      className={`group grid cursor-pointer select-none grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-3 py-2 transition md:grid-cols-[auto_minmax(0,1fr)_9rem_8rem_6rem_5.5rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-400/70 ${
        dropTarget === item.id ? 'bg-emerald-400/10 ring-2 ring-inset ring-emerald-400' : selected.has(item.id) ? 'bg-emerald-400/[0.08] light:bg-brand-pale' : 'hover:bg-white/[0.04] light:hover:bg-gray-950'}`}>
      <div className="flex items-center gap-3">
        {check(item, selected.size || selected.has(item.id) ? '' : 'opacity-0 group-hover:opacity-100 focus:opacity-100')}
        <FileGlyph item={item} size="sm" thumb={thumbs[item.id]} />
      </div>
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-sm font-medium text-white"><span className="truncate">{item.name}</span>{badges(item)}</p>
        {(searching || section === 'starred' || section === 'recent') && <p className="truncate text-[11px] text-gray-500">{locationOf(item)}</p>}
      </div>
      <div className="hidden min-w-0 items-center gap-2 md:flex">
        <AdminAvatar id={item.owner_id} admins={admins} me={me} />
        <span className="truncate text-xs text-gray-400">{adminName(item.owner_id, admins, me)}</span>
      </div>
      <span className="hidden text-xs text-gray-400 md:block" title={new Date(item.trashed_at || item.updated_at).toLocaleString('en-IN')}>{timeAgo(section === 'trash' && item.trashed_at ? item.trashed_at : item.updated_at)}</span>
      <span className="hidden text-xs tabular-nums text-gray-400 md:block">{item.kind === 'folder' ? sub(item) : formatBytes(item.size_bytes)}</span>
      <div className="flex items-center justify-end gap-1">
        {sharedWith(item).length > 0 && <span className="hidden lg:block"><AvatarStack ids={sharedWith(item)} admins={admins} me={me} /></span>}
        {moreBtn(item)}
      </div>
    </div>
  );

  // ---------------------------------------------------------------------------
  // Layout
  // ---------------------------------------------------------------------------

  if (setupNeeded) {
    return (
      <div className="space-y-6">
        <PageHeader icon={FolderTile} title="Files" subtitle="Upload, organise and share files with other admins" />
        <div className="max-w-2xl space-y-3 rounded-2xl bg-amber-400/[0.06] p-5 text-sm text-amber-100 ring-1 ring-inset ring-amber-400/25 light:text-amber-900">
          <p className="font-bold">Files needs a one-time database setup</p>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Open Supabase → <b>SQL Editor</b> → <b>New query</b>.</li>
            <li>Paste the contents of <code className="rounded bg-black/30 px-1 light:bg-amber-100">backend/migrations/007_admin_files.sql</code> and click <b>Run</b>.</li>
            <li>Come back here and click Retry.</li>
          </ol>
          <button type="button" onClick={() => { setLoading(true); load(); }} className={`${secondaryBtn} px-4 py-2 text-xs`}>Retry</button>
        </div>
      </div>
    );
  }

  const usage = data?.usage;
  const myFiles = live.filter(i => i.kind === 'file' && i.owner_id === me);
  const breakdown = (Object.keys(CATEGORY_META) as Category[])
    .filter(c => c !== 'folder')
    .map(c => ({ c, bytes: myFiles.filter(f => categoryOf(f) === c).reduce((s, f) => s + f.size_bytes, 0) }))
    .filter(b => b.bytes > 0)
    .sort((a, b) => b.bytes - a.bytes);
  const myTotal = breakdown.reduce((s, b) => s + b.bytes, 0) || 1;

  const heading = searching
    ? `Results for "${search.trim()}"`
    : section === 'mine' || section === 'shared'
      ? currentFolder?.name || SECTIONS.find(s => s.id === section)!.label
      : SECTIONS.find(s => s.id === section)!.label;

  const emptyText: Record<Section, { title: string; body: string; icon: IconComp }> = {
    mine: { title: currentFolder ? 'This folder is empty' : 'Your file space is ready', body: 'Drag files or folders here, or use New to upload.', icon: I.upload },
    shared: { title: currentFolder ? 'This folder is empty' : 'Nothing shared with you yet', body: currentFolder ? (uploadTarget.ok ? 'Drag files here to add them.' : 'Files added by its owner will show here.') : 'When another admin shares a file or folder with you, it appears here.', icon: I.share },
    recent: { title: 'No recent files', body: 'Files you and other admins add or change show up here.', icon: I.clock },
    starred: { title: 'No starred items', body: 'Star files and folders you use often to find them quickly.', icon: I.star },
    trash: { title: 'Trash is empty', body: `Items in the trash are deleted for good after ${data?.trash_days || 30} days.`, icon: I.trash },
  };
  const empty = searching ? { title: 'No matches', body: 'Try a different name, or clear the type filter.', icon: I.search } : emptyText[section];

  const zipSelection = selectedItems.length > 1 || selectedItems[0]?.kind === 'folder';
  const bulkEdit = selectedItems.length > 0 && selectedItems.every(i => i.role !== 'viewer');

  return (
    <div className="space-y-6" {...pageDrop}>
      <PageHeader
        icon={FolderTile}
        title="Files"
        subtitle="Upload, organise and share files with other admins"
        aside={
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => fileInput.current?.click()} className={`${secondaryBtn} h-11 px-4 text-sm`}><Ico i={I.upload} /> Upload</button>
            <button type="button" onClick={e => menu.fromButton(e, newMenu)} className={`${primaryBtn} h-11 px-5 text-sm`}><Ico i={I.plus} /> New</button>
          </div>
        }
      />
      <input ref={fileInput} type="file" multiple hidden onChange={e => { startUpload(filesFromInput(e.target.files)); e.target.value = ''; }} />
      <input ref={folderInput} type="file" multiple hidden {...({ webkitdirectory: '', directory: '' } as any)} onChange={e => { startUpload(filesFromInput(e.target.files)); e.target.value = ''; }} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        {/* ── Sections + storage ─────────────────────────────────────── */}
        <aside className="min-w-0 space-y-4 lg:sticky lg:top-6 lg:self-start">
          <nav className="flex gap-1 overflow-x-auto rounded-2xl bg-gray-900/60 p-1.5 ring-1 ring-inset ring-white/[0.07] lg:flex-col light:bg-paper light:ring-gray-700" aria-label="File sections">
            {SECTIONS.map(s => {
              const active = section === s.id && !searching;
              const count = s.id === 'shared' ? newShares : s.id === 'trash' ? items.filter(i => i.trashed_at).length : 0;
              return (
                <button key={s.id} type="button" onClick={() => goSection(s.id)} {...(s.id === 'mine' ? dropProps(null, 'My files', '__root') : {})}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${dropTarget === '__root' && s.id === 'mine' ? 'bg-emerald-400/15 text-white ring-2 ring-emerald-400' : active ? 'bg-emerald-400/10 text-emerald-200 ring-1 ring-inset ring-emerald-400/25 light:bg-brand-pale light:text-brand-deep' : 'text-gray-400 hover:bg-white/[0.04] hover:text-white light:hover:bg-gray-950'}`}>
                  <Ico i={s.icon} className="h-[18px] w-[18px]" />
                  <span className="flex-1 text-left">{s.label}</span>
                  {count > 0 && <span className={`min-w-[1.25rem] rounded-full px-1.5 text-center text-[10px] font-black leading-5 ${s.id === 'shared' ? 'bg-emerald-400 text-gray-950' : 'bg-white/10 text-gray-300'}`}>{count}</span>}
                </button>
              );
            })}
          </nav>

          {usage && (
            <div className="hidden rounded-2xl bg-gray-900/60 p-4 ring-1 ring-inset ring-white/[0.07] lg:block light:bg-paper light:ring-gray-700">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">Your storage</p>
              <p className="mt-2 text-2xl font-black tracking-tight text-white">{formatBytes(usage.mine_bytes)}</p>
              <p className="text-[11px] text-gray-500">{myFiles.length} file{myFiles.length === 1 ? '' : 's'} · team total {formatBytes(usage.total_bytes)}</p>
              <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-white/[0.06]">
                {breakdown.map(b => <span key={b.c} className={`${CATEGORY_META[b.c].bar} h-full`} style={{ width: `${Math.max(2, (b.bytes / myTotal) * 100)}%` }} title={`${CATEGORY_META[b.c].plural}: ${formatBytes(b.bytes)}`} />)}
              </div>
              <ul className="mt-3 space-y-1.5">
                {breakdown.slice(0, 5).map(b => (
                  <li key={b.c} className="flex items-center gap-2 text-[11px]">
                    <span className={`h-2 w-2 rounded-full ${CATEGORY_META[b.c].bar}`} />
                    <span className="flex-1 text-gray-400">{CATEGORY_META[b.c].plural}</span>
                    <span className="tabular-nums text-gray-300">{formatBytes(b.bytes)}</span>
                  </li>
                ))}
              </ul>
              {usage.trash_bytes > 0 && <p className="mt-3 text-[11px] text-gray-500">{formatBytes(usage.trash_bytes)} in the trash</p>}
              <p className="mt-3 border-t border-white/[0.06] pt-3 text-[11px] text-gray-500 light:border-gray-700">Up to {formatBytes(usage.max_file_bytes)} per file</p>
            </div>
          )}
        </aside>

        {/* ── Browser ────────────────────────────────────────────────── */}
        <section className="relative min-w-0 rounded-3xl bg-gradient-to-b from-gray-900/70 to-gray-900/40 p-4 ring-1 ring-inset ring-white/[0.07] sm:p-5 light:from-paper light:to-paper light:ring-gray-700"
          onClick={e => { if (e.target === e.currentTarget) setSelected(new Set()); }}>
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-0 flex-[1_1_14rem]">
              <Ico i={I.search} className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
              <input ref={searchRef} value={search} onChange={e => setSearch(e.target.value)} placeholder={section === 'trash' ? 'Search the trash' : 'Search all files and folders'}
                className="h-11 w-full rounded-xl bg-black/25 pl-10 pr-16 text-sm text-white placeholder-gray-500 outline-none ring-1 ring-inset ring-white/10 transition focus:ring-2 focus:ring-emerald-400/50 light:bg-paper light:ring-field-line/40" aria-label="Search files" />
              {search
                ? <button type="button" onClick={() => setSearch('')} aria-label="Clear search" className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-gray-400 hover:bg-white/10 hover:text-white"><Ico i={I.close} className="h-3.5 w-3.5" /></button>
                : <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-semibold text-gray-500 ring-1 ring-inset ring-white/10">/</kbd>}
            </div>
            <button type="button" onClick={e => menu.fromButton(e, [
              { heading: 'Sort by' },
              ...([['name', 'Name'], ['updated', 'Last modified'], ['size', 'Size'], ['type', 'Type']] as [SortKey, string][]).map(([k, l]) => ({ label: l, checked: sort.key === k, onSelect: () => setSort(s => ({ key: k, dir: s.key === k ? s.dir : k === 'name' || k === 'type' ? 1 : -1 })) })),
              'divider',
              { label: sort.dir === 1 ? 'Ascending' : 'Descending', icon: I.chevronDown, onSelect: () => setSort(s => ({ ...s, dir: s.dir === 1 ? -1 : 1 })) },
            ])} disabled={section === 'recent' && !searching} className={`${secondaryBtn} h-11 px-3.5 text-xs`}>
              <Ico i={I.sort} />
              <span className="hidden sm:inline">{({ name: 'Name', updated: 'Modified', size: 'Size', type: 'Type' } as Record<SortKey, string>)[sort.key]}</span>
            </button>
            <div className="flex rounded-xl bg-black/25 p-1 ring-1 ring-inset ring-white/10 light:bg-gray-950 light:ring-gray-700" role="group" aria-label="Layout">
              {(['grid', 'list'] as View[]).map(v => (
                <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v} aria-label={v === 'grid' ? 'Grid view' : 'List view'}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg transition ${view === v ? 'bg-white/10 text-white shadow light:bg-paper' : 'text-gray-500 hover:text-white'}`}>
                  <Ico i={v === 'grid' ? I.grid : I.list} />
                </button>
              ))}
            </div>
          </div>

          {/* Type chips */}
          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
            {[{ value: '', label: 'All' }, ...TYPE_FILTERS].map(t => (
              <button key={t.value || 'all'} type="button" onClick={() => setTypeFilter(t.value)} aria-pressed={typeFilter === t.value}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset transition ${typeFilter === t.value ? 'bg-emerald-400/15 text-emerald-200 ring-emerald-400/40 light:bg-brand-pale light:text-brand-deep' : 'text-gray-400 ring-white/10 hover:text-white hover:ring-white/20 light:ring-gray-700'}`}>
                {t.label}
              </button>
            ))}
          </div>

          {/* Breadcrumbs / heading */}
          <div className="relative mt-4 flex min-h-[3rem] flex-wrap items-center gap-1">
            {!searching && (section === 'mine' || section === 'shared') && trail.length > 0 ? (
              <>
                <button type="button" onClick={() => setFolderId(null)} {...(section === 'mine' ? dropProps(null, 'My files', '__crumb') : {})}
                  className={`rounded-lg px-2 py-1 text-sm font-semibold text-gray-400 transition hover:bg-white/[0.06] hover:text-white ${dropTarget === '__crumb' ? 'ring-2 ring-emerald-400' : ''}`}>
                  {section === 'mine' ? 'My files' : 'Shared with me'}
                </button>
                {trail.map((f, i) => (
                  <React.Fragment key={f.id}>
                    <Ico i={I.chevronRight} className="h-3.5 w-3.5 text-gray-600" />
                    {i === trail.length - 1 ? (
                      <button type="button" onClick={e => menu.fromButton(e, itemMenu(f))} className="flex items-center gap-1 rounded-lg px-2 py-1 text-lg font-bold text-white transition hover:bg-white/[0.06]">
                        {f.name}<Ico i={I.chevronDown} className="h-4 w-4 text-gray-500" />
                      </button>
                    ) : (
                      <button type="button" onClick={() => setFolderId(f.id)} {...dropProps(f, f.name, `crumb-${f.id}`)}
                        className={`rounded-lg px-2 py-1 text-sm font-semibold text-gray-400 transition hover:bg-white/[0.06] hover:text-white ${dropTarget === `crumb-${f.id}` ? 'ring-2 ring-emerald-400' : ''}`}>{f.name}</button>
                    )}
                  </React.Fragment>
                ))}
                {currentFolder && currentFolder.role !== 'owner' && (
                  <span className="ml-2 rounded-full bg-white/[0.05] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-400 ring-1 ring-inset ring-white/10">
                    {currentFolder.role === 'editor' ? 'Can edit' : 'View only'}
                  </span>
                )}
              </>
            ) : (
              <h3 className="px-2 text-lg font-bold text-white">{heading}</h3>
            )}
            {!loading && <span className="ml-auto text-xs text-gray-500">{listing.length} item{listing.length === 1 ? '' : 's'}</span>}
            {!loading && selectable.length > 0 && <span className="ml-2">{selectAllBtn}</span>}
            {section === 'trash' && !searching && listing.some(i => i.role === 'owner') && (
              <button type="button" onClick={() => setDialog({ kind: 'empty' })} className="ml-2 rounded-lg px-2.5 py-1.5 text-xs font-bold text-rose-300 transition hover:bg-rose-500/10">Empty trash</button>
            )}
            {/* Selection bar */}
            {selectedItems.length > 0 && (
              <div className="absolute inset-0 z-20 flex items-center gap-2 overflow-x-auto rounded-2xl bg-atlas-raised px-3 py-1.5 shadow-[inset_0_0_0_100px_rgba(16,185,129,0.08)] ring-1 ring-inset ring-emerald-400/40 animate-menu-in light:bg-brand-pale light:shadow-none">
                <button type="button" onClick={() => setSelected(new Set())} aria-label="Clear selection" className="flex h-8 w-8 items-center justify-center rounded-lg text-emerald-200 hover:bg-emerald-400/15 light:text-brand-deep"><Ico i={I.close} /></button>
                <span className="mr-auto whitespace-nowrap text-sm font-bold text-emerald-100 light:text-brand-deep">{selectedItems.length} selected</span>
                {selectAllBtn}
                {section === 'trash' ? (
                  <>
                    <button type="button" onClick={() => restore(selectedItems)} className={`${secondaryBtn} h-9 px-3 text-xs`}><Ico i={I.restore} /> Restore</button>
                    <button type="button" disabled={!selectedItems.every(i => i.role === 'owner')} onClick={() => setDialog({ kind: 'delete', items: selectedItems })} className={`${secondaryBtn} h-9 px-3 text-xs text-rose-300`}><Ico i={I.trash} /> Delete forever</button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => download(selectedItems)} aria-label={zipSelection ? 'Download as ZIP' : 'Download'} title={zipSelection ? 'Download as one ZIP file' : 'Download'} className={`${secondaryBtn} h-9 whitespace-nowrap px-3 text-xs`}><Ico i={I.download} /><span className="hidden sm:inline">{zipSelection ? 'Download ZIP' : 'Download'}</span></button>
                    {(selectedItems.length === 1 || bulkEdit) && <button type="button" aria-label="Share" onClick={() => setDialog(selectedItems.length === 1 ? { kind: 'share', item: selectedItems[0] } : { kind: 'shareMany', items: selectedItems })} className={`${secondaryBtn} h-9 px-3 text-xs`}><Ico i={I.userPlus} /><span className="hidden sm:inline">Share</span></button>}
                    <button type="button" onClick={() => toggleStar(selectedItems)} className={`${secondaryBtn} h-9 px-3 text-xs`}><Ico i={I.star} /><span className="hidden sm:inline">{selectedItems.every(i => stars.has(i.id)) ? 'Unstar' : 'Star'}</span></button>
                    {bulkEdit && <button type="button" onClick={() => setDialog({ kind: 'move', items: selectedItems })} className={`${secondaryBtn} h-9 px-3 text-xs`}><Ico i={I.move} /><span className="hidden sm:inline">Move</span></button>}
                    {bulkEdit && <button type="button" onClick={() => setDialog({ kind: 'trash', items: selectedItems })} className={`${secondaryBtn} h-9 px-3 text-xs text-rose-300`}><Ico i={I.trash} /><span className="hidden sm:inline">Trash</span></button>}
                  </>
                )}
              </div>
            )}

          </div>
          {section === 'trash' && !searching && <p className="mb-2 px-2 text-xs text-gray-500">Items here are deleted for good after {data?.trash_days || 30} days.</p>}

          {/* Content */}
          <div className="mt-3" role="listbox" aria-multiselectable="true" aria-label={heading}>
            {loading ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, i) => <div key={i} className="aspect-[4/3] animate-pulse rounded-2xl bg-white/[0.04]" style={{ animationDelay: `${i * 80}ms` }} />)}
              </div>
            ) : loadError ? (
              <div className="flex flex-col items-center gap-3 py-16 text-center">
                <p className="text-sm text-rose-300">{loadError}</p>
                <button type="button" onClick={() => { setLoading(true); load(); }} className={`${secondaryBtn} px-4 py-2 text-xs`}>Try again</button>
              </div>
            ) : listing.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-16 text-center">
                <span className="relative mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-400/20 to-emerald-600/5 text-emerald-300 ring-1 ring-inset ring-emerald-400/25">
                  <span className="absolute inset-0 rounded-3xl bg-emerald-400/10 blur-2xl" />
                  <Ico i={empty.icon} className="relative h-9 w-9" />
                </span>
                <p className="text-base font-bold text-white">{empty.title}</p>
                <p className="mt-1 max-w-sm text-sm text-gray-500">{empty.body}</p>
                {!searching && section === 'mine' && (
                  <div className="mt-5 flex gap-2">
                    <button type="button" onClick={() => fileInput.current?.click()} className={`${primaryBtn} px-5 py-2.5 text-sm`}><Ico i={I.upload} /> Upload files</button>
                    <button type="button" onClick={() => setDialog({ kind: 'folder' })} className={`${secondaryBtn} px-4 py-2.5 text-sm`}><Ico i={I.folderPlus} /> New folder</button>
                  </div>
                )}
              </div>
            ) : view === 'grid' ? (
              <div className="space-y-6">
                {folders.length > 0 && (
                  <div>
                    <p className="mb-2.5 px-1 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">Folders</p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{folders.map(FolderCard)}</div>
                  </div>
                )}
                {files.length > 0 && (
                  <div>
                    <p className="mb-2.5 px-1 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">Files</p>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">{files.map(FileCard)}</div>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <div className="hidden grid-cols-[auto_minmax(0,1fr)_9rem_8rem_6rem_5.5rem] items-center gap-3 border-b border-white/[0.06] px-3 pb-2 md:grid light:border-gray-700">
                  <span className="w-[4.25rem]" />
                  {sortHeader('name', 'Name')}
                  <span className="text-[10px] font-black uppercase tracking-[0.16em] text-gray-500">Owner</span>
                  {sortHeader('updated', section === 'trash' ? 'Trashed' : 'Modified')}
                  {sortHeader('size', 'Size')}
                  <span />
                </div>
                <div className="mt-1 space-y-0.5">{listing.map(ListRow)}</div>
              </div>
            )}
          </div>

          {/* Drop overlay for files from the computer */}
          {dropping && (
            <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center rounded-3xl bg-emerald-400/[0.08] ring-2 ring-inset ring-emerald-400 backdrop-blur-[2px] animate-fade-in">
              <div className="flex flex-col items-center gap-3 rounded-3xl bg-gray-950/90 px-10 py-8 text-center shadow-2xl ring-1 ring-emerald-400/40 light:bg-paper">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-400 text-gray-950 animate-bounce"><Ico i={I.upload} className="h-7 w-7" /></span>
                <p className="text-base font-bold text-white">{uploadTarget.ok ? `Drop to upload to ${uploadTarget.label}` : `You can only view ${uploadTarget.label}`}</p>
                <p className="text-xs text-gray-400">Files and whole folders · up to {formatBytes(data?.usage.max_file_bytes || 0)} each</p>
              </div>
            </div>
          )}
        </section>
      </div>

      {menu.node}
      <ModalPortal>
        <div className="fixed bottom-4 right-4 z-[70] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-3">
          <ZipCards zips={zips} />
          <UploadTray uploads={uploads} />
        </div>
      </ModalPortal>
      {toast && <Toast {...toast} onClose={closeToast} />}

      {preview && (
        <FilePreview
          item={preview}
          siblings={previewable}
          onNavigate={setPreview}
          onClose={() => setPreview(null)}
          onDownload={i => download([i])}
          onShare={i => { setPreview(null); setDialog({ kind: 'share', item: i }); }}
          onDetails={i => { setPreview(null); setDetails(i); }}
        />
      )}

      {details && byId.get(details.id) && (
        <DetailsPanel
          item={byId.get(details.id)!}
          me={me}
          admins={admins}
          path={locationOf(byId.get(details.id)!)}
          thumb={thumbs[details.id]}
          shares={sharesByItem.get(details.id) || []}
          childCount={details.kind === 'folder' ? childrenOf.get(details.id)?.length || 0 : null}
          onShare={() => { const it = byId.get(details.id)!; setDetails(null); setDialog({ kind: 'share', item: it }); }}
          onChanged={load}
          onClose={() => setDetails(null)}
        />
      )}

      {dialog?.kind === 'folder' && (
        <NameDialog title="New folder" subtitle={`In ${uploadTarget.ok ? uploadTarget.label : 'My files'}`} icon={<Ico i={I.folderPlus} className="h-5 w-5" />} initial="Untitled folder" confirmLabel="Create" withColor
          onSubmit={async (name, color) => createFolder(name, color)}
          onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'rename' && (
        <NameDialog title={dialog.item.kind === 'folder' ? 'Rename folder' : 'Rename file'} icon={<Ico i={I.edit} className="h-5 w-5" />} initial={dialog.item.name} confirmLabel="Save"
          withColor={dialog.item.kind === 'folder'} initialColor={dialog.item.color} selectBase={dialog.item.kind === 'file'}
          onSubmit={async (name, color) => {
            const item = dialog.item;
            const changes = item.kind === 'folder' ? { name, color } : { name };
            run(() => filesApi.update(item.id, changes), undefined, undefined, () => patch([item.id], () => ({ ...changes, updated_at: new Date().toISOString() })));
          }}
          onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'move' && (
        <MoveDialog moving={dialog.items} items={items} me={me}
          onMove={async parentId => { moveTo(dialog.items.map(i => i.id), parentId, parentId ? byId.get(parentId)?.name || 'folder' : 'My files'); }}
          onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'share' && byId.get(dialog.item.id) && (() => {
        const item = byId.get(dialog.item.id)!;
        return <ShareDialog item={item} me={me} admins={admins} shares={sharesByItem.get(item.id) || []} inherited={inheritedOf(item)} onChanged={load} onClose={() => setDialog(null)} />;
      })()}
      {dialog?.kind === 'shareMany' && (() => {
        const chosen = dialog.items.map(i => byId.get(i.id)).filter((i): i is FileItem => !!i);
        return <ShareManyDialog items={chosen} me={me} admins={admins} sharesOf={i => sharesByItem.get(i.id) || []} inheritedOf={inheritedOf}
          onShare={shareMany} onTeam={role => shareTeam(chosen.map(i => i.id), role)} onClose={() => setDialog(null)} />;
      })()}
      {dialog?.kind === 'trash' && (
        <ConfirmDialog
          title={dialog.items.length === 1 ? `Move "${dialog.items[0].name}" to the trash?` : `Move ${dialog.items.length} items to the trash?`}
          body={<>
            {dialog.items.some(i => i.kind === 'folder') && <p>Everything inside {dialog.items.length === 1 ? 'this folder' : 'these folders'} goes too. </p>}
            {dialog.items.some(i => isShared(i)) && <p className="mt-2">Admins it's shared with will lose access.</p>}
            <p className="mt-2 text-gray-500">You can restore it from Trash for {data?.trash_days || 30} days.</p>
          </>}
          confirmLabel="Move to trash"
          onConfirm={async () => { trash(dialog.items); setSelected(new Set()); }}
          onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'delete' && (
        <ConfirmDialog danger
          title={dialog.items.length === 1 ? `Delete "${dialog.items[0].name}" forever?` : `Delete ${dialog.items.length} items forever?`}
          body={<p>This can't be undone. {dialog.items.some(i => i.kind === 'folder') ? 'Folders are deleted with everything inside them.' : ''}</p>}
          confirmLabel="Delete forever"
          onConfirm={async () => {
            const ids = withDescendants(dialog.items.map(i => i.id));
            setSelected(new Set());
            run(() => filesApi.remove(dialog.items.map(i => i.id)), 'Deleted for good', undefined,
              () => setData(d => d && { ...d, items: d.items.filter(i => !ids.includes(i.id)) }));
          }}
          onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'empty' && (
        <ConfirmDialog danger title="Empty the trash?"
          body={<p>Everything you own in the trash is deleted for good. This can't be undone.</p>}
          confirmLabel="Empty trash"
          onConfirm={async () => {
            const gone = withDescendants(items.filter(i => i.trashed_at && i.role === 'owner').map(i => i.id));
            run(() => filesApi.emptyTrash(), 'Trash emptied', undefined, () => setData(d => d && { ...d, items: d.items.filter(i => !gone.includes(i.id)) }));
          }}
          onClose={() => setDialog(null)} />
      )}
    </div>
  );
};

export default FilesPage;
