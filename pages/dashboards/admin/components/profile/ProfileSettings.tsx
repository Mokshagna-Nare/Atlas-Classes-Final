import React, { useEffect, useRef, useState } from 'react';
import ModalPortal from '../../../../../components/ModalPortal';
import { ICONS, Svg, Toggle, dangerBtn, inputCls, primaryBtn, secondaryBtn } from '../../../../../components/ui/admin';
import { useAuth } from '../../../../../contexts/AuthContext';
import { useTheme } from '../../../../../contexts/ThemeContext';
import api from '../../../../../services/api';
import { supabase } from '../../../../../services/supabase';
import PhotoEditor from './PhotoEditor';

// "Profile & settings" for admins: photo, display name, preferences and account security.
// Opened from the profile card at the bottom of the sidebar.

type Tab = 'profile' | 'preferences' | 'security';

const CAMERA = 'M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0z';
const USER = 'M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z';
const SLIDERS = 'M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-9.75 0h9.75';
const SHIELD = 'M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z';
const LOCK = 'M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z';

const RAIL_KEY = 'atlas-sidebar-rail:Admin Console';
const WHEN = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
const when = (iso?: string | null) => (iso ? WHEN.format(new Date(iso)).replace(/\b(am|pm)\b/, m => m.toUpperCase()) : '—');

const messageOf = (err: any, fallback: string) => err?.response?.data?.message || fallback;

interface Security { twoStep: boolean; providers: string[]; lastSignIn: string | null; created: string | null }

const ProfileSettings: React.FC<{ onClose: () => void; onLogout: () => void }> = ({ onClose, onLogout }) => {
  const { user, updateUser } = useAuth()!;
  const { theme, setTheme } = useTheme();
  const [tab, setTab] = useState<Tab>('profile');
  const [name, setName] = useState(user?.name || '');
  const [nameTouched, setNameTouched] = useState(false);
  // The profile may still be loading when the window opens.
  useEffect(() => { if (!nameTouched && user?.name) setName(user.name); }, [user?.name, nameTouched]);
  const [savingName, setSavingName] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [savingPhoto, setSavingPhoto] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [security, setSecurity] = useState<Security | null>(null);
  const [confirmEverywhere, setConfirmEverywhere] = useState(false);
  const [railDefault, setRailDefault] = useState(() => { try { return localStorage.getItem(RAIL_KEY) === '1'; } catch { return false; } });
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const photo = user?.logo_url || null;
  const initial = (user?.name || '?').trim().charAt(0).toUpperCase();
  const nameDirty = name.replace(/\s+/g, ' ').trim() !== (user?.name || '').trim();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented && !photoFile) onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose, photoFile]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Account security details, read from the live session.
  useEffect(() => {
    (async () => {
      try {
        const [{ data: u }, factors, level] = await Promise.all([
          supabase.auth.getUser(), supabase.auth.mfa.listFactors(), supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
        ]);
        const providers = ((u.user?.app_metadata as any)?.providers as string[]) || [];
        setSecurity({
          // Admins only reach the console after two-step, so a verified session counts too.
          twoStep: !!factors.data?.totp?.some((f: any) => f.status === 'verified') || level.data?.currentLevel === 'aal2',
          providers,
          lastSignIn: u.user?.last_sign_in_at || null,
          created: u.user?.created_at || null,
        });
      } catch {
        setSecurity({ twoStep: true, providers: [], lastSignIn: null, created: null });
      }
    })();
  }, []);

  const pickFile = (file?: File | null) => {
    if (!file) return;
    setError(null);
    if (!/^image\//.test(file.type)) { setError('Please choose an image (JPG, PNG or WebP).'); return; }
    if (file.size > 15 * 1024 * 1024) { setError('That image is over 15 MB. Please choose a smaller one.'); return; }
    setPhotoFile(file);
  };

  const savePhoto = async (dataUrl: string) => {
    setSavingPhoto(true);
    setError(null);
    try {
      const { data } = await api.post('/auth/me/photo', { image: dataUrl });
      updateUser(data.user);
      setPhotoFile(null);
      setToast('Photo updated');
    } catch (err) {
      setError(messageOf(err, "Couldn't upload your photo. Please try again."));
    } finally {
      setSavingPhoto(false);
    }
  };

  const removePhoto = async () => {
    setError(null);
    try {
      const { data } = await api.delete('/auth/me/photo');
      updateUser(data.user);
      setConfirmRemove(false);
      setToast('Photo removed');
    } catch (err) {
      setError(messageOf(err, "Couldn't remove your photo. Please try again."));
    }
  };

  const saveName = async () => {
    const clean = name.replace(/\s+/g, ' ').trim();
    if (clean.length < 2 || clean.length > 60) { setError('Your name should be 2–60 characters.'); return; }
    setSavingName(true);
    setError(null);
    try {
      const { data } = await api.patch('/auth/me/profile', { name: clean });
      updateUser(data.user);
      setName(data.user.name);
      setToast('Name saved');
    } catch (err) {
      setError(messageOf(err, "Couldn't save your name. Please try again."));
    } finally {
      setSavingName(false);
    }
  };

  const setRail = (value: boolean) => {
    setRailDefault(value);
    try { localStorage.setItem(RAIL_KEY, value ? '1' : '0'); } catch { /* optional */ }
    window.dispatchEvent(new CustomEvent('atlas-sidebar-rail', { detail: { portal: 'Admin Console', collapsed: value } }));
  };

  const signOutEverywhere = async () => {
    try { await supabase.auth.signOut({ scope: 'global' }); } catch { /* still sign out here */ }
    onClose();
    onLogout();
  };

  const tabs: { value: Tab; label: string; icon: string }[] = [
    { value: 'profile', label: 'Profile', icon: USER },
    { value: 'preferences', label: 'Preferences', icon: SLIDERS },
    { value: 'security', label: 'Security', icon: SHIELD },
  ];

  const sectionCls = 'rounded-2xl bg-white/[0.03] p-5 ring-1 ring-inset ring-white/[0.07] light:bg-paper light:ring-gray-700 light:shadow-[0_1px_2px_rgba(16,24,40,0.04)]';
  const labelCls = 'mb-1.5 block text-[11px] font-bold uppercase tracking-[0.14em] text-gray-400';

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[85] flex items-center justify-center bg-scrim/70 p-4 backdrop-blur-md animate-fade-in" onMouseDown={e => e.target === e.currentTarget && !photoFile && onClose()}>
        <div role="dialog" aria-modal="true" aria-label="Profile and settings"
          className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-gradient-to-b from-atlas-raised to-atlas-dark text-white ring-1 ring-white/10 shadow-[0_40px_100px_-20px_rgb(var(--shadow-rgb)/calc(0.95*var(--shadow-k)))] animate-success-pop light:from-paper light:to-paper light:ring-gray-700">

          {/* Hero */}
          <div className="relative h-32 shrink-0 overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(120%_140%_at_15%_0%,rgba(52,211,153,0.45),transparent_55%),radial-gradient(90%_120%_at_100%_0%,rgba(14,116,144,0.45),transparent_60%),linear-gradient(135deg,#052e2b,#0b1f33)] light:bg-[radial-gradient(120%_140%_at_15%_0%,rgba(52,211,153,0.35),transparent_55%),radial-gradient(90%_120%_at_100%_0%,rgba(14,116,144,0.25),transparent_60%),linear-gradient(135deg,#e8f7f0,#e6eef7)]" />
            <div className="absolute inset-0 opacity-[0.15] [background-image:radial-gradient(rgba(255,255,255,0.7)_1px,transparent_1px)] [background-size:18px_18px] light:opacity-30 light:[background-image:radial-gradient(rgba(21,128,90,0.35)_1px,transparent_1px)]" />
            <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl bg-black/25 text-white/80 ring-1 ring-inset ring-white/20 backdrop-blur transition hover:bg-black/40 hover:text-white light:bg-white/70 light:text-gray-300 light:ring-gray-700">
              <Svg d={ICONS.close} />
            </button>
          </div>

          <div className="relative -mt-14 flex shrink-0 flex-col items-center px-6 text-center sm:flex-row sm:items-end sm:gap-5 sm:text-left">
            <div className="group/avatar relative">
              <div className="h-28 w-28 overflow-hidden rounded-[1.75rem] bg-atlas-raised ring-4 ring-atlas-raised shadow-[0_20px_40px_-16px_rgba(16,185,129,0.6)] light:bg-paper light:ring-paper">
                {photo ? (
                  <img src={photo} alt={user?.name} className="keep-original-colors h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-emerald-400 to-atlas-primary text-4xl font-black text-atlas-black light:text-on-accent">{initial}</div>
                )}
              </div>
              <button type="button" onClick={() => { setTab('profile'); fileInput.current?.click(); }} aria-label="Change photo" title="Change photo"
                className="absolute -bottom-1.5 -right-1.5 flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-400 text-gray-950 ring-4 ring-atlas-raised shadow-lg transition hover:scale-105 active:scale-95 light:bg-atlas-primary light:text-on-accent light:ring-paper">
                <Svg d={CAMERA} className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-3 min-w-0 pb-1 sm:mt-0">
              <h2 className="truncate text-2xl font-black tracking-tight">{user?.name}</h2>
              <p className="truncate text-sm text-gray-400">{user?.email}</p>
              <div className="mt-2 flex flex-wrap justify-center gap-1.5 sm:justify-start">
                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-400/10 px-2 py-0.5 text-[11px] font-bold text-emerald-300 ring-1 ring-inset ring-emerald-400/25 light:bg-brand-pale light:text-brand-deep light:ring-brand-line">Administrator</span>
                {security?.twoStep && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-sky-400/10 px-2 py-0.5 text-[11px] font-bold text-sky-300 ring-1 ring-inset ring-sky-400/25">
                    <Svg d={SHIELD} className="h-3 w-3" /> 2-step verified
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="mt-5 shrink-0 px-6">
            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-black/25 p-1 ring-1 ring-inset ring-white/[0.07] light:bg-gray-800 light:ring-gray-700" role="tablist">
              {tabs.map(t => (
                <button key={t.value} type="button" role="tab" aria-selected={tab === t.value} onClick={() => { setTab(t.value); setError(null); }}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl py-2 text-sm font-bold transition ${tab === t.value ? 'bg-gradient-to-b from-emerald-400/25 to-emerald-500/10 text-white ring-1 ring-inset ring-emerald-400/40 light:from-paper light:to-brand-pale light:text-brand-deep light:ring-emerald-500/30' : 'text-gray-400 hover:text-white'}`}>
                  <Svg d={t.icon} className="h-4 w-4" /> {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar px-6 pb-6 pt-5">
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="hidden" onChange={e => { pickFile(e.target.files?.[0]); e.target.value = ''; }} />

            {error && <p role="alert" className="mb-4 rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-200 ring-1 ring-inset ring-rose-400/30 light:text-rose-700">{error}</p>}

            {tab === 'profile' && (photoFile ? (
              <div className={sectionCls}>
                <PhotoEditor file={photoFile} saving={savingPhoto} onCancel={() => { setPhotoFile(null); setError(null); }} onSave={savePhoto} />
              </div>
            ) : (
              <div className="space-y-4 animate-fade-in">
                <section className={sectionCls}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold">Profile photo</h3>
                      <p className="text-xs text-gray-500">Shown in the sidebar and on tasks.</p>
                    </div>
                    {photo && !confirmRemove && (
                      <button type="button" onClick={() => setConfirmRemove(true)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 transition hover:text-rose-300">
                        <Svg d={ICONS.trash} /> Remove
                      </button>
                    )}
                  </div>
                  {confirmRemove ? (
                    <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-rose-500/[0.07] px-4 py-3 text-sm text-rose-100 ring-1 ring-inset ring-rose-400/25 light:text-rose-700">
                      Remove your photo? Your initial will show instead.
                      <span className="ml-auto flex gap-2">
                        <button type="button" onClick={removePhoto} className={`${dangerBtn} h-8 px-3 text-xs`}>Remove</button>
                        <button type="button" onClick={() => setConfirmRemove(false)} className={`${secondaryBtn} h-8 px-3 text-xs`}>Keep</button>
                      </span>
                    </div>
                  ) : (
                    <button type="button"
                      onClick={() => fileInput.current?.click()}
                      onDragOver={e => { e.preventDefault(); setDragging(true); }}
                      onDragLeave={() => setDragging(false)}
                      onDrop={e => { e.preventDefault(); setDragging(false); pickFile(e.dataTransfer.files?.[0]); }}
                      className={`mt-4 flex w-full items-center gap-4 rounded-2xl border-2 border-dashed px-5 py-4 text-left transition ${dragging ? 'border-emerald-400 bg-emerald-400/[0.07]' : 'border-white/10 hover:border-emerald-400/50 hover:bg-white/[0.02] light:border-gray-700'}`}>
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300 ring-1 ring-inset ring-emerald-400/30 light:bg-brand-pale light:text-brand-deep light:ring-brand-line">
                        <Svg d={ICONS.upload} className="h-5 w-5" />
                      </span>
                      <span>
                        <span className="block text-sm font-semibold text-white">{photo ? 'Upload a new photo' : 'Add a photo'}</span>
                        <span className="block text-xs text-gray-500">Drag an image here or click to browse · JPG, PNG or WebP</span>
                      </span>
                    </button>
                  )}
                </section>

                <section className={sectionCls}>
                  <h3 className="mb-4 text-sm font-bold">Personal details</h3>
                  <label htmlFor="profile-name" className={labelCls}>Display name</label>
                  <div className="flex gap-2">
                    <input id="profile-name" value={name} maxLength={60} onChange={e => { setNameTouched(true); setName(e.target.value); }}
                      onKeyDown={e => { if (e.key === 'Enter' && nameDirty) saveName(); }} className={`${inputCls} flex-1`} />
                    <button type="button" onClick={saveName} disabled={!nameDirty || savingName} className={`${primaryBtn} h-11 px-5 text-sm`}>
                      {savingName ? 'Saving…' : 'Save'}
                    </button>
                  </div>
                  <p className="mt-1.5 text-[11px] text-gray-500">Shown to other admins on tasks and in the console.</p>

                  <label className={`${labelCls} mt-5`}>Email</label>
                  <div className="flex h-11 items-center gap-3 rounded-xl bg-black/20 px-4 text-sm text-gray-300 ring-1 ring-inset ring-white/[0.07] light:bg-gray-950 light:ring-gray-700">
                    <Svg d={LOCK} className="h-4 w-4 shrink-0 text-gray-500" />
                    <span className="truncate">{user?.email}</span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-gray-500">Your email is your sign-in ID, so it can't be changed here.</p>
                </section>
              </div>
            ))}

            {tab === 'preferences' && (
              <div className="space-y-4 animate-fade-in">
                <section className={sectionCls}>
                  <h3 className="text-sm font-bold">Appearance</h3>
                  <p className="mb-4 text-xs text-gray-500">Saved on this device.</p>
                  <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Theme">
                    {(['dark', 'light'] as const).map(option => {
                      const on = theme === option;
                      return (
                        <button key={option} type="button" role="radio" aria-checked={on} onClick={e => { const r = e.currentTarget.getBoundingClientRect(); setTheme(option, { x: r.left + r.width / 2, y: r.top + r.height / 2 }); }}
                          className={`group rounded-2xl p-2 text-left ring-2 transition ${on ? 'ring-emerald-400' : 'ring-transparent hover:ring-white/20 light:hover:ring-gray-600'}`}>
                          <span className={`block h-20 overflow-hidden rounded-xl ring-1 ring-inset ${option === 'dark' ? 'bg-[#0b0f17] ring-white/10' : 'bg-[#f4f7f6] ring-black/10'}`}>
                            <span className="flex h-full">
                              <span className={`w-1/4 ${option === 'dark' ? 'bg-[#111827]' : 'bg-white'}`} />
                              <span className="flex flex-1 flex-col gap-1.5 p-2">
                                <span className={`h-2 w-1/2 rounded ${option === 'dark' ? 'bg-white/20' : 'bg-black/15'}`} />
                                <span className={`h-6 rounded-md ${option === 'dark' ? 'bg-white/[0.06]' : 'bg-white shadow-sm'}`} />
                                <span className="h-2 w-1/3 rounded bg-emerald-400/70" />
                              </span>
                            </span>
                          </span>
                          <span className="mt-2 flex items-center justify-between px-1 text-sm font-semibold">
                            {option === 'dark' ? 'Dark' : 'Light'}
                            {on && <Svg d={ICONS.check} className="h-4 w-4 text-emerald-300 light:text-brand-deep" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
                <section className={sectionCls}>
                  <h3 className="text-sm font-bold">Workspace</h3>
                  <p className="mb-4 text-xs text-gray-500">How the console is laid out on this device.</p>
                  <Toggle checked={railDefault} onChange={setRail} label={<span>Keep the sidebar collapsed <span className="ml-1 text-xs font-normal text-gray-500">(⌘/Ctrl + B toggles it anytime)</span></span>} />
                </section>
              </div>
            )}

            {tab === 'security' && (
              <div className="space-y-4 animate-fade-in">
                <section className={`${sectionCls} flex items-start gap-4`}>
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${security?.twoStep ? 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/30 light:bg-brand-pale light:text-brand-deep light:ring-brand-line' : 'bg-amber-400/10 text-amber-300 ring-amber-400/30'}`}>
                    <Svg d={SHIELD} className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold">Two-step verification</h3>
                    <p className="mt-0.5 text-xs text-gray-400">
                      {security === null ? 'Checking…' : security.twoStep ? 'On — your authenticator app is required at every sign-in. Admin access always needs it.' : 'Not set up on this account.'}
                    </p>
                  </div>
                  {security?.twoStep && <span className="ml-auto rounded-lg bg-emerald-400/10 px-2 py-1 text-[11px] font-bold text-emerald-300 ring-1 ring-inset ring-emerald-400/25 light:bg-brand-pale light:text-brand-deep light:ring-brand-line">Active</span>}
                </section>
                <section className={sectionCls}>
                  <h3 className="mb-3 text-sm font-bold">Sign-in</h3>
                  <dl className="grid gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-[11px] font-bold uppercase tracking-[0.14em] text-gray-500">Sign-in methods</dt>
                      <dd className="mt-1 text-gray-200">{security?.providers.length ? security.providers.map(p => (p === 'email' ? 'Email & password' : p.charAt(0).toUpperCase() + p.slice(1))).join(' · ') : '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-bold uppercase tracking-[0.14em] text-gray-500">Last sign-in</dt>
                      <dd className="mt-1 text-gray-200">{when(security?.lastSignIn)}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-bold uppercase tracking-[0.14em] text-gray-500">Account created</dt>
                      <dd className="mt-1 text-gray-200">{when(security?.created)}</dd>
                    </div>
                  </dl>
                </section>
                <section className={sectionCls}>
                  <h3 className="text-sm font-bold">Sessions</h3>
                  <p className="mb-4 text-xs text-gray-500">Signed in somewhere you don't recognise? Sign out everywhere, then sign back in here.</p>
                  {confirmEverywhere ? (
                    <div className="flex flex-wrap items-center gap-2 text-sm text-rose-100 light:text-rose-700">
                      Sign out of every device, including this one?
                      <button type="button" onClick={signOutEverywhere} className={`${dangerBtn} h-9 px-3 text-xs`}>Sign out everywhere</button>
                      <button type="button" onClick={() => setConfirmEverywhere(false)} className={`${secondaryBtn} h-9 px-3 text-xs`}>Cancel</button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => { onClose(); onLogout(); }} className={`${secondaryBtn} h-10 px-4 text-sm`}>Sign out of this device</button>
                      <button type="button" onClick={() => setConfirmEverywhere(true)} className={`${dangerBtn} h-10 px-4 text-sm`}>Sign out everywhere</button>
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>

          {toast && (
            <div className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 animate-success-pop" role="status">
              <span className="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-4 py-2 text-sm font-bold text-gray-950 shadow-[0_12px_30px_-10px_rgba(16,185,129,0.9)] light:bg-atlas-primary light:text-on-accent">
                <Svg d={ICONS.check} /> {toast}
              </span>
            </div>
          )}
        </div>
      </div>
    </ModalPortal>
  );
};

export default ProfileSettings;
