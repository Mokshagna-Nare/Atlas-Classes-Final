import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AdminModal, dangerBtn, inputCls, primaryBtn, secondaryBtn } from '../../../../../components/ui/admin';
import SelectMenu from '../../../../../components/ui/SelectMenu';
import { AdminAvatar, FileGlyph, I } from './FileParts';
import { Ico } from './icons';
import {
  Admin, FOLDER_SWATCH, FileItem, Share, ShareRole, adminName, filesApi, messageOf,
} from './fileModel';

// Dialogs for the Files section.

const ErrorLine: React.FC<{ error: string | null }> = ({ error }) =>
  error ? <p className="mt-3 rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-300 ring-1 ring-inset ring-rose-400/25">{error}</p> : null;

/** New folder / rename. `withColor` adds the folder colour swatches. */
export const NameDialog: React.FC<{
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  initial?: string;
  confirmLabel: string;
  withColor?: boolean;
  initialColor?: string | null;
  selectBase?: boolean;
  onSubmit: (name: string, color: string | null) => Promise<void>;
  onClose: () => void;
}> = ({ title, subtitle, icon, initial = '', confirmLabel, withColor, initialColor = null, selectBase, onSubmit, onClose }) => {
  const [name, setName] = useState(initial);
  const [color, setColor] = useState<string | null>(initialColor);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    // Select the name without its extension, like a desktop file manager.
    const dot = selectBase ? initial.lastIndexOf('.') : -1;
    el.setSelectionRange(0, dot > 0 ? dot : initial.length);
  }, [initial, selectBase]);

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit(name.trim(), color);
      onClose();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  return (
    <AdminModal
      title={title}
      subtitle={subtitle}
      icon={icon}
      onClose={onClose}
      width="max-w-md"
      footer={<>
        <button type="button" onClick={onClose} className={`${secondaryBtn} px-4 py-2.5 text-sm`}>Cancel</button>
        <button type="button" onClick={() => submit()} disabled={!name.trim() || busy} className={`${primaryBtn} px-5 py-2.5 text-sm`}>
          {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-gray-950/30 border-t-gray-950" />}{confirmLabel}
        </button>
      </>}
    >
      <form onSubmit={submit}>
        <input ref={ref} value={name} onChange={e => setName(e.target.value)} maxLength={200} className={inputCls} placeholder="Name" aria-label="Name" />
        {withColor && (
          <div className="mt-4">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-gray-400">Colour</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setColor(null)} aria-pressed={!color} title="Default"
                className={`flex h-8 w-8 items-center justify-center rounded-full ring-2 transition ${!color ? 'ring-emerald-400' : 'ring-transparent hover:ring-white/20'}`}>
                <span className="h-5 w-5 rounded-full bg-amber-300/80" />
              </button>
              {Object.entries(FOLDER_SWATCH).map(([key, swatch]) => (
                <button key={key} type="button" onClick={() => setColor(key)} aria-pressed={color === key} title={key}
                  className={`flex h-8 w-8 items-center justify-center rounded-full ring-2 transition ${color === key ? 'ring-emerald-400' : 'ring-transparent hover:ring-white/20'}`}>
                  <span className={`h-5 w-5 rounded-full ${swatch}`} />
                </button>
              ))}
            </div>
          </div>
        )}
        <ErrorLine error={error} />
      </form>
    </AdminModal>
  );
};

/** "Are you sure?" for trash / delete. */
export const ConfirmDialog: React.FC<{
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}> = ({ title, body, confirmLabel, danger, onConfirm, onClose }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };
  return (
    <AdminModal title={title} icon={<Ico i={danger ? I.warning : I.trash} className="h-5 w-5" />} tone={danger ? 'rose' : 'amber'} onClose={onClose} width="max-w-md"
      footer={<>
        <button type="button" onClick={onClose} className={`${secondaryBtn} px-4 py-2.5 text-sm`}>Cancel</button>
        <button type="button" onClick={go} disabled={busy} className={`${danger ? dangerBtn : primaryBtn} px-5 py-2.5 text-sm`}>
          {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-current/30 border-t-current" />}{confirmLabel}
        </button>
      </>}
    >
      <div className="text-sm leading-relaxed text-gray-300">{body}</div>
      <ErrorLine error={error} />
    </AdminModal>
  );
};

/** Pick a destination folder: browse "My files" and folders shared with you as an editor. */
export const MoveDialog: React.FC<{
  moving: FileItem[];
  items: FileItem[];
  me: string;
  onMove: (parentId: string | null) => Promise<void>;
  onClose: () => void;
}> = ({ moving, items, me, onMove, onClose }) => {
  const byId = useMemo(() => new Map(items.map(i => [i.id, i])), [items]);
  const [at, setAt] = useState<string | null | 'shared'>(() => moving[0]?.parent_id ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Folders that can't be targets: the ones being moved, and everything inside them.
  const blocked = useMemo(() => {
    const out = new Set(moving.map(m => m.id));
    let grew = true;
    while (grew) {
      grew = false;
      for (const i of items) if (i.parent_id && out.has(i.parent_id) && !out.has(i.id)) { out.add(i.id); grew = true; }
    }
    return out;
  }, [moving, items]);

  const folders = items.filter(i => i.kind === 'folder' && !i.in_trash);
  const writable = (f: FileItem) => f.role !== 'viewer' && !blocked.has(f.id);
  const list = at === 'shared'
    ? folders.filter(f => f.owner_id !== me && (!f.parent_id || !byId.has(f.parent_id)) && f.role !== 'viewer')
    : folders.filter(f => (at === null ? !f.parent_id && f.owner_id === me : f.parent_id === at));
  list.sort((a, b) => a.name.localeCompare(b.name));

  const trail: FileItem[] = [];
  for (let cur = at && at !== 'shared' ? byId.get(at) : undefined; cur; cur = cur.parent_id ? byId.get(cur.parent_id) : undefined) trail.unshift(cur);
  const sharedRoot = trail.length > 0 && trail[0].owner_id !== me;
  const target = at === 'shared' ? undefined : at;
  const current = target ? byId.get(target) : null;
  const canDropHere = at !== 'shared' && (at === null ? moving.every(m => m.owner_id === me) : !!current && writable(current));
  const sameAsNow = at !== 'shared' && moving.every(m => m.parent_id === at);

  const go = async () => {
    if (at === 'shared') return;
    setBusy(true);
    setError(null);
    try {
      await onMove(at);
      onClose();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  const crumb = 'rounded-lg px-2 py-1 text-xs font-semibold transition hover:bg-white/[0.06] hover:text-white';
  return (
    <AdminModal
      title={moving.length === 1 ? `Move "${moving[0].name}"` : `Move ${moving.length} items`}
      subtitle="Choose a folder"
      icon={<Ico i={I.move} className="h-5 w-5" />}
      onClose={onClose}
      width="max-w-lg"
      footer={<>
        <button type="button" onClick={onClose} className={`${secondaryBtn} px-4 py-2.5 text-sm`}>Cancel</button>
        <button type="button" onClick={go} disabled={!canDropHere || sameAsNow || busy} className={`${primaryBtn} px-5 py-2.5 text-sm`}>
          {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-gray-950/30 border-t-gray-950" />}
          Move here
        </button>
      </>}
    >
      <div className="mb-3 flex flex-wrap items-center gap-1 text-gray-400">
        <button type="button" onClick={() => setAt(null)} className={`${crumb} ${at === null ? 'text-white' : ''}`}>My files</button>
        <button type="button" onClick={() => setAt('shared')} className={`${crumb} ${at === 'shared' || sharedRoot ? 'text-white' : ''}`}>Shared with me</button>
        {trail.map(f => (
          <React.Fragment key={f.id}>
            <Ico i={I.chevronRight} className="h-3 w-3" />
            <button type="button" onClick={() => setAt(f.id)} className={`${crumb} ${at === f.id ? 'text-white' : ''}`}>{f.name}</button>
          </React.Fragment>
        ))}
      </div>
      <div className="min-h-[220px] space-y-1 rounded-2xl bg-black/20 p-2 ring-1 ring-inset ring-white/[0.06] light:bg-gray-950">
        {list.length === 0 && <p className="py-16 text-center text-xs text-gray-500">No folders here{at !== 'shared' ? ' — you can still move items into this folder.' : '.'}</p>}
        {list.map(f => {
          const disabled = blocked.has(f.id);
          return (
            <button key={f.id} type="button" disabled={disabled} onClick={() => setAt(f.id)}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-gray-200 transition hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-40 light:hover:bg-paper">
              <FileGlyph item={f} size="sm" />
              <span className="min-w-0 flex-1 truncate font-medium">{f.name}</span>
              {f.role === 'viewer' && <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">view only</span>}
              <Ico i={I.chevronRight} className="h-4 w-4 text-gray-500" />
            </button>
          );
        })}
      </div>
      {at === null && !canDropHere && <p className="mt-3 text-xs text-amber-300">Only items you own can go into My files.</p>}
      {current && !writable(current) && !blocked.has(current.id) && <p className="mt-3 text-xs text-amber-300">You can only view this folder, so nothing can be moved into it.</p>}
      <ErrorLine error={error} />
    </AdminModal>
  );
};

const ROLE_OPTIONS = [
  { value: 'viewer', label: 'Can view' },
  { value: 'editor', label: 'Can edit' },
];
const TEAM_OPTIONS = [
  { value: '', label: 'Only people added' },
  { value: 'viewer', label: 'All admins can view' },
  { value: 'editor', label: 'All admins can edit' },
];
const EXPIRY_OPTIONS = [
  { value: '3600', label: '1 hour' },
  { value: '86400', label: '1 day' },
  { value: '604800', label: '7 days' },
];

/** One admin in a share dialog, with their access on the right. */
const Person: React.FC<{ id: string | null; admins: Admin[]; me: string; right: React.ReactNode; note?: React.ReactNode }> = ({ id, admins, me, right, note }) => (
  <div className="flex items-center gap-3 rounded-xl px-2 py-2">
    <AdminAvatar id={id} admins={admins} me={me} size="md" />
    <div className="min-w-0 flex-1">
      <p className="truncate text-sm font-semibold text-white">{adminName(id, admins, me)}</p>
      <p className="truncate text-xs text-gray-500">{note || admins.find(a => a.id === id)?.email || ''}</p>
    </div>
    {right}
  </div>
);

const RANK: Record<ShareRole, number> = { viewer: 1, editor: 2 };
const SHOWN_ITEMS = 5;

/**
 * Share several items at once. Changes apply on screen straight away (the page sends them and
 * puts back anything the server rejects), so this only reads the current state and reports choices.
 */
export const ShareManyDialog: React.FC<{
  items: FileItem[];
  me: string;
  admins: Admin[];
  sharesOf: (item: FileItem) => Share[];
  inheritedOf: (item: FileItem) => { from: FileItem; shares: Share[] }[];
  onShare: (ids: string[], userId: string, role: ShareRole | null) => void;
  onTeam: (role: ShareRole | null) => void;
  onClose: () => void;
}> = ({ items, me, admins, sharesOf, inheritedOf, onShare, onTeam, onClose }) => {
  const [pick, setPick] = useState('');
  const [pickRole, setPickRole] = useState<ShareRole>('viewer');
  const others = admins.filter(a => a.id !== me);

  // For each admin: the items they could be given, and what they have now.
  const access = new Map(others.map(a => {
    const targets = items.filter(i => i.owner_id !== a.id);
    const roles = new Map<string, ShareRole>();
    for (const i of targets) { const s = sharesOf(i).find(x => x.user_id === a.id); if (s) roles.set(i.id, s.role); }
    return [a.id, { targets, roles }] as const;
  }));
  const people = others.filter(a => access.get(a.id)!.roles.size > 0);
  const candidates = others.filter(a => access.get(a.id)!.roles.size < access.get(a.id)!.targets.length);
  const through = others.filter(a => !access.get(a.id)!.roles.size && items.some(i => inheritedOf(i).some(f => f.shares.some(s => s.user_id === a.id))));
  const owners = [...new Set(items.map(i => i.owner_id))];
  const teams = new Set(items.map(i => i.team_access));
  const team = teams.size === 1 ? [...teams][0] : undefined; // undefined = differs between items
  const count = (n: number) => <>{n === items.length ? `All ${n}` : `${n} of ${items.length}`}<span className="hidden sm:inline"> items</span></>;

  const add = () => {
    const { targets, roles } = access.get(pick)!;
    // Never lowers access someone already has; that's done from their row below.
    onShare(targets.filter(i => !roles.has(i.id) || RANK[roles.get(i.id)!] < RANK[pickRole]).map(i => i.id), pick, pickRole);
    setPick('');
  };

  return (
    <AdminModal title={`Share ${items.length} items`} subtitle={items.some(i => i.kind === 'folder') ? 'Everything inside the folders is shared too' : 'Share with other admins'} icon={<Ico i={I.userPlus} className="h-5 w-5" />} onClose={onClose} width="max-w-lg"
      footer={<button type="button" onClick={onClose} className={`${primaryBtn} px-5 py-2.5 text-sm`}>Done</button>}>
      <ul className="mb-4 flex flex-wrap gap-1.5" aria-label="Items being shared">
        {items.slice(0, SHOWN_ITEMS).map(i => (
          <li key={i.id} className="flex max-w-[14rem] items-center gap-2 rounded-xl bg-white/[0.04] py-1 pl-1 pr-3 text-xs font-semibold text-gray-200 ring-1 ring-inset ring-white/[0.07] light:bg-gray-950">
            <FileGlyph item={i} size="sm" /><span className="truncate">{i.name}</span>
          </li>
        ))}
        {items.length > SHOWN_ITEMS && <li className="flex items-center px-2 text-xs font-semibold text-gray-500">and {items.length - SHOWN_ITEMS} more</li>}
      </ul>

      <div className="flex flex-wrap gap-2">
        <div className="min-w-[12rem] flex-1">
          <SelectMenu title="Admin" value={pick} onChange={setPick} placeholder={candidates.length ? 'Add an admin…' : 'Everyone has access'}
            options={candidates.map(a => ({ value: a.id, label: a.name, hint: access.get(a.id)!.roles.size ? `Has ${access.get(a.id)!.roles.size} of these already` : undefined }))} />
        </div>
        <div className="w-36"><SelectMenu placeholder="Choose" title="Access" value={pickRole} onChange={v => setPickRole(v as ShareRole)} options={ROLE_OPTIONS} /></div>
        <button type="button" disabled={!pick} onClick={add} className={`${primaryBtn} h-11 px-4 text-sm`}>Share</button>
      </div>

      <p className="mb-1 mt-5 text-[11px] font-bold uppercase tracking-[0.14em] text-gray-400">People with access</p>
      <div className="divide-y divide-white/[0.05] light:divide-gray-700">
        {owners.map(id => (
          <Person key={`owner-${id}`} id={id} admins={admins} me={me} note={owners.length > 1 ? count(items.filter(i => i.owner_id === id).length) : undefined}
            right={<span className="text-xs font-semibold text-gray-400">Owner</span>} />
        ))}
        {people.map(a => {
          const { roles } = access.get(a.id)!;
          const ids = [...roles.keys()];
          const kinds = new Set(roles.values());
          return (
            <Person key={a.id} id={a.id} admins={admins} me={me} note={count(ids.length)}
              right={
                <div className="flex items-center gap-1.5">
                  <div className="w-32"><SelectMenu placeholder="Mixed" title="Access" value={kinds.size === 1 ? [...kinds][0] : ''} onChange={v => onShare(ids, a.id, v as ShareRole)} options={ROLE_OPTIONS} /></div>
                  <button type="button" onClick={() => onShare(ids, a.id, null)} title="Remove access" aria-label={`Remove ${a.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-gray-500 ring-1 ring-inset ring-white/10 transition hover:bg-rose-500/10 hover:text-rose-300">
                    <Ico i={I.close} className="h-3.5 w-3.5" />
                  </button>
                </div>
              } />
          );
        })}
        {through.map(a => (
          <Person key={`through-${a.id}`} id={a.id} admins={admins} me={me} note="Through a folder these are in" right={<span className="text-xs font-semibold text-gray-500">Has access</span>} />
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-white/[0.03] p-4 ring-1 ring-inset ring-white/[0.07] light:bg-gray-950">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300 ring-1 ring-inset ring-emerald-400/25">
          <Ico i={team === null ? I.lock : I.globe} className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">Admin team</p>
          <p className="text-xs text-gray-500">{team === undefined ? 'Different for each item' : team ? `Every admin ${team === 'editor' ? 'can edit' : 'can view'} these` : 'Only the people above'}</p>
        </div>
        <div className="w-full sm:w-48"><SelectMenu placeholder="Mixed" title="Admin team" value={team === undefined ? 'mixed' : team || ''} onChange={v => onTeam((v || null) as ShareRole | null)} options={TEAM_OPTIONS} /></div>
      </div>
    </AdminModal>
  );
};

/** Share with admins, team-wide access, and (files) a temporary download link. */
export const ShareDialog: React.FC<{
  item: FileItem;
  me: string;
  admins: Admin[];
  shares: Share[];
  inherited: { from: FileItem; shares: Share[] }[];
  onChanged: () => void;
  onClose: () => void;
}> = ({ item, me, admins, shares: initialShares, inherited, onChanged, onClose }) => {
  const [shares, setShares] = useState(initialShares);
  const [team, setTeam] = useState<ShareRole | null>(item.team_access);
  const [pick, setPick] = useState('');
  const [pickRole, setPickRole] = useState<ShareRole>('viewer');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expiry, setExpiry] = useState('86400');
  const [link, setLink] = useState<{ url: string; expires_at: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const canManage = item.role !== 'viewer';

  const candidates = admins.filter(a => a.id !== me && a.id !== item.owner_id && !shares.some(s => s.user_id === a.id));

  const setRole = async (userId: string, role: ShareRole | null) => {
    setBusy(userId);
    setError(null);
    try {
      setShares(await filesApi.share(item.id, userId, role));
      onChanged();
      if (userId === pick) setPick('');
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(null);
    }
  };

  const changeTeam = async (value: string) => {
    const next = (value || null) as ShareRole | null;
    setBusy('team');
    setError(null);
    try {
      await filesApi.update(item.id, { team_access: next });
      setTeam(next);
      onChanged();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(null);
    }
  };

  const makeLink = async () => {
    setBusy('link');
    setError(null);
    try {
      setLink(await filesApi.link(item.id, Number(expiry)));
      setCopied(false);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(null);
    }
  };

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
    } catch {
      setError('Copy failed — select the link and copy it yourself.');
    }
  };

  return (
    <AdminModal title={`Share "${item.name}"`} subtitle={item.kind === 'folder' ? 'Everything inside this folder is shared too' : 'Share with other admins'} icon={<Ico i={I.userPlus} className="h-5 w-5" />} onClose={onClose} width="max-w-lg"
      footer={<button type="button" onClick={onClose} className={`${primaryBtn} px-5 py-2.5 text-sm`}>Done</button>}>
      {canManage && (
        <div className="flex flex-wrap gap-2">
          <div className="min-w-[12rem] flex-1">
            <SelectMenu title="Admin" value={pick} onChange={setPick} placeholder={candidates.length ? 'Add an admin…' : 'Everyone has access'}
              options={candidates.map(a => ({ value: a.id, label: a.name }))} />
          </div>
          <div className="w-36"><SelectMenu placeholder="Choose" title="Access" value={pickRole} onChange={v => setPickRole(v as ShareRole)} options={ROLE_OPTIONS} /></div>
          <button type="button" disabled={!pick || busy === pick} onClick={() => setRole(pick, pickRole)} className={`${primaryBtn} h-11 px-4 text-sm`}>Share</button>
        </div>
      )}

      <p className="mb-1 mt-5 text-[11px] font-bold uppercase tracking-[0.14em] text-gray-400">People with access</p>
      <div className="divide-y divide-white/[0.05] light:divide-gray-700">
        <Person id={item.owner_id} admins={admins} me={me} right={<span className="text-xs font-semibold text-gray-400">Owner</span>} />
        {shares.map(s => (
          <Person key={s.user_id} id={s.user_id} admins={admins} me={me} note={s.shared_by ? `Added by ${adminName(s.shared_by, admins, me)}` : undefined}
            right={canManage ? (
              <div className="flex items-center gap-1.5">
                <div className="w-32"><SelectMenu placeholder="Choose" title="Access" value={s.role} onChange={v => setRole(s.user_id, v as ShareRole)} options={ROLE_OPTIONS} /></div>
                <button type="button" onClick={() => setRole(s.user_id, null)} disabled={busy === s.user_id} title="Remove access" aria-label={`Remove ${adminName(s.user_id, admins, me)}`}
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-gray-500 ring-1 ring-inset ring-white/10 transition hover:bg-rose-500/10 hover:text-rose-300">
                  <Ico i={I.close} className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : <span className="text-xs font-semibold text-gray-400">{s.role === 'editor' ? 'Can edit' : 'Can view'}</span>}
          />
        ))}
        {inherited.flatMap(({ from, shares: inh }) => inh.filter(s => s.user_id !== item.owner_id && !shares.some(x => x.user_id === s.user_id)).map(s => (
          <Person key={`${from.id}-${s.user_id}`} id={s.user_id} admins={admins} me={me} note={`Through the folder "${from.name}"`}
            right={<span className="text-xs font-semibold text-gray-500">{s.role === 'editor' ? 'Can edit' : 'Can view'}</span>} />
        )))}
      </div>

      <div className="mt-5 rounded-2xl bg-white/[0.03] p-4 ring-1 ring-inset ring-white/[0.07] light:bg-gray-950">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300 ring-1 ring-inset ring-emerald-400/25">
            <Ico i={team ? I.globe : I.lock} className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white">Admin team</p>
            <p className="text-xs text-gray-500">{team ? `Every admin ${team === 'editor' ? 'can edit' : 'can view'} this` : 'Only the people above'}</p>
          </div>
          {canManage
            ? <div className="w-full sm:w-48"><SelectMenu placeholder="Choose" title="Admin team" value={team || ''} onChange={changeTeam} options={TEAM_OPTIONS} /></div>
            : <span className="text-xs font-semibold text-gray-400">{team ? (team === 'editor' ? 'Can edit' : 'Can view') : 'Off'}</span>}
        </div>
      </div>

      {item.kind === 'file' && canManage && (
        <div className="mt-3 rounded-2xl bg-white/[0.03] p-4 ring-1 ring-inset ring-white/[0.07] light:bg-gray-950">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-400/10 text-sky-300 ring-1 ring-inset ring-sky-400/25"><Ico i={I.link} className="h-4 w-4" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white">Download link</p>
              <p className="text-xs text-gray-500">For people outside Atlas — anyone with it can download until it expires</p>
            </div>
            <div className="w-28"><SelectMenu placeholder="Choose" title="Expires after" value={expiry} onChange={v => { setExpiry(v); setLink(null); }} options={EXPIRY_OPTIONS} /></div>
            <button type="button" onClick={makeLink} disabled={busy === 'link'} className={`${secondaryBtn} h-11 px-3.5 text-xs`}>{link ? 'New link' : 'Create'}</button>
          </div>
          {link && (
            <div className="mt-3 flex items-center gap-2">
              <input readOnly value={link.url} onFocus={e => e.currentTarget.select()} className={`${inputCls} h-10 font-mono text-[11px]`} aria-label="Download link" />
              <button type="button" onClick={copy} className={`${copied ? secondaryBtn : primaryBtn} h-10 shrink-0 px-3.5 text-xs`}>
                <Ico i={copied ? I.check : I.copy} className="h-3.5 w-3.5" />{copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          )}
          {link && <p className="mt-2 text-[11px] text-gray-500">Works until {new Date(link.expires_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}.</p>}
        </div>
      )}
      {!canManage && <p className="mt-4 text-xs text-gray-500">You can view this item. Only its owner and editors can change who has access.</p>}
      <ErrorLine error={error} />
    </AdminModal>
  );
};
