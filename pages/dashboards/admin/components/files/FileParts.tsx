import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import ModalPortal from '../../../../../components/ModalPortal';
import { I, Ico, IconComp } from './icons';
import { Avatar as TaskAvatar } from '../tasks/TaskParts';
import { Admin, CATEGORY_META, FileItem, categoryOf, extOf, tintOf } from './fileModel';

// Small building blocks shared by the Files screens.

export { I, Ico } from './icons';

export const StarSolid: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => <Ico i={I.starSolid} className={className} />;

/** The coloured type tile for an item; images show their thumbnail when one is loaded. */
export const FileGlyph: React.FC<{ item: FileItem; size?: 'sm' | 'md' | 'lg' | 'xl'; thumb?: string | null }> = ({ item, size = 'md', thumb }) => {
  const [broken, setBroken] = useState(false);
  const box = { sm: 'h-8 w-8 rounded-lg', md: 'h-10 w-10 rounded-xl', lg: 'h-14 w-14 rounded-2xl', xl: 'h-20 w-20 rounded-3xl' }[size];
  const icon = { sm: 'h-4 w-4', md: 'h-5 w-5', lg: 'h-7 w-7', xl: 'h-9 w-9' }[size];
  if (thumb && !broken) {
    return <img src={thumb} alt="" loading="lazy" onError={() => setBroken(true)} className={`keep-original-colors ${box} shrink-0 object-cover ring-1 ring-white/10 light:ring-gray-700`} />;
  }
  const meta = CATEGORY_META[categoryOf(item)];
  const ext = item.kind === 'file' ? extOf(item.name) : '';
  return (
    <span className={`relative flex ${box} shrink-0 items-center justify-center ring-1 ring-inset ${tintOf(item)}`}>
      <Ico i={meta.icon} className={icon} />
      {ext && (size === 'lg' || size === 'xl') && (
        <span className="absolute -bottom-1.5 rounded-md bg-gray-950 px-1.5 py-px text-[10px] font-black uppercase tracking-wider text-gray-300 ring-1 ring-white/10 light:bg-paper light:ring-gray-700">{ext.slice(0, 5)}</span>
      )}
    </span>
  );
};

export const AdminAvatar: React.FC<{ id: string | null; admins: Admin[]; me: string | null; size?: 'sm' | 'md' }> = props => (
  <TaskAvatar {...(props as any)} />
);

/** A stack of up to 3 avatars, e.g. everyone an item is shared with. */
export const AvatarStack: React.FC<{ ids: string[]; admins: Admin[]; me: string | null }> = ({ ids, admins, me }) => (
  <span className="flex -space-x-1.5">
    {ids.slice(0, 3).map(id => (
      <span key={id} className="rounded-full ring-2 ring-gray-950 light:ring-paper"><AdminAvatar id={id} admins={admins} me={me} /></span>
    ))}
    {ids.length > 3 && <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-[10px] font-bold text-gray-300 ring-2 ring-gray-950 light:ring-paper">+{ids.length - 3}</span>}
  </span>
);

// ---------------------------------------------------------------------------
// Popover menu (row actions, "New", sort…), positioned next to its trigger or the pointer.
// ---------------------------------------------------------------------------

export interface MenuEntry {
  label: string;
  icon?: IconComp;
  onSelect: () => void;
  tone?: 'danger';
  hint?: string;
  disabled?: boolean;
  checked?: boolean;
}
export type MenuItems = (MenuEntry | 'divider' | { heading: string })[];

export const Menu: React.FC<{ at: { x: number; y: number; alignRight?: boolean }; items: MenuItems; onClose: () => void; width?: number }> = ({ at, items, onClose, width = 232 }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const h = el.offsetHeight;
    let left = at.alignRight ? at.x - width : at.x;
    let top = at.y;
    left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
    if (top + h > window.innerHeight - 8) top = Math.max(8, at.y - h - (at.alignRight ? 40 : 0));
    setPos({ left, top });
  }, [at, width]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } };
    const onScroll = (e: Event) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onClose);
    ref.current?.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onClose);
    };
  }, [onClose]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const buttons = [...(ref.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') || [])];
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[(i + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus();
  };

  return (
    <ModalPortal>
      <div
        ref={ref}
        role="menu"
        onKeyDown={onKeyDown}
        onContextMenu={e => e.preventDefault()}
        style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999, width }}
        className="fixed z-[300] overflow-hidden rounded-2xl bg-atlas-raised/95 p-1.5 shadow-[0_24px_60px_-12px_rgb(var(--shadow-rgb)/calc(0.9*var(--shadow-k)))] ring-1 ring-white/10 backdrop-blur-xl animate-menu-in light:bg-paper light:ring-gray-700"
      >
        {items.map((entry, i) => {
          if (entry === 'divider') return <div key={i} className="my-1 h-px bg-white/[0.07] light:bg-gray-700" />;
          if ('heading' in entry) return <p key={i} className="px-3 pb-1 pt-2 text-[10px] font-black uppercase tracking-[0.18em] text-gray-500">{entry.heading}</p>;
          return (
            <button
              key={i}
              type="button"
              role="menuitem"
              disabled={entry.disabled}
              onClick={() => { onClose(); entry.onSelect(); }}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] font-medium outline-none transition disabled:cursor-not-allowed disabled:opacity-40 ${
                entry.tone === 'danger'
                  ? 'text-rose-300 hover:bg-rose-500/10 focus:bg-rose-500/10'
                  : 'text-gray-200 hover:bg-white/[0.06] hover:text-white focus:bg-white/[0.06] focus:text-white light:hover:bg-gray-800 light:focus:bg-gray-800'
              }`}
            >
              {entry.icon ? <Ico i={entry.icon} className="h-4 w-4 opacity-80" /> : entry.checked !== undefined ? <span className="h-4 w-4 shrink-0" /> : null}
              <span className="min-w-0 flex-1 truncate">{entry.label}</span>
              {entry.checked && <Ico i={I.check} className="h-4 w-4 text-emerald-400" />}
              {entry.hint && <kbd className="shrink-0 rounded-md bg-white/[0.06] px-1.5 py-0.5 font-sans text-[10px] font-semibold text-gray-500 light:bg-gray-800">{entry.hint}</kbd>}
            </button>
          );
        })}
      </div>
    </ModalPortal>
  );
};

/** Hook: open a Menu at a button (below, right-aligned) or at the pointer (right-click). */
export function useMenu() {
  const [menu, setMenu] = useState<{ at: { x: number; y: number; alignRight?: boolean }; items: MenuItems } | null>(null);
  const fromButton = (e: React.MouseEvent, items: MenuItems) => {
    e.stopPropagation();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setMenu({ at: { x: r.right, y: r.bottom + 6, alignRight: true }, items });
  };
  const fromPointer = (e: React.MouseEvent, items: MenuItems) => {
    e.preventDefault();
    e.stopPropagation();
    setMenu({ at: { x: e.clientX, y: e.clientY }, items });
  };
  const node = menu ? <Menu at={menu.at} items={menu.items} onClose={() => setMenu(null)} /> : null;
  return { fromButton, fromPointer, node, close: () => setMenu(null) };
}

/** Bottom toast with an optional action (e.g. Undo). */
export const Toast: React.FC<{ message: string; tone?: 'ok' | 'error'; action?: { label: string; run: () => void }; onClose: () => void }> = ({ message, tone = 'ok', action, onClose }) => {
  useEffect(() => {
    const t = window.setTimeout(onClose, action ? 7000 : 4000);
    return () => window.clearTimeout(t);
  }, [message, action, onClose]);
  return (
    <ModalPortal>
      <div role="status" className="fixed bottom-6 left-1/2 z-[310] flex -translate-x-1/2 items-center gap-3 rounded-2xl bg-gray-950/95 py-2.5 pl-4 pr-2 text-sm text-white shadow-[0_20px_50px_-15px_rgba(0,0,0,0.6)] ring-1 ring-white/10 backdrop-blur-xl animate-rise-in light:bg-gray-100 light:text-paper">
        <span className={`flex h-5 w-5 items-center justify-center rounded-full ${tone === 'error' ? 'bg-rose-500' : 'bg-emerald-500'} text-white light:text-paper`}>
          <Ico i={tone === 'error' ? I.close : I.check} className="h-3.5 w-3.5" />
        </span>
        <span className="max-w-[60vw] truncate">{message}</span>
        {action && (
          <button type="button" onClick={() => { action.run(); onClose(); }} className="rounded-lg px-2.5 py-1 font-bold text-emerald-300 hover:bg-white/10 light:text-emerald-200">
            {action.label}
          </button>
        )}
        <button type="button" onClick={onClose} aria-label="Dismiss" className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 hover:bg-white/10 hover:text-white light:text-gray-600">
          <Ico i={I.close} className="h-4 w-4" />
        </button>
      </div>
    </ModalPortal>
  );
};
