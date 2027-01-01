/**
 * Admin Files — a private file space for admins, with folders and sharing.
 *
 *   GET    /api/files                    everything this admin can open + admins + usage
 *   POST   /api/files/folders            new folder            { name, parent_id }
 *   POST   /api/files/uploads            signed upload link    { name, size, mime, parent_id }
 *   POST   /api/files/uploads/complete   record an upload      { path, name, parent_id }
 *   PATCH  /api/files/:id                rename / describe / colour / team access
 *   POST   /api/files/move               move items            { ids, parent_id }
 *   POST   /api/files/trash              move to trash         { ids }
 *   POST   /api/files/restore            back out of trash     { ids }
 *   POST   /api/files/delete             delete for good       { ids }  (items in trash only)
 *   POST   /api/files/empty-trash        delete everything in my trash
 *   POST   /api/files/star               star / unstar         { ids, starred }
 *   POST   /api/files/:id/star           the same for one item { starred }
 *   POST   /api/files/:id/copy           duplicate a file
 *   PUT    /api/files/:id/shares         share / change / stop { user_id, role|null }
 *   POST   /api/files/share              the same for several  { ids, user_id, role|null } or { ids, team_access }
 *   GET    /api/files/:id/url            short-lived link to open or download (?download=1)
 *   POST   /api/files/urls               short-lived links to files { ids, download? }
 *   POST   /api/files/thumbs             short-lived links to small previews { ids }
 *   PUT    /api/files/:id/thumb          save the small preview { image: base64 JPEG }
 *   POST   /api/files/:id/link           download link for people outside Atlas { expires_in }
 *   GET    /api/files/:id/activity       history of an item
 *
 * Access: the owner of an item (or of any folder above it) is its owner. Otherwise the
 * best of: a share to this admin, the item's team-wide access, or the access of the
 * folder it sits in. Viewers open and download; editors also upload, rename, move,
 * share and trash; owners also delete for good.
 *
 * Admins only (with two-step verification), via requireAuth. The tables and the bucket
 * have no browser access at all (migration 007), so every rule lives here.
 */
const crypto = require('crypto');
const express = require('express');
const { supabaseAdmin } = require('../supabaseClient');
const { requireAuth } = require('../middleware/requireAuth');

const router = express.Router();
router.use(requireAuth('admin'));

const BUCKET = 'admin-files';
const MAX_FILE_BYTES = 50 * 1024 * 1024; // Supabase's per-file limit on the current plan
const TRASH_DAYS = 30;
const RANK = { viewer: 1, editor: 2, owner: 3 };
const COLORS = ['emerald', 'sky', 'violet', 'amber', 'rose', 'cyan', 'gray'];
const LINK_EXPIRY = [3600, 86400, 604800]; // 1 hour, 1 day, 7 days
const MAX_IDS = 200;
const MAX_THUMB_BYTES = 400 * 1024;
/** Where a file's small preview lives in the bucket. */
const thumbPath = id => `t/${id}.jpg`;

class Invalid extends Error {}
class Forbidden extends Error {}

const SETUP_MESSAGE =
  'The Files database tables are not set up yet. Run backend/migrations/007_admin_files.sql once in Supabase → SQL Editor.';

function isMissingTable(error) {
  return error && (error.code === 'PGRST205' || error.code === '42P01' || /Could not find the table|does not exist/i.test(error.message || ''));
}

function fail(res, error) {
  if (error instanceof Invalid) return res.status(400).json({ message: error.message });
  if (error instanceof Forbidden) return res.status(403).json({ message: error.message });
  if (isMissingTable(error)) return res.status(503).json({ message: SETUP_MESSAGE, code: 'files_setup' });
  console.error('Files error:', error?.message || error);
  return res.status(500).json({ message: 'Something went wrong with Files. Please try again.' });
}

const handle = fn => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    fail(res, error);
  }
};

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

function cleanName(value, field = 'Name') {
  if (typeof value !== 'string') throw new Invalid(`${field} is required.`);
  // eslint-disable-next-line no-control-regex
  const name = value.replace(/[\u0000-\u001f\u007f]/g, '').replace(/[\\/]/g, '-').replace(/\s+/g, ' ').trim();
  if (!name || name === '.' || name === '..') throw new Invalid(`${field} is required.`);
  if (name.length > 200) throw new Invalid(`${field} can be at most 200 characters.`);
  return name;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function idList(value) {
  if (!Array.isArray(value) || !value.length) throw new Invalid('Choose at least one item.');
  const ids = [...new Set(value.map(String))];
  if (ids.length > MAX_IDS) throw new Invalid(`You can change at most ${MAX_IDS} items at once.`);
  for (const id of ids) if (!UUID_RE.test(id)) throw new Invalid('Unknown item.');
  return ids;
}

function parentId(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !UUID_RE.test(value)) throw new Invalid('Unknown folder.');
  return value;
}

/** Storage keys allow a limited character set: keep the readable part, the id keeps it unique. */
function storageSafe(name) {
  const dot = name.lastIndexOf('.');
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10) : '';
  const base = (dot > 0 ? name.slice(0, dot) : name).normalize('NFKD').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80) || 'file';
  return ext ? `${base}.${ext}` : base;
}

// ---------------------------------------------------------------------------
// State and access
// ---------------------------------------------------------------------------

const ITEM_COLUMNS = 'id, kind, name, parent_id, owner_id, storage_path, mime_type, size_bytes, description, color, team_access, trashed_at, trashed_by, created_at, updated_at';

async function loadAll(table, columns) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabaseAdmin.from(table).select(columns).range(from, from + 999);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < 1000) return rows;
  }
}

/** Every item and share, plus this admin's access to each item. */
async function loadState(me) {
  const [items, shares] = await Promise.all([
    loadAll('admin_files', ITEM_COLUMNS),
    loadAll('admin_file_shares', 'file_id, user_id, role, shared_by, created_at'),
  ]);
  const byId = new Map(items.map(i => [i.id, i]));
  const myShares = new Map(shares.filter(s => s.user_id === me).map(s => [s.file_id, s.role]));
  const roles = new Map();

  const best = (a, b) => ((RANK[b] || 0) > (RANK[a] || 0) ? b : a);
  const roleOf = id => {
    if (roles.has(id)) return roles.get(id);
    const seen = [];
    // Walk up iteratively (folders can nest deeply); resolve from the top down.
    let cur = byId.get(id);
    while (cur && !roles.has(cur.id) && seen.length < 500) {
      seen.push(cur);
      cur = cur.parent_id ? byId.get(cur.parent_id) : null;
    }
    for (let i = seen.length - 1; i >= 0; i--) {
      const item = seen[i];
      const fromParent = item.parent_id ? roles.get(item.parent_id) ?? null : null;
      let role = null;
      if (item.owner_id === me || fromParent === 'owner') role = 'owner';
      else role = best(best(myShares.get(item.id) || null, item.team_access || null), fromParent);
      roles.set(item.id, role);
    }
    return roles.get(id) ?? null;
  };

  /** True when the item or a folder above it is in the trash. */
  const inTrash = item => {
    for (let cur = item, n = 0; cur && n < 500; cur = cur.parent_id ? byId.get(cur.parent_id) : null, n++) {
      if (cur.trashed_at) return true;
    }
    return false;
  };

  const descendants = id => {
    const children = new Map();
    for (const item of items) {
      if (!item.parent_id) continue;
      if (!children.has(item.parent_id)) children.set(item.parent_id, []);
      children.get(item.parent_id).push(item);
    }
    const out = [];
    const stack = [...(children.get(id) || [])];
    while (stack.length) {
      const item = stack.pop();
      out.push(item);
      stack.push(...(children.get(item.id) || []));
    }
    return out;
  };

  return { items, shares, byId, roleOf, inTrash, descendants };
}

function need(state, id, min, what = 'this item') {
  const item = state.byId.get(id);
  const role = item ? state.roleOf(id) : null;
  if (!item || !role) throw new Invalid('That item no longer exists or is not shared with you.');
  if (RANK[role] < RANK[min]) {
    throw new Forbidden(min === 'owner' ? `Only the owner can do that to ${what}.` : `You can only view ${what}. Ask the owner for edit access.`);
  }
  return { item, role };
}

/** A folder new items can go into (null = this admin's own "My files"). */
function writableFolder(state, id) {
  if (id === null) return null;
  const { item } = need(state, id, 'editor', 'this folder');
  if (item.kind !== 'folder') throw new Invalid('Items can only go into a folder.');
  if (state.inTrash(item)) throw new Invalid('That folder is in the trash. Restore it first.');
  return item;
}

/** `name`, or `name (2)`, `name (3)`… so a folder never holds two items with the same name. */
function uniqueName(state, parent, ownerId, name, exceptId = null) {
  const taken = new Set(
    state.items
      .filter(i => i.id !== exceptId && !i.trashed_at && (parent ? i.parent_id === parent : !i.parent_id && i.owner_id === ownerId))
      .map(i => i.name.toLowerCase())
  );
  if (!taken.has(name.toLowerCase())) return name;
  const dot = name.lastIndexOf('.');
  const hasExt = dot > 0 && name.length - dot <= 11;
  const base = hasExt ? name.slice(0, dot) : name;
  const ext = hasExt ? name.slice(dot) : '';
  for (let n = 2; n < 1000; n++) {
    const candidate = `${base} (${n})${ext}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return `${base} (${Date.now()})${ext}`;
}

async function log(fileId, actorId, action, details = {}) {
  const { error } = await supabaseAdmin.from('admin_file_activity').insert({ file_id: fileId, actor_id: actorId, action, details });
  if (error && !isMissingTable(error)) console.error('Files activity log failed:', error.message);
}

async function logMany(entries) {
  if (!entries.length) return;
  const { error } = await supabaseAdmin.from('admin_file_activity').insert(entries);
  if (error && !isMissingTable(error)) console.error('Files activity log failed:', error.message);
}

let bucketReady = false;
async function ensureBucket() {
  if (bucketReady) return;
  const { data } = await supabaseAdmin.storage.getBucket(BUCKET);
  if (!data) {
    const { error } = await supabaseAdmin.storage.createBucket(BUCKET, { public: false, fileSizeLimit: MAX_FILE_BYTES });
    if (error && !/already exists/i.test(error.message || '')) throw error;
  }
  bucketReady = true;
}

async function removeObjects(paths) {
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await supabaseAdmin.storage.from(BUCKET).remove(paths.slice(i, i + 100));
    if (error) console.error('Files storage cleanup failed:', error.message);
  }
}

/** Delete items and everything inside them, contents included. */
async function destroy(state, ids) {
  const all = new Map();
  for (const id of ids) {
    const item = state.byId.get(id);
    if (!item) continue;
    all.set(item.id, item);
    for (const d of state.descendants(id)) all.set(d.id, d);
  }
  const paths = [...all.values()].filter(i => i.storage_path).flatMap(i => [i.storage_path, thumbPath(i.id)]);
  for (let i = 0; i < ids.length; i += 100) {
    const { error } = await supabaseAdmin.from('admin_files').delete().in('id', ids.slice(i, i + 100));
    if (error) throw error;
  }
  await removeObjects(paths);
  return all.size;
}

let lastPurge = 0;
/** Items in the trash for more than 30 days are deleted for good (at most hourly). */
async function purgeOldTrash(state) {
  if (Date.now() - lastPurge < 3600_000) return false;
  lastPurge = Date.now();
  const cutoff = Date.now() - TRASH_DAYS * 86400_000;
  const old = state.items.filter(i => i.trashed_at && Date.parse(i.trashed_at) < cutoff).map(i => i.id);
  if (!old.length) return false;
  await destroy(state, old);
  return true;
}

async function adminList() {
  const { data, error } = await supabaseAdmin.from('users').select('id, name, email, logo_url').eq('role', 'admin');
  if (error) throw error;
  return (data || []).map(u => ({ id: u.id, name: u.name || u.email || 'Admin', email: u.email || '', logo_url: u.logo_url || null }));
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

router.get('/', handle(async (req, res) => {
  const me = req.auth.userId;
  // Everything this screen needs, fetched side by side.
  let [state, admins, starsResult] = await Promise.all([
    loadState(me),
    adminList(),
    supabaseAdmin.from('admin_file_stars').select('file_id').eq('user_id', me),
  ]);
  if (await purgeOldTrash(state)) state = await loadState(me);
  if (starsResult.error) throw starsResult.error;

  const items = [];
  for (const item of state.items) {
    const role = state.roleOf(item.id);
    if (!role) continue;
    const trashed = state.inTrash(item);
    // In the trash, an item is listed for its owner and for whoever put it there.
    if (trashed && item.trashed_at && !(role === 'owner' || item.trashed_by === me)) continue;
    items.push({ ...item, storage_path: undefined, role, in_trash: trashed });
  }
  const visible = new Set(items.map(i => i.id));

  const live = state.items.filter(i => i.kind === 'file');
  const usage = {
    total_bytes: live.reduce((s, i) => s + Number(i.size_bytes || 0), 0),
    mine_bytes: live.filter(i => i.owner_id === me).reduce((s, i) => s + Number(i.size_bytes || 0), 0),
    trash_bytes: live.filter(i => i.owner_id === me && state.inTrash(i)).reduce((s, i) => s + Number(i.size_bytes || 0), 0),
    file_count: live.length,
    max_file_bytes: MAX_FILE_BYTES,
  };

  res.json({
    me,
    admins,
    items,
    shares: state.shares.filter(s => visible.has(s.file_id)),
    stars: (starsResult.data || []).map(s => s.file_id).filter(id => visible.has(id)),
    usage,
    trash_days: TRASH_DAYS,
  });
}));

router.post('/folders', handle(async (req, res) => {
  const me = req.auth.userId;
  const state = await loadState(me);
  const parent = writableFolder(state, parentId(req.body?.parent_id));
  const name = uniqueName(state, parent?.id ?? null, me, cleanName(req.body?.name, 'Folder name'));
  const color = COLORS.includes(req.body?.color) ? req.body.color : null;
  const { data, error } = await supabaseAdmin
    .from('admin_files')
    .insert({ kind: 'folder', name, parent_id: parent?.id ?? null, owner_id: me, color })
    .select(ITEM_COLUMNS)
    .single();
  if (error) throw error;
  await log(data.id, me, 'created', { name }); // awaited: serverless hosts may stop work after the reply
  res.status(201).json({ item: data });
}));

router.post('/uploads', handle(async (req, res) => {
  const me = req.auth.userId;
  const name = cleanName(req.body?.name, 'File name');
  const size = Number(req.body?.size);
  if (!Number.isFinite(size) || size < 0) throw new Invalid('Unknown file size.');
  if (size > MAX_FILE_BYTES) throw new Invalid(`"${name}" is larger than ${MAX_FILE_BYTES / 1024 / 1024} MB, the most one file can be.`);
  const state = await loadState(me);
  writableFolder(state, parentId(req.body?.parent_id));
  await ensureBucket();
  const path = `u/${me}/${crypto.randomUUID()}/${storageSafe(name)}`;
  const { data, error } = await supabaseAdmin.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error) throw error;
  res.json({ path, signed_url: data.signedUrl, token: data.token });
}));

router.post('/uploads/complete', handle(async (req, res) => {
  const me = req.auth.userId;
  const path = String(req.body?.path || '');
  const match = /^u\/([0-9a-f-]{36})\/([0-9a-f-]{36})\/([^/]+)$/i.exec(path);
  if (!match || match[1] !== me) throw new Invalid('Unknown upload.');
  const state = await loadState(me);
  const parent = writableFolder(state, parentId(req.body?.parent_id));

  const { data: listed, error: listError } = await supabaseAdmin.storage.from(BUCKET).list(`u/${me}/${match[2]}`, { limit: 5 });
  if (listError) throw listError;
  const object = (listed || []).find(o => o.name === match[3]);
  if (!object) throw new Invalid('The upload did not finish. Please try again.');

  const name = uniqueName(state, parent?.id ?? null, me, cleanName(req.body?.name, 'File name'));
  const mime = String(object.metadata?.mimetype || req.body?.mime || 'application/octet-stream').slice(0, 120);
  const { data, error } = await supabaseAdmin
    .from('admin_files')
    .insert({ kind: 'file', name, parent_id: parent?.id ?? null, owner_id: me, storage_path: path, mime_type: mime, size_bytes: Number(object.metadata?.size || req.body?.size || 0) })
    .select(ITEM_COLUMNS)
    .single();
  if (error) {
    await removeObjects([path]);
    throw error;
  }
  await log(data.id, me, 'uploaded', { name, size: data.size_bytes });
  res.status(201).json({ item: { ...data, storage_path: undefined } });
}));

router.patch('/:id', handle(async (req, res) => {
  const me = req.auth.userId;
  const state = await loadState(me);
  const { item } = need(state, req.params.id, 'editor');
  const body = req.body || {};
  const changes = {};
  const details = {};

  if (body.name !== undefined) {
    const name = uniqueName(state, item.parent_id, item.owner_id, cleanName(body.name), item.id);
    if (name !== item.name) {
      changes.name = name;
      details.from = item.name;
      details.to = name;
    }
  }
  if (body.description !== undefined) {
    if (body.description !== null && typeof body.description !== 'string') throw new Invalid('Description must be text.');
    const description = (body.description || '').trim();
    if (description.length > 1000) throw new Invalid('Description can be at most 1000 characters.');
    changes.description = description;
  }
  if (body.color !== undefined) {
    if (body.color !== null && !COLORS.includes(body.color)) throw new Invalid('Unknown colour.');
    changes.color = body.color;
  }
  if (body.team_access !== undefined) {
    if (body.team_access !== null && !['viewer', 'editor'].includes(body.team_access)) throw new Invalid('Unknown access level.');
    changes.team_access = body.team_access;
  }
  if (!Object.keys(changes).length) return res.json({ item: { ...item, storage_path: undefined } });

  const { data, error } = await supabaseAdmin.from('admin_files').update(changes).eq('id', item.id).select(ITEM_COLUMNS).single();
  if (error) throw error;
  if (changes.name) await log(item.id, me, 'renamed', details);
  if (changes.description !== undefined && changes.description !== item.description) await log(item.id, me, 'described', {});
  if (changes.team_access !== undefined && changes.team_access !== item.team_access) await log(item.id, me, 'team_access', { role: changes.team_access });
  res.json({ item: { ...data, storage_path: undefined } });
}));

router.post('/move', handle(async (req, res) => {
  const me = req.auth.userId;
  const ids = idList(req.body?.ids);
  const state = await loadState(me);
  const target = writableFolder(state, parentId(req.body?.parent_id));
  const moved = [];

  for (const id of ids) {
    const { item } = need(state, id, 'editor');
    if ((target?.id ?? null) === item.parent_id) continue;
    if (target && (target.id === item.id || state.descendants(item.id).some(d => d.id === target.id))) {
      throw new Invalid(`"${item.name}" can't be moved into itself.`);
    }
    if (!target && item.owner_id !== me) throw new Forbidden(`Only the owner can move "${item.name}" to their own files.`);
    const name = uniqueName(state, target?.id ?? null, item.owner_id, item.name, item.id);
    const { error } = await supabaseAdmin.from('admin_files').update({ parent_id: target?.id ?? null, name }).eq('id', item.id);
    if (error) throw error;
    // Later items in the same request see this one's new place and name.
    item.parent_id = target?.id ?? null;
    item.name = name;
    moved.push({ file_id: item.id, actor_id: me, action: 'moved', details: { to: target?.name || 'My files' } });
  }
  await logMany(moved);
  res.json({ moved: moved.length });
}));

router.post('/trash', handle(async (req, res) => {
  const me = req.auth.userId;
  const ids = idList(req.body?.ids);
  const state = await loadState(me);
  for (const id of ids) need(state, id, 'editor');
  const { error } = await supabaseAdmin.from('admin_files').update({ trashed_at: new Date().toISOString(), trashed_by: me }).in('id', ids);
  if (error) throw error;
  await logMany(ids.map(id => ({ file_id: id, actor_id: me, action: 'trashed', details: {} })));
  res.json({ trashed: ids.length });
}));

router.post('/restore', handle(async (req, res) => {
  const me = req.auth.userId;
  const ids = idList(req.body?.ids);
  const state = await loadState(me);
  for (const id of ids) {
    const item = state.byId.get(id);
    const role = item && state.roleOf(id);
    if (!item || !role) throw new Invalid('That item no longer exists.');
    if (!(role === 'owner' || item.trashed_by === me)) throw new Forbidden(`Only the owner can restore "${item.name}".`);
    if (!item.trashed_at) continue;
    // If its folder is gone (or still in the trash), it goes back to its owner's files.
    const parent = item.parent_id ? state.byId.get(item.parent_id) : null;
    const parentOk = parent && !state.inTrash(parent);
    const newParent = parentOk ? parent.id : null;
    const name = uniqueName(state, newParent, item.owner_id, item.name, item.id);
    const { error } = await supabaseAdmin.from('admin_files').update({ trashed_at: null, trashed_by: null, parent_id: newParent, name }).eq('id', id);
    if (error) throw error;
    item.trashed_at = null;
    item.parent_id = newParent;
    item.name = name;
  }
  await logMany(ids.map(id => ({ file_id: id, actor_id: me, action: 'restored', details: {} })));
  res.json({ restored: ids.length });
}));

router.post('/delete', handle(async (req, res) => {
  const me = req.auth.userId;
  const ids = idList(req.body?.ids);
  const state = await loadState(me);
  for (const id of ids) {
    const { item } = need(state, id, 'owner');
    if (!state.inTrash(item)) throw new Invalid(`Move "${item.name}" to the trash first.`);
  }
  const deleted = await destroy(state, ids);
  res.json({ deleted });
}));

router.post('/empty-trash', handle(async (req, res) => {
  const me = req.auth.userId;
  const state = await loadState(me);
  const ids = state.items.filter(i => i.trashed_at && state.roleOf(i.id) === 'owner').map(i => i.id);
  const deleted = ids.length ? await destroy(state, ids) : 0;
  res.json({ deleted });
}));

router.post('/star', handle(async (req, res) => {
  const me = req.auth.userId;
  const ids = idList(req.body?.ids);
  const starred = !!req.body?.starred;
  const state = await loadState(me);
  for (const id of ids) need(state, id, 'viewer');
  if (starred) {
    const { error } = await supabaseAdmin.from('admin_file_stars').upsert(ids.map(file_id => ({ user_id: me, file_id })), { onConflict: 'user_id,file_id' });
    if (error) throw error;
  } else {
    for (let i = 0; i < ids.length; i += 100) {
      const { error } = await supabaseAdmin.from('admin_file_stars').delete().eq('user_id', me).in('file_id', ids.slice(i, i + 100));
      if (error) throw error;
    }
  }
  res.json({ starred });
}));

router.post('/:id/star', handle(async (req, res) => {
  const me = req.auth.userId;
  const state = await loadState(me);
  const { item } = need(state, req.params.id, 'viewer');
  if (req.body?.starred) {
    const { error } = await supabaseAdmin.from('admin_file_stars').upsert({ user_id: me, file_id: item.id }, { onConflict: 'user_id,file_id' });
    if (error) throw error;
  } else {
    const { error } = await supabaseAdmin.from('admin_file_stars').delete().eq('user_id', me).eq('file_id', item.id);
    if (error) throw error;
  }
  res.json({ starred: !!req.body?.starred });
}));

router.post('/:id/copy', handle(async (req, res) => {
  const me = req.auth.userId;
  const state = await loadState(me);
  const { item } = need(state, req.params.id, 'viewer');
  if (item.kind !== 'file') throw new Invalid('Only files can be copied.');
  // The copy sits next to the original when this admin can add files there, else in My files.
  let parent = null;
  if (item.parent_id) {
    try { parent = writableFolder(state, item.parent_id); } catch { parent = null; }
  }
  const name = uniqueName(state, parent?.id ?? null, me, `Copy of ${item.name}`.slice(0, 200));
  const path = `u/${me}/${crypto.randomUUID()}/${storageSafe(item.name)}`;
  const { error: copyError } = await supabaseAdmin.storage.from(BUCKET).copy(item.storage_path, path);
  if (copyError) throw copyError;
  const { data, error } = await supabaseAdmin
    .from('admin_files')
    .insert({ kind: 'file', name, parent_id: parent?.id ?? null, owner_id: me, storage_path: path, mime_type: item.mime_type, size_bytes: item.size_bytes, description: item.description })
    .select(ITEM_COLUMNS)
    .single();
  if (error) {
    await removeObjects([path]);
    throw error;
  }
  await log(data.id, me, 'copied', { from: item.name });
  res.status(201).json({ item: { ...data, storage_path: undefined } });
}));

router.put('/:id/shares', handle(async (req, res) => {
  const me = req.auth.userId;
  const state = await loadState(me);
  const { item } = need(state, req.params.id, 'editor');
  const userId = String(req.body?.user_id || '');
  const role = req.body?.role ?? null;
  if (role !== null && !['viewer', 'editor'].includes(role)) throw new Invalid('Choose viewer or editor.');
  const admins = await adminList();
  const target = admins.find(a => a.id === userId);
  if (!target) throw new Invalid('Files can only be shared with other admins.');
  if (userId === me) throw new Invalid("You can't share with yourself.");
  if (userId === item.owner_id) throw new Invalid(`${target.name} owns this item already.`);

  if (role === null) {
    const { error } = await supabaseAdmin.from('admin_file_shares').delete().eq('file_id', item.id).eq('user_id', userId);
    if (error) throw error;
    await log(item.id, me, 'unshared', { user_id: userId });
  } else {
    const { error } = await supabaseAdmin
      .from('admin_file_shares')
      .upsert({ file_id: item.id, user_id: userId, role, shared_by: me }, { onConflict: 'file_id,user_id' });
    if (error) throw error;
    await log(item.id, me, 'shared', { user_id: userId, role });
  }
  const { data, error } = await supabaseAdmin.from('admin_file_shares').select('file_id, user_id, role, shared_by, created_at').eq('file_id', item.id);
  if (error) throw error;
  res.json({ shares: data || [] });
}));

/** Share, change or stop sharing several items at once: with one admin, or with the whole admin team. */
router.post('/share', handle(async (req, res) => {
  const me = req.auth.userId;
  const ids = idList(req.body?.ids);
  const forTeam = req.body?.team_access !== undefined;
  const role = (forTeam ? req.body.team_access : req.body?.role) ?? null;
  if (role !== null && !['viewer', 'editor'].includes(role)) throw new Invalid('Choose viewer or editor.');
  const [state, admins] = await Promise.all([loadState(me), forTeam ? [] : adminList()]);
  // Check every item first, so a selection is never half shared.
  const chosen = ids.map(id => need(state, id, 'editor', `"${state.byId.get(id)?.name}"`).item);

  if (forTeam) {
    const changed = chosen.filter(i => i.team_access !== role).map(i => i.id);
    for (let i = 0; i < changed.length; i += 100) {
      const { error } = await supabaseAdmin.from('admin_files').update({ team_access: role }).in('id', changed.slice(i, i + 100));
      if (error) throw error;
    }
    await logMany(changed.map(id => ({ file_id: id, actor_id: me, action: 'team_access', details: { role } })));
    return res.json({ changed: changed.length });
  }

  const userId = String(req.body?.user_id || '');
  const target = admins.find(a => a.id === userId);
  if (!target) throw new Invalid('Files can only be shared with other admins.');
  if (userId === me) throw new Invalid("You can't share with yourself.");
  const current = new Map(state.shares.filter(s => s.user_id === userId).map(s => [s.file_id, s.role]));
  // Items this admin owns, or that already match, need no change.
  const changed = chosen.filter(i => i.owner_id !== userId && (current.get(i.id) ?? null) !== role).map(i => i.id);

  if (role === null) {
    for (let i = 0; i < changed.length; i += 100) {
      const { error } = await supabaseAdmin.from('admin_file_shares').delete().eq('user_id', userId).in('file_id', changed.slice(i, i + 100));
      if (error) throw error;
    }
  } else if (changed.length) {
    const { error } = await supabaseAdmin
      .from('admin_file_shares')
      .upsert(changed.map(file_id => ({ file_id, user_id: userId, role, shared_by: me })), { onConflict: 'file_id,user_id' });
    if (error) throw error;
  }
  await logMany(changed.map(id => ({ file_id: id, actor_id: me, action: role ? 'shared' : 'unshared', details: role ? { user_id: userId, role } : { user_id: userId } })));
  res.json({ changed: changed.length });
}));

router.get('/:id/url', handle(async (req, res) => {
  const me = req.auth.userId;
  const state = await loadState(me);
  const { item } = need(state, req.params.id, 'viewer');
  if (item.kind !== 'file') throw new Invalid('Folders have no file to open.');
  const download = req.query.download === '1';
  const { data, error } = await supabaseAdmin.storage.from(BUCKET).createSignedUrl(item.storage_path, 3600, download ? { download: item.name } : undefined);
  if (error) throw error;
  if (download) await log(item.id, me, 'downloaded', {});
  res.json({ url: data.signedUrl });
}));

router.post('/urls', handle(async (req, res) => {
  const me = req.auth.userId;
  const ids = idList(req.body?.ids);
  const state = await loadState(me);
  const files = ids.map(id => state.byId.get(id)).filter(i => i && i.kind === 'file' && state.roleOf(i.id));
  if (!files.length) return res.json({ urls: {} });
  const { data, error } = await supabaseAdmin.storage.from(BUCKET).createSignedUrls(files.map(f => f.storage_path), 3600);
  if (error) throw error;
  const byPath = new Map((data || []).filter(d => d.signedUrl).map(d => [d.path, d.signedUrl]));
  const linked = files.filter(f => byPath.get(f.storage_path));
  if (req.body?.download === true) await logMany(linked.map(f => ({ file_id: f.id, actor_id: me, action: 'downloaded', details: {} })));
  res.json({ urls: Object.fromEntries(linked.map(f => [f.id, byPath.get(f.storage_path)])) });
}));

router.post('/thumbs', handle(async (req, res) => {
  const ids = idList(req.body?.ids);
  const state = await loadState(req.auth.userId);
  const files = ids.filter(id => state.byId.get(id)?.kind === 'file' && state.roleOf(id));
  if (!files.length) return res.json({ urls: {} });
  const { data, error } = await supabaseAdmin.storage.from(BUCKET).createSignedUrls(files.map(thumbPath), 3600);
  if (error) throw error;
  // Previews that were never saved come back with an error instead of a link.
  const byPath = new Map((data || []).filter(d => d.signedUrl && !d.error).map(d => [d.path, d.signedUrl]));
  res.json({ urls: Object.fromEntries(files.map(id => [id, byPath.get(thumbPath(id))]).filter(([, url]) => url)) });
}));

router.put('/:id/thumb', handle(async (req, res) => {
  const image = typeof req.body?.image === 'string' ? Buffer.from(req.body.image, 'base64') : Buffer.alloc(0);
  if (image.length > MAX_THUMB_BYTES) throw new Invalid('That preview is too large.');
  if (image.length < 4 || image[0] !== 0xff || image[1] !== 0xd8 || image[2] !== 0xff) throw new Invalid('A preview must be a JPEG image.');
  const state = await loadState(req.auth.userId);
  const { item } = need(state, req.params.id, 'editor');
  if (item.kind !== 'file') throw new Invalid('Only files have previews.');
  const { error } = await supabaseAdmin.storage.from(BUCKET).upload(thumbPath(item.id), image, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: true });
  if (error) throw error;
  res.json({ ok: true });
}));

router.post('/:id/link', handle(async (req, res) => {
  const me = req.auth.userId;
  const state = await loadState(me);
  const { item } = need(state, req.params.id, 'editor');
  if (item.kind !== 'file') throw new Invalid('Links can be made for files only.');
  const expires = Number(req.body?.expires_in);
  if (!LINK_EXPIRY.includes(expires)) throw new Invalid('Choose how long the link should work.');
  const { data, error } = await supabaseAdmin.storage.from(BUCKET).createSignedUrl(item.storage_path, expires, { download: item.name });
  if (error) throw error;
  await log(item.id, me, 'link', { expires_in: expires });
  res.json({ url: data.signedUrl, expires_at: new Date(Date.now() + expires * 1000).toISOString() });
}));

router.get('/:id/activity', handle(async (req, res) => {
  const me = req.auth.userId;
  const state = await loadState(me);
  const { item } = need(state, req.params.id, 'viewer');
  const { data, error } = await supabaseAdmin
    .from('admin_file_activity')
    .select('id, actor_id, action, details, created_at')
    .eq('file_id', item.id)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  res.json({ activity: data || [] });
}));

module.exports = router;
module.exports._test = { cleanName, storageSafe, uniqueName, loadState };
