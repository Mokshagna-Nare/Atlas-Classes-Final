import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import ModalPortal from '../../../../../components/ModalPortal';
import { Svg } from '../../../../../components/ui/admin';
import { Avatar as TaskAvatar } from '../tasks/TaskParts';
import { Admin, CATEGORY_META, FileItem, categoryOf, extOf, tintOf } from './fileModel';

// Small building blocks shared by the Files screens.

export const I = {
  dots: 'M12 6.75a.75.75 0 110-1.5.75.75 0 010 1.5zM12 12.75a.75.75 0 110-1.5.75.75 0 010 1.5zM12 18.75a.75.75 0 110-1.5.75.75 0 010 1.5z',
  star: 'M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z',
  share: 'M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z',
  userPlus: 'M19 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM4 19.235v-.11a6.375 6.375 0 0112.75 0v.109A12.318 12.318 0 0110.374 21c-2.331 0-4.512-.645-6.374-1.766z',
  download: 'M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3',
  eye: 'M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z M15 12a3 3 0 11-6 0 3 3 0 016 0z',
  move: 'M3.75 9.776c.112-.017.227-.026.344-.026h15.812c.117 0 .232.009.344.026m-16.5 0a2.25 2.25 0 00-1.883 2.542l.857 6a2.25 2.25 0 002.227 1.932H19.05a2.25 2.25 0 002.227-1.932l.857-6a2.25 2.25 0 00-1.883-2.542m-16.5 0V6A2.25 2.25 0 016 3.75h3.879a1.5 1.5 0 011.06.44l2.122 2.12a1.5 1.5 0 001.06.44H18A2.25 2.25 0 0120.25 9v.776',
  copy: 'M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 00-3.375-3.375h-1.5a1.125 1.125 0 01-1.125-1.125v-1.5a3.375 3.375 0 00-3.375-3.375H9.75',
  link: 'M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244',
  info: 'M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z',
  grid: 'M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z',
  list: 'M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zM3.75 12h.007v.008H3.75V12zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm-.375 5.25h.007v.008H3.75v-.008zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z',
  home: 'M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25',
  clock: 'M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z',
  chevronRight: 'M8.25 4.5l7.5 7.5-7.5 7.5',
  chevronLeft: 'M15.75 19.5L8.25 12l7.5-7.5',
  chevronDown: 'M19.5 8.25l-7.5 7.5-7.5-7.5',
  folderPlus: 'M12 10.5v6m3-3H9m4.06-7.19l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z',
  folderUp: 'M9 13.5l3-3m0 0l3 3m-3-3v6m1.06-10.19l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z',
  restore: 'M9 15L3 9m0 0l6-6M3 9h12a6 6 0 010 12h-3',
  palette: 'M4.098 19.902a3.75 3.75 0 005.304 0l6.401-6.402M6.75 21A3.75 3.75 0 013 17.25V4.125C3 3.504 3.504 3 4.125 3h5.25c.621 0 1.125.504 1.125 1.125v4.072M6.75 21a3.75 3.75 0 003.75-3.75V8.197M6.75 21h13.125c.621 0 1.125-.504 1.125-1.125v-5.25c0-.621-.504-1.125-1.125-1.125h-4.072M10.5 8.197l2.88-2.88c.438-.439 1.15-.439 1.59 0l3.712 3.713c.44.44.44 1.152 0 1.59l-2.879 2.88M6.75 17.25h.008v.008H6.75v-.008z',
  globe: 'M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418',
  lock: 'M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z',
  zoomIn: 'M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607zM10.5 7.5v6m3-3h-6',
  zoomOut: 'M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607zM13.5 10.5h-6',
  external: 'M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25',
};

export const StarSolid: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M10.788 3.21c.448-1.077 1.976-1.077 2.424 0l2.082 5.007 5.404.433c1.164.093 1.636 1.545.749 2.305l-4.117 3.527 1.257 5.273c.271 1.136-.964 2.033-1.96 1.425L12 18.354 7.373 21.18c-.996.608-2.231-.29-1.96-1.425l1.257-5.273-4.117-3.527c-.887-.76-.415-2.212.749-2.305l5.404-.433 2.082-5.006z" />
  </svg>
);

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
      <Svg d={meta.icon} className={icon} />
      {ext && (size === 'lg' || size === 'xl') && (
        <span className="absolute -bottom-1.5 rounded-md bg-gray-950 px-1.5 py-px text-[9px] font-black uppercase tracking-wider text-gray-300 ring-1 ring-white/10 light:bg-paper light:ring-gray-700">{ext.slice(0, 5)}</span>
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
  icon?: string;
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
    ref.current?.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus();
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
              {entry.icon ? <Svg d={entry.icon} className="h-4 w-4 shrink-0 opacity-80" /> : entry.checked !== undefined ? <span className="h-4 w-4 shrink-0" /> : null}
              <span className="min-w-0 flex-1 truncate">{entry.label}</span>
              {entry.checked && <Svg d="M4.5 12.75l6 6 9-13.5" className="h-4 w-4 shrink-0 text-emerald-400" />}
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
          <Svg d={tone === 'error' ? 'M6 18L18 6M6 6l12 12' : 'M4.5 12.75l6 6 9-13.5'} className="h-3 w-3" />
        </span>
        <span className="max-w-[60vw] truncate">{message}</span>
        {action && (
          <button type="button" onClick={() => { action.run(); onClose(); }} className="rounded-lg px-2.5 py-1 font-bold text-emerald-300 hover:bg-white/10 light:text-emerald-200">
            {action.label}
          </button>
        )}
        <button type="button" onClick={onClose} aria-label="Dismiss" className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 hover:bg-white/10 hover:text-white light:text-gray-600">
          <Svg d="M6 18L18 6M6 6l12 12" className="h-3.5 w-3.5" />
        </button>
      </div>
    </ModalPortal>
  );
};
