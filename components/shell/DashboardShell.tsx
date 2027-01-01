import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ATLAS_MARK } from '../brand';
import { LogoutIcon, MenuIcon, XIcon, Cog6ToothIcon } from '../appIcons';
import WelcomeSplash, { shouldShowWelcome } from './WelcomeSplash';
import ThemeToggle from '../ui/ThemeToggle';
import { TileComponent, TileTone, toneLight } from '../appIcons';

export interface ShellNavItem<V extends string> {
  view: V;
  label: string;
  subtitle: string;
  icon: TileComponent;
  /** The page renders its own headline, so the top bar shows only the breadcrumb. */
  hasOwnHeading?: boolean;
  /** Small count shown on the right of the item (e.g. open tasks). */
  badge?: number | null;
  /** Accent for the badge: 'alert' for things needing attention. */
  badgeTone?: 'default' | 'alert';
}

export interface ShellNavGroup<V extends string> {
  heading: string;
  /** One colour for the whole group's tiles; without it each tile keeps its own. */
  tone?: TileTone;
  items: ShellNavItem<V>[];
}

interface DashboardShellProps<V extends string> {
  portalLabel: string;
  brand: React.ReactNode;
  groups: ShellNavGroup<V>[];
  activeView: V;
  onNavigate: (view: V) => void;
  /** avatarFit 'cover' = a personal photo filling the circle; 'contain' (default) = a logo on a white tile. */
  user: { name: string; caption?: string; avatarUrl?: string | null; avatarFit?: 'contain' | 'cover' };
  welcome: { name: string; tagline: string };
  onLogout: () => void;
  children: React.ReactNode;
  /**
   * The children manage their own mounting (several sections kept alive, the hidden ones
   * using the `hidden` attribute), so the shell must not remount them on every view change.
   */
  keepMounted?: boolean;
  /** Docked under the scrolling content (e.g. background tasks); never covers the page. */
  statusBar?: React.ReactNode;
  /** Floats over the content area (e.g. a quick-add button), above the status bar. */
  floating?: React.ReactNode;
  /** Opens the signed-in user's profile & settings (makes the profile card clickable). */
  onOpenProfile?: () => void;
}

const IST_DATE = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
/** "Wed, 7 Oct 2026" — en-IN on its own inserts a comma after the month. */
const istDate = (d: Date) => {
  const p = Object.fromEntries(IST_DATE.formatToParts(d).map(x => [x.type, x.value]));
  return `${p.weekday}, ${p.day} ${p.month} ${p.year}`;
};
const IST_TIME = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true });

/** Live date & time in India Standard Time. Its own component so the per-second tick re-renders only this chip. */
const LiveClock: React.FC = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);
  return (
    <span
      className="hidden sm:inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/5 light:bg-gray-950 light:border-gray-700 text-xs font-semibold text-gray-400 shrink-0"
      title="India Standard Time (UTC+5:30)"
    >
      <span>{istDate(now)}</span>
      <span className="h-3 w-px bg-white/10" aria-hidden="true" />
      <span className="font-mono text-white">{IST_TIME.format(now).replace(/\b(am|pm)\b/, m => m.toUpperCase())}</span>
      <span className="rounded bg-emerald-400/10 px-1.5 py-0.5 text-[10px] font-black tracking-wider text-emerald-300">IST</span>
    </span>
  );
};

// ---------------------------------------------------------------------------
// Collapsible sidebar (desktop): full panel ⇄ slim icon rail. Remembered per portal,
// toggled from the edge handle, the top-bar button or ⌘/Ctrl + B.
// ---------------------------------------------------------------------------
const RAIL_KEY = (portal: string) => `atlas-sidebar-rail:${portal}`;
const FOLDED_KEY = (portal: string) => `atlas-sidebar-folded:${portal}`;
// On short screens (most laptops) the menu rows below sit closer together, so more of it fits.
/** Groups can be folded only where the menu is long enough to need it. */
const FOLDABLE_FROM = 9;
const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const SHORTCUT = IS_MAC ? '⌘B' : 'Ctrl+B';

function useDesktop() {
  const query = '(min-width: 768px)';
  const [desktop, setDesktop] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setDesktop(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  return desktop;
}

interface Tip { label: string; sub?: string; badge?: number | null; alert?: boolean; top: number; left: number }

function DashboardShell<V extends string>({
  portalLabel, brand, groups, activeView, onNavigate, user, welcome, onLogout, children, keepMounted, statusBar, floating, onOpenProfile,
}: DashboardShellProps<V>) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [showWelcome, setShowWelcome] = useState(shouldShowWelcome);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try { return localStorage.getItem(RAIL_KEY(portalLabel)) === '1'; } catch { return false; }
  });
  const [tip, setTip] = useState<Tip | null>(null);
  const desktop = useDesktop();
  const rail = collapsed && desktop; // the phone drawer always shows the full panel
  const mainRef = useRef<HTMLDivElement>(null);

  const activeGroup = groups.find(g => g.items.some(i => i.view === activeView));
  const active = activeGroup?.items.find(i => i.view === activeView);

  // Folded groups, remembered per portal. The open section always stays visible.
  const foldable = groups.reduce((n, g) => n + g.items.length, 0) >= FOLDABLE_FROM;
  const [folded, setFolded] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(FOLDED_KEY(portalLabel)) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch { return []; }
  });
  const toggleFold = (heading: string) => {
    const next = folded.includes(heading) ? folded.filter(h => h !== heading) : [...folded, heading];
    setFolded(next);
    try { localStorage.setItem(FOLDED_KEY(portalLabel), JSON.stringify(next)); } catch { /* optional */ }
  };
  // The light behind the selected item's icon: one element that glides from item to item.
  // Its place is measured, because groups fold and the panel narrows.
  const activeLight = toneLight(activeGroup?.tone ?? active?.icon.ownTone ?? 'emerald');
  const navListRef = useRef<HTMLDivElement>(null);
  const [glow, setGlow] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const list = navListRef.current;
    if (!list) return;
    const measure = () => {
      const icon = list.querySelector<HTMLElement>('[aria-current="page"] [data-nav-icon]');
      if (!icon) { setGlow(null); return; }
      const a = list.getBoundingClientRect();
      const b = icon.getBoundingClientRect();
      const x = Math.round(b.left - a.left + b.width / 2);
      const y = Math.round(b.top - a.top + b.height / 2);
      setGlow(prev => (prev && prev.x === x && prev.y === y ? prev : { x, y }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [activeView, rail]);
  const handleWelcomeDone = useCallback(() => setShowWelcome(false), []);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [activeView]);

  const toggleRail = useCallback(() => {
    setTip(null);
    setCollapsed(prev => {
      const next = !prev;
      try { localStorage.setItem(RAIL_KEY(portalLabel), next ? '1' : '0'); } catch { /* optional */ }
      return next;
    });
  }, [portalLabel]);

  // ⌘/Ctrl + B — unless the admin is typing (B for bold in an editor).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'b') return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      if (!window.matchMedia('(min-width: 768px)').matches) return;
      e.preventDefault();
      toggleRail();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [toggleRail]);

  useEffect(() => { if (!rail) setTip(null); }, [rail]);

  // Settings can change the remembered state ("keep the sidebar collapsed").
  useEffect(() => {
    const onRail = (e: Event) => {
      const detail = (e as CustomEvent).detail || {};
      if (detail.portal === portalLabel) setCollapsed(!!detail.collapsed);
    };
    window.addEventListener('atlas-sidebar-rail', onRail);
    return () => window.removeEventListener('atlas-sidebar-rail', onRail);
  }, [portalLabel]);

  const showTip = (e: React.MouseEvent | React.FocusEvent, content: Omit<Tip, 'top' | 'left'>) => {
    if (!rail) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setTip({ ...content, top: r.top + r.height / 2, left: r.right + 14 });
  };
  const hideTip = () => setTip(null);

  const go = (view: V) => {
    onNavigate(view);
    setIsSidebarOpen(false);
    hideTip();
  };

  const ease = 'duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none';
  // Text that slides away as the panel narrows (kept in the DOM so it can animate back).
  const fade = `transition-[opacity,transform] ${ease} ${rail ? 'pointer-events-none -translate-x-2 opacity-0' : 'opacity-100'}`;

  return (
    <div className="min-h-screen flex bg-atlas-black text-white font-sans">
      {showWelcome && <WelcomeSplash name={welcome.name} portalLabel={portalLabel} tagline={welcome.tagline} onDone={handleWelcomeDone} />}

      {isSidebarOpen && (
        <div className="fixed inset-0 bg-scrim/60 backdrop-blur-sm z-20 md:hidden" onClick={() => setIsSidebarOpen(false)} />
      )}

      <aside
        data-rail={rail || undefined}
        className={`group/side fixed inset-y-0 left-0 bg-atlas-soft/95 backdrop-blur-xl border-r border-white/5 light:bg-paper light:border-gray-700 flex flex-col z-30 shrink-0 h-screen transform transition-[transform,width] ${ease} md:sticky md:top-0 md:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} ${rail ? 'w-[84px]' : 'w-64 xl:w-72'}`}
      >
        {/* Edge handle: collapse / expand */}
        <button
          type="button"
          onClick={toggleRail}
          onMouseEnter={e => showTip(e, { label: rail ? 'Expand sidebar' : 'Collapse sidebar', sub: SHORTCUT })}
          onMouseLeave={hideTip}
          title={rail ? undefined : `Collapse sidebar (${SHORTCUT})`}
          aria-label={rail ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!rail}
          className={`absolute -right-3.5 top-[88px] z-10 hidden h-7 w-7 items-center justify-center rounded-full bg-atlas-raised text-gray-400 ring-1 ring-white/15 shadow-[0_6px_18px_-6px_rgb(var(--shadow-rgb)/calc(0.9*var(--shadow-k)))] transition-all duration-300 hover:scale-110 hover:bg-emerald-400 hover:text-gray-950 hover:ring-emerald-300 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 md:flex light:bg-paper light:ring-gray-700 light:hover:bg-atlas-primary light:hover:text-on-accent opacity-100`}
        >
          <svg className={`h-3.5 w-3.5 transition-transform ${ease} ${rail ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} aria-hidden="true">
            <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        {/* Brand zone */}
        <div className="relative shrink-0 bg-[radial-gradient(120%_90%_at_50%_0%,rgba(52,211,153,0.16),rgba(52,211,153,0.04)_55%,transparent_80%)] light:bg-[radial-gradient(120%_90%_at_50%_0%,rgb(var(--c-brand-pale)),rgb(var(--c-brand-pale)/0.35)_60%,transparent_85%)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/40 to-transparent" aria-hidden="true" />
        <div className={`relative flex items-center pt-6 pb-2 transition-[padding] ${ease} ${rail ? 'px-[16px]' : 'justify-between px-6'}`}>
          <div className={`min-w-0 ${fade} ${rail ? 'absolute' : ''}`}>{brand}</div>
          {/* Compact mark in the rail */}
          <button
            type="button"
            onClick={toggleRail}
            onMouseEnter={e => showTip(e, { label: 'Expand sidebar', sub: SHORTCUT })}
            onMouseLeave={hideTip}
            tabIndex={rail ? 0 : -1}
            aria-hidden={!rail}
            aria-label="Expand sidebar"
            className={`group/mark relative flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl bg-gradient-to-b from-white/[0.08] to-white/[0.02] ring-1 ring-inset ring-white/10 shadow-[0_12px_30px_-12px_rgba(16,185,129,0.55),inset_0_1px_0_rgba(255,255,255,0.08)] transition-[opacity,transform,box-shadow] ${ease} hover:ring-emerald-300/40 hover:shadow-[0_14px_34px_-10px_rgba(16,185,129,0.8)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 light:from-paper light:to-paper light:ring-brand-line light:shadow-[0_1px_2px_rgba(16,24,40,0.06),0_10px_24px_-12px_rgba(21,128,90,0.45)] ${rail ? 'scale-100 opacity-100' : 'pointer-events-none absolute scale-75 opacity-0'}`}
          >
            <span className="pointer-events-none absolute inset-0 rounded-2xl bg-[radial-gradient(circle_at_50%_35%,rgba(52,211,153,0.22),transparent_70%)] opacity-80 transition-opacity group-hover/mark:opacity-100" aria-hidden="true" />
            <img src={ATLAS_MARK} alt="Atlas Classes" className="keep-original-colors relative h-8 w-8 object-contain drop-shadow-[0_2px_6px_rgba(16,185,129,0.35)] transition-transform duration-300 group-hover/mark:scale-110" />
          </button>
          <button onClick={() => setIsSidebarOpen(false)} className="md:hidden text-gray-400 hover:text-white transition-colors" aria-label="Close menu">
            <XIcon className="h-6 w-6" />
          </button>
        </div>
        <p className={`whitespace-nowrap px-6 text-[10px] font-black uppercase tracking-[0.3em] text-atlas-primary/80 transition-[opacity,height,padding] ${ease} ${rail ? 'h-0 pb-4 opacity-0' : 'h-auto pb-5 opacity-100'}`}>{portalLabel}</p>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-emerald-300/35 to-transparent light:via-brand-line" aria-hidden="true" />
        </div>

        <nav className={`flex-grow overflow-y-auto overflow-x-hidden pt-5 md:[@media(max-height:950px)]:pt-3 pb-4 transition-[padding] ${ease} ${rail ? 'px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden' : 'px-3 [scrollbar-width:thin] [scrollbar-color:transparent_transparent] hover:[scrollbar-color:rgb(148_163_184/0.35)_transparent]'}`} aria-label={`${portalLabel} navigation`} onScroll={hideTip}>
          <div ref={navListRef} className="relative space-y-3">
          {glow && (
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute left-0 top-0 !mt-0 h-0 w-0 transition-transform ${ease}`}
              style={{ transform: `translate(${glow.x}px, ${glow.y}px)`, '--nav-light': activeLight } as React.CSSProperties}
            >
              <span className="nav-glow" />
            </span>
          )}
          {groups.map((group, groupIndex) => {
            const isFolded = foldable && !rail && folded.includes(group.heading);
            const hiddenItems = isFolded ? group.items.filter(i => i.view !== activeView) : [];
            const hiddenCount = hiddenItems.reduce((n, i) => n + (i.badge || 0), 0);
            const hiddenAlert = hiddenItems.some(i => i.badge && i.badgeTone === 'alert');
            return (
            <div key={group.heading}>
              {rail ? (
                groupIndex > 0 && <div className="mx-auto mb-3 h-px w-8 bg-white/10 light:bg-gray-700" aria-hidden="true" />
              ) : foldable ? (
                <button
                  type="button"
                  onClick={() => toggleFold(group.heading)}
                  aria-expanded={!isFolded}
                  className="group/head mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-1.5 md:[@media(max-height:950px)]:py-1 text-gray-400 light:text-gray-600 outline-none transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-emerald-400 animate-fade-in"
                >
                  <span className="whitespace-nowrap text-[10px] font-black uppercase tracking-[0.25em]">{group.heading}</span>
                  <span className="h-px flex-1 bg-gradient-to-r from-white/10 to-transparent light:from-gray-700" aria-hidden="true" />
                  {hiddenCount > 0 && (
                    <span className={`min-w-[1.25rem] rounded-full px-1.5 text-center text-[10px] font-black leading-[1.25rem] tabular-nums ${hiddenAlert ? 'bg-rose-500/20 text-rose-200 light:bg-rose-500/[0.12] light:text-rose-300' : 'bg-emerald-400/15 text-emerald-200 light:bg-brand-pale light:text-brand-deep'}`} aria-label={`${hiddenCount} open`}>
                      {hiddenCount > 99 ? '99+' : hiddenCount}
                    </span>
                  )}
                  <svg className={`h-3 w-3 shrink-0 transition-transform duration-300 motion-reduce:transition-none ${isFolded ? '-rotate-90' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} aria-hidden="true">
                    <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              ) : (
                <div className="mb-2 flex items-center gap-3 px-3 animate-fade-in">
                  <p className="whitespace-nowrap text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 light:text-gray-600">{group.heading}</p>
                  <span className="h-px flex-1 bg-gradient-to-r from-white/10 to-transparent light:from-gray-700" aria-hidden="true" />
                </div>
              )}
              <div>
                {group.items.map(({ view, label, subtitle, icon: Icon, badge, badgeTone }) => {
                  const isActive = activeView === view;
                  const isHidden = isFolded && !isActive;
                  return (
                    <div key={view} inert={isHidden} className={`grid grid-cols-1 transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${isHidden ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'}`}>
                    <div className={`min-h-0 ${isHidden ? 'overflow-hidden' : 'pb-1 md:[@media(max-height:950px)]:pb-0.5'}`}>
                    <button
                      onClick={e => {
                        // A mouse click leaves no keyboard-focus ring behind (detail is 0 for Enter/Space).
                        if (e.detail > 0) e.currentTarget.blur();
                        go(view);
                      }}
                      onMouseEnter={e => showTip(e, { label, sub: subtitle, badge, alert: badgeTone === 'alert' })}
                      onMouseLeave={hideTip}
                      onFocus={e => showTip(e, { label, sub: subtitle, badge, alert: badgeTone === 'alert' })}
                      onBlur={hideTip}
                      aria-current={isActive ? 'page' : undefined}
                      aria-label={rail ? `${label}${badge ? `, ${badge} open` : ''}` : undefined}
                      className={`group relative w-full flex items-center gap-3 rounded-2xl py-0.5 md:[@media(max-height:950px)]:py-0 text-sm outline-none transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-300/50 light:focus-visible:outline-brand-line active:scale-[0.98] motion-reduce:transition-none ${rail ? 'px-[9px]' : 'px-2.5'} ${
                        isActive ? 'font-bold text-white' : 'font-semibold text-gray-400 hover:text-gray-100 light:text-gray-400 light:hover:text-white'
                      }`}
                    >
                      <span data-nav-icon className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl md:[@media(max-height:950px)]:h-9`}>
                        <Icon tone={group.tone} className={`h-9 w-9 md:[@media(max-height:950px)]:h-8 md:[@media(max-height:950px)]:w-8 nav-tile motion-reduce:transition-none ${isActive ? 'nav-tile-lit' : ''}`} />
                        {rail && !!badge && (
                          <span className={`absolute -right-1.5 -top-1.5 min-w-[1.1rem] rounded-full px-1 text-center text-[10px] font-black leading-[1.1rem] tabular-nums ring-2 ring-atlas-soft animate-success-pop light:ring-paper ${badgeTone === 'alert' ? 'bg-rose-500 text-white light:text-on-accent' : 'bg-emerald-400 text-gray-950 light:bg-atlas-primary light:text-on-accent'}`} aria-hidden="true">
                            {badge > 9 ? '9+' : badge}
                          </span>
                        )}
                      </span>
                      <span className={`truncate whitespace-nowrap ${fade}`}>{label}</span>
                      {!!badge && (
                        <span className={`ml-auto min-w-[1.5rem] rounded-full px-1.5 py-0.5 text-center text-[11px] font-black tabular-nums ${fade} ${badgeTone === 'alert' ? 'bg-rose-500/20 text-rose-200 light:bg-rose-500/[0.12] light:text-rose-300' : 'bg-emerald-400/15 text-emerald-200 light:bg-emerald-500/[0.14] light:text-brand-deep'}`}
                          aria-label={`${badge} open`}>
                          {badge > 99 ? '99+' : badge}
                        </span>
                      )}
                    </button>
                    </div>
                    </div>
                  );
                })}
              </div>
            </div>
            );
          })}
          </div>
        </nav>

        {/* Profile zone */}
        <div className={`relative shrink-0 bg-black/25 bg-gradient-to-t from-black/30 to-transparent light:bg-gray-950 light:from-gray-950 transition-[padding] ${ease} ${rail ? 'px-3 pb-4 pt-5' : 'px-4 pb-4 pt-5'}`}>
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/45 to-transparent light:via-brand-line" aria-hidden="true" />
          <div className={`flex items-center rounded-2xl border transition-all ${ease} ${rail ? 'flex-col gap-1.5 border-white/[0.08] bg-white/[0.04] px-1.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] light:border-gray-700 light:bg-paper light:shadow-[0_1px_2px_rgba(16,24,40,0.05)]' : 'gap-3 p-3 bg-white/[0.04] border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] light:bg-paper light:border-gray-700 light:shadow-[0_1px_2px_rgba(16,24,40,0.05)]'}`}>
            <button
              type="button"
              onClick={onOpenProfile}
              disabled={!onOpenProfile}
              onMouseEnter={e => showTip(e, { label: user.name, sub: onOpenProfile ? 'Profile & settings' : user.caption })}
              onMouseLeave={hideTip}
              onFocus={e => showTip(e, { label: user.name, sub: onOpenProfile ? 'Profile & settings' : user.caption })}
              onBlur={hideTip}
              aria-label={onOpenProfile ? `${user.name} — profile and settings` : user.name}
              className={`group/me flex min-w-0 items-center gap-3 rounded-xl text-left outline-none transition focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:cursor-default ${rail ? '' : '-m-1.5 flex-1 p-1.5 enabled:hover:bg-white/[0.05] light:enabled:hover:bg-gray-950'}`}
            >
              <span className="relative shrink-0">
                {user.avatarUrl && user.avatarFit === 'cover' ? (
                  <img src={user.avatarUrl} alt="" className="keep-original-colors h-10 w-10 rounded-xl object-cover ring-2 ring-emerald-400/40 shadow-[0_6px_16px_-6px_rgba(16,185,129,0.6)] transition group-enabled/me:group-hover/me:ring-emerald-300 light:ring-brand-line" />
                ) : user.avatarUrl ? (
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-paper p-1">
                    <img src={user.avatarUrl} alt="" className="h-full w-full object-contain" />
                  </span>
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-atlas-primary font-black text-atlas-black">
                    {user.name?.charAt(0).toUpperCase() || '?'}
                  </span>
                )}
                {onOpenProfile && (
                  <span className="absolute -bottom-1 -right-1 flex h-[18px] w-[18px] scale-75 items-center justify-center rounded-full bg-atlas-raised text-gray-300 opacity-0 ring-2 ring-atlas-soft transition-all duration-200 group-hover/me:scale-100 group-hover/me:opacity-100 group-focus-visible/me:scale-100 group-focus-visible/me:opacity-100 light:bg-paper light:text-gray-300 light:ring-paper" aria-hidden="true">
                    <Cog6ToothIcon className="h-3 w-3" />
                  </span>
                )}
              </span>
              <span className={`min-w-0 flex-1 ${rail ? 'hidden' : 'animate-fade-in'}`}>
                <span className="block truncate text-sm font-bold text-white" title={user.name}>{user.name}</span>
                {user.caption && (
                  <span className="relative block h-4 overflow-hidden text-[11px] text-gray-400">
                    <span className={`block truncate transition-transform duration-200 ${onOpenProfile ? 'group-hover/me:-translate-y-4' : ''}`}>{user.caption}</span>
                    {onOpenProfile && <span className="block truncate text-emerald-300 transition-transform duration-200 group-hover/me:-translate-y-4 light:text-brand-deep">Profile &amp; settings</span>}
                  </span>
                )}
              </span>
            </button>
            <button
              onClick={onLogout}
              onMouseEnter={e => showTip(e, { label: 'Log out' })}
              onMouseLeave={hideTip}
              title={rail ? undefined : 'Log out'}
              aria-label="Log out"
              className="p-2 rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
            >
              <LogoutIcon className="h-5 w-5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Rail tooltip (fixed, so the scrolling nav can't clip it) */}
      {rail && tip && (
        <div role="tooltip" style={{ top: tip.top, left: tip.left }}
          className="pointer-events-none fixed z-40 -translate-y-1/2 animate-menu-in">
          <div className="relative flex items-center gap-2.5 whitespace-nowrap rounded-xl bg-atlas-raised px-3 py-2 ring-1 ring-white/10 shadow-[0_16px_40px_-12px_rgb(var(--shadow-rgb)/calc(0.9*var(--shadow-k)))] light:bg-gray-100 light:ring-0">
            <span className="absolute -left-1 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rotate-45 bg-atlas-raised ring-1 ring-white/10 [clip-path:polygon(0_0,0_100%,100%_100%)] light:bg-gray-100 light:ring-0" aria-hidden="true" />
            <span>
              <span className="block text-[13px] font-bold text-white light:text-on-accent">{tip.label}</span>
              {tip.sub && <span className="block text-[11px] text-gray-400 light:text-on-accent/70">{tip.sub}</span>}
            </span>
            {!!tip.badge && (
              <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-black tabular-nums ${tip.alert ? 'bg-rose-500 text-white light:text-on-accent' : 'bg-emerald-400 text-gray-950 light:bg-atlas-primary light:text-on-accent'}`}>{tip.badge} open</span>
            )}
          </div>
        </div>
      )}

      <main className="relative flex-1 min-w-0 h-screen flex flex-col">
        <div className="relative flex-1 min-h-0">
        <div ref={mainRef} className="absolute inset-0 overflow-y-auto">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.08),transparent_70%)]" />

        <header className="sticky top-0 z-10 bg-atlas-black/80 backdrop-blur-xl border-b border-white/5 light:bg-paper/85 light:border-gray-700 px-4 sm:px-8 py-4 flex items-center gap-4">
          <button onClick={() => setIsSidebarOpen(true)} className="md:hidden text-gray-300 p-1" aria-label="Open menu">
            <MenuIcon className="h-6 w-6" />
          </button>
          {active && !active.hasOwnHeading && <active.icon tone={activeGroup?.tone} className="hidden h-10 w-10 shrink-0 sm:inline-flex" />}
          <div className="min-w-0 flex-1">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-gray-500 font-semibold shrink-0">{portalLabel}</span>
              <span className="hidden sm:inline text-gray-700 shrink-0">/</span>
              {active?.hasOwnHeading ? (
                // The page shows its own title, so this stays a quiet "where am I".
                <>
                  <span className="hidden md:inline text-gray-500 font-semibold shrink-0">{activeGroup?.heading}</span>
                  <span className="hidden md:inline text-gray-700 shrink-0">/</span>
                  <span className="font-bold text-white truncate" aria-current="page">{active.label}</span>
                </>
              ) : (
                <span className="font-heading text-lg sm:text-xl font-black text-white tracking-tight truncate">{active?.label}</span>
              )}
            </nav>
            {active && !active.hasOwnHeading && <p className="text-xs sm:text-sm text-gray-400 truncate mt-0.5">{active.subtitle}</p>}
          </div>
          <LiveClock />
          <ThemeToggle />
        </header>

        <div className={`relative px-4 sm:px-8 py-6 sm:py-8 ${floating ? 'pb-24' : ''}`}>
          {/* No per-section scroll animations here: animating sections gives each its own
              stacking context, which traps dropdowns (z-50) beneath the next section. */}
          {keepMounted ? children : (
            <div key={activeView} className="animate-view-in">
              {children}
            </div>
          )}
        </div>
        </div>
        {floating && <div className="pointer-events-none absolute inset-0 z-[15]">{floating}</div>}
        </div>
        {statusBar}
      </main>
    </div>
  );
}

export default DashboardShell;
