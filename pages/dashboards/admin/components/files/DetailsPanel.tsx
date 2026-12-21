import React, { useEffect, useState } from 'react';
import ModalPortal from '../../../../../components/ModalPortal';
import { secondaryBtn, textareaCls } from '../../../../../components/ui/admin';
import { AdminAvatar, FileGlyph, I } from './FileParts';
import { Ico } from './icons';
import {
  Activity, Admin, CATEGORY_META, FileItem, ROLE_LABEL, Share, adminName, categoryOf, filesApi, formatBytes, fullDate, messageOf, timeAgo,
} from './fileModel';

// Side panel with an item's details, who can open it, its description and history.

const ACTION_TEXT: Record<string, (d: Record<string, any>, name: (id: string) => string) => string> = {
  created: () => 'created this folder',
  uploaded: () => 'uploaded this file',
  copied: d => `made this copy of "${d.from}"`,
  renamed: d => `renamed it from "${d.from}"`,
  moved: d => `moved it to ${d.to}`,
  trashed: () => 'moved it to the trash',
  restored: () => 'restored it from the trash',
  shared: (d, name) => `shared it with ${name(d.user_id)} (${d.role === 'editor' ? 'can edit' : 'can view'})`,
  unshared: (d, name) => `stopped sharing it with ${name(d.user_id)}`,
  team_access: d => (d.role ? `let every admin ${d.role === 'editor' ? 'edit' : 'view'} it` : 'turned off admin-team access'),
  described: () => 'updated the description',
  downloaded: () => 'downloaded it',
  link: d => `created a download link (${d.expires_in >= 604800 ? '7 days' : d.expires_in >= 86400 ? '1 day' : '1 hour'})`,
};

export const DetailsPanel: React.FC<{
  item: FileItem;
  me: string;
  admins: Admin[];
  path: string;
  thumb?: string | null;
  shares: Share[];
  childCount: number | null;
  onShare: () => void;
  onChanged: () => void;
  onClose: () => void;
}> = ({ item, me, admins, path, thumb, shares, childCount, onShare, onChanged, onClose }) => {
  const [activity, setActivity] = useState<Activity[] | null>(null);
  const [description, setDescription] = useState(item.description);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canEdit = item.role !== 'viewer';
  const name = (id: string) => adminName(id, admins, me);

  useEffect(() => {
    let live = true;
    setActivity(null);
    setDescription(item.description);
    filesApi.activity(item.id).then(a => live && setActivity(a)).catch(() => live && setActivity([]));
    return () => { live = false; };
  }, [item.id, item.description, item.updated_at]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !e.defaultPrevented && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const saveDescription = async () => {
    if (description.trim() === item.description) return;
    setSaving(true);
    setError(null);
    try {
      await filesApi.update(item.id, { description: description.trim() });
      onChanged();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setSaving(false);
    }
  };

  const row = (label: string, value: React.ReactNode) => (
    <div className="flex items-start justify-between gap-4 py-2 text-sm">
      <span className="shrink-0 text-gray-500">{label}</span>
      <span className="min-w-0 text-right font-medium text-gray-200">{value}</span>
    </div>
  );

  const people = [item.owner_id, ...shares.map(s => s.user_id)].filter((v, i, a) => v && a.indexOf(v) === i) as string[];

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[85] bg-scrim/40 backdrop-blur-[2px] animate-fade-in" onMouseDown={onClose} />
      <aside role="dialog" aria-label={`Details of ${item.name}`}
        className="fixed inset-y-0 right-0 z-[86] flex w-full max-w-md flex-col bg-gradient-to-b from-atlas-raised to-atlas-dark shadow-[-30px_0_80px_-30px_rgba(0,0,0,0.6)] ring-1 ring-white/10 animate-slide-in-right light:from-paper light:to-paper light:ring-gray-700">
        <header className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-6 py-4 light:border-gray-700">
          <p className="text-[11px] font-black uppercase tracking-[0.22em] text-emerald-400">Details</p>
          <button type="button" onClick={onClose} aria-label="Close details" className="flex h-9 w-9 items-center justify-center rounded-xl text-gray-400 ring-1 ring-inset ring-white/10 transition hover:bg-white/[0.06] hover:text-white">
            <Ico i={I.close} />
          </button>
        </header>
        <div className="custom-scrollbar flex-1 overflow-y-auto px-6 py-5">
          <div className="flex flex-col items-center text-center">
            {thumb ? <img src={thumb} alt="" className="keep-original-colors mb-4 max-h-48 w-full rounded-2xl object-contain ring-1 ring-white/10" /> : <div className="mb-4"><FileGlyph item={item} size="xl" /></div>}
            <h3 className="break-all text-lg font-bold leading-snug text-white">{item.name}</h3>
            <p className="mt-1 text-xs text-gray-500">{CATEGORY_META[categoryOf(item)].label}{item.kind === 'file' ? ` · ${formatBytes(item.size_bytes)}` : childCount !== null ? ` · ${childCount} item${childCount === 1 ? '' : 's'}` : ''}</p>
          </div>

          <div className="mt-6 rounded-2xl bg-white/[0.03] p-4 ring-1 ring-inset ring-white/[0.07] light:bg-gray-950">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-gray-400">Who has access</p>
              <button type="button" onClick={onShare} className="text-xs font-bold text-emerald-300 hover:text-emerald-200">{canEdit ? 'Manage' : 'View'}</button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {people.map(id => (
                <span key={id} className="flex items-center gap-2 rounded-full bg-white/[0.04] py-1 pl-1 pr-3 text-xs text-gray-300 ring-1 ring-inset ring-white/[0.07]">
                  <AdminAvatar id={id} admins={admins} me={me} />{name(id)}
                </span>
              ))}
              {item.team_access && <span className="flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 ring-1 ring-inset ring-emerald-400/25"><Ico i={I.globe} className="h-3.5 w-3.5" />All admins {item.team_access === 'editor' ? 'can edit' : 'can view'}</span>}
            </div>
            <p className="mt-3 text-xs text-gray-500">Your access: <span className="font-semibold text-gray-300">{ROLE_LABEL[item.role]}</span></p>
          </div>

          <div className="mt-4 divide-y divide-white/[0.05] light:divide-gray-700">
            {row('Location', path)}
            {row('Owner', name(item.owner_id || ''))}
            {row('Created', fullDate(item.created_at))}
            {row('Modified', fullDate(item.updated_at))}
            {item.kind === 'file' && item.mime_type && row('Format', <span className="font-mono text-xs">{item.mime_type}</span>)}
            {item.trashed_at && row('Trashed', `${timeAgo(item.trashed_at)} by ${name(item.trashed_by || '')}`)}
          </div>

          <div className="mt-5">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-gray-400">Description</p>
            {canEdit ? (
              <>
                <textarea value={description} onChange={e => setDescription(e.target.value)} onBlur={saveDescription} maxLength={1000} rows={3}
                  placeholder="Add notes for other admins…" className={`${textareaCls} text-sm`} aria-label="Description" />
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-gray-500">
                  <span>{saving ? 'Saving…' : description.trim() !== item.description ? 'Saves when you click away' : ''}</span>
                  {description.trim() !== item.description && <button type="button" onClick={saveDescription} className={`${secondaryBtn} px-2.5 py-1 text-[11px]`}>Save</button>}
                </div>
              </>
            ) : <p className="text-sm text-gray-300">{item.description || <span className="text-gray-500">No description.</span>}</p>}
            {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}
          </div>

          <div className="mt-6">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-gray-400">Activity</p>
            {activity === null && <div className="space-y-2">{[0, 1, 2].map(i => <div key={i} className="h-10 animate-pulse rounded-xl bg-white/[0.04]" />)}</div>}
            {activity && activity.length === 0 && <p className="text-xs text-gray-500">No activity yet.</p>}
            <ol className="relative space-y-4 border-l border-white/10 pl-5 light:border-gray-700">
              {activity?.map(a => (
                <li key={a.id} className="relative">
                  <span className="absolute -left-[29px] top-0"><AdminAvatar id={a.actor_id} admins={admins} me={me} /></span>
                  <p className="text-[13px] leading-snug text-gray-300">
                    <span className="font-semibold text-white">{name(a.actor_id || '')}</span> {(ACTION_TEXT[a.action] || (() => a.action))(a.details || {}, name)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-gray-500" title={fullDate(a.created_at)}>{timeAgo(a.created_at)}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </aside>
    </ModalPortal>
  );
};

export default DetailsPanel;
