import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MailTile } from '../../../../../components/appIcons';
import api from '../../../../../services/api';
import { AdminModal, Chip, IconButton, ICONS, PageHeader, Segmented, Svg, dangerBtn, inputCls, secondaryBtn } from '../../../../../components/ui/admin';

// Admin → Enquiries: messages from the home page contact form, and institutes asking for a login.

type Status = 'new' | 'contacted' | 'closed';

interface Enquiry {
  id: string;
  source: 'contact' | 'institute';
  name: string;
  institute_name: string | null;
  email: string;
  phone: string;
  message: string;
  status: Status;
  created_at: string;
}

const STATUS: Record<Status, { label: string; tone: 'emerald' | 'sky' | 'gray' }> = {
  new: { label: 'New', tone: 'emerald' },
  contacted: { label: 'Contacted', tone: 'sky' },
  closed: { label: 'Closed', tone: 'gray' },
};

const fmtDate = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const messageOf = (err: any) => err?.response?.data?.message || 'We couldn’t reach the server. Please try again.';

/** WhatsApp needs the country code; a bare 10-digit number is taken as Indian. */
const whatsappNumber = (phone: string) => {
  const digits = phone.replace(/\D/g, '').replace(/^0+/, '');
  return digits.length === 10 ? `91${digits}` : digits;
};

export const fetchEnquiries = async (): Promise<{ items: Enquiry[]; new_count: number }> => (await api.get('/enquiries')).data;

const linkBtn = `${secondaryBtn} h-9 max-w-full px-3 text-xs`;

const EnquiriesPage: React.FC<{ onNewCount: (count: number) => void }> = ({ onNewCount }) => {
  const [items, setItems] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notSetUp, setNotSetUp] = useState(false);
  const [tab, setTab] = useState<Status | 'all'>('new');
  const [query, setQuery] = useState('');
  const [deleting, setDeleting] = useState<Enquiry | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchEnquiries();
      setItems(data.items);
      setNotSetUp(false);
    } catch (err: any) {
      if (err?.response?.data?.code === 'not_set_up') setNotSetUp(true);
      else setError(messageOf(err));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => {
    const c = { new: 0, contacted: 0, closed: 0 };
    for (const i of items) c[i.status]++;
    return c;
  }, [items]);
  useEffect(() => { if (!loading && !error) onNewCount(counts.new); }, [counts.new, loading, error, onNewCount]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter(i => (tab === 'all' || i.status === tab) && (!q || `${i.name} ${i.institute_name || ''} ${i.email} ${i.phone} ${i.message}`.toLowerCase().includes(q)));
  }, [items, tab, query]);

  const setStatus = async (item: Enquiry, status: Status) => {
    setBusy(item.id);
    setError('');
    try {
      await api.patch(`/enquiries/${item.id}`, { status });
      setItems(list => list.map(i => (i.id === item.id ? { ...i, status } : i)));
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    const { id } = deleting;
    setBusy(id);
    setError('');
    try {
      await api.delete(`/enquiries/${id}`);
      setItems(list => list.filter(i => i.id !== id));
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(null);
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={MailTile}
        title="Enquiries"
        subtitle="Messages from the website, and institutes asking for access"
        aside={<button type="button" onClick={load} disabled={loading} className={`${secondaryBtn} h-11 px-4 text-sm`}>{loading ? 'Loading…' : 'Refresh'}</button>}
      />

      {notSetUp ? (
        <p className="flex items-start gap-3 rounded-2xl bg-amber-400/[0.06] p-5 text-sm text-amber-200/90 ring-1 ring-inset ring-amber-400/25">
          <Svg d={ICONS.warning} className="mt-0.5 h-4 w-4 shrink-0" />
          <span>One step left: run <b>backend/migrations/008_enquiries.sql</b> in Supabase → SQL Editor. Until then, the website asks visitors to email instead.</span>
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-full overflow-x-auto [&>div]:min-w-[29rem]">
              <Segmented<Status | 'all'>
                value={tab}
                onChange={setTab}
                options={[
                  { value: 'new', label: <span className="whitespace-nowrap">{`New ${counts.new}`}</span> },
                  { value: 'contacted', label: <span className="whitespace-nowrap">{`Contacted ${counts.contacted}`}</span> },
                  { value: 'closed', label: <span className="whitespace-nowrap">{`Closed ${counts.closed}`}</span> },
                  { value: 'all', label: <span className="whitespace-nowrap">{`All ${items.length}`}</span> },
                ]}
              />
            </div>
            <div className="relative lg:w-80">
              <Svg d={ICONS.search} className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
              <input value={query} onChange={e => setQuery(e.target.value)} aria-label="Search enquiries" placeholder="Search name, phone, message…" className={`${inputCls} pl-10`} />
            </div>
          </div>

          {error && <p role="alert" className="rounded-xl bg-rose-500/10 p-3.5 text-sm text-rose-300 ring-1 ring-inset ring-rose-400/25">{error}</p>}

          <div className="space-y-3">
            {visible.map(item => (
              <article key={item.id} className="rounded-2xl bg-gradient-to-b from-gray-900/80 to-gray-900/50 p-5 ring-1 ring-inset ring-white/[0.07] light:from-paper light:to-paper light:ring-gray-700">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="break-words text-base font-bold text-white">{item.institute_name || item.name}</h3>
                    <p className="mt-0.5 text-xs text-gray-500">{item.institute_name ? `${item.name} · ` : ''}{fmtDate(item.created_at)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {item.source === 'institute' && <Chip tone="violet">Wants institute access</Chip>}
                    <Chip tone={STATUS[item.status].tone}>{STATUS[item.status].label}</Chip>
                  </div>
                </div>
                {item.message && <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-gray-300 [overflow-wrap:anywhere]">{item.message}</p>}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <a href={`tel:${item.phone.replace(/[^\d+]/g, '')}`} className={linkBtn}>Call {item.phone}</a>
                  <a href={`https://wa.me/${whatsappNumber(item.phone)}`} target="_blank" rel="noopener noreferrer" className={linkBtn}>WhatsApp</a>
                  <a href={`mailto:${item.email}`} className={linkBtn}><Svg d={ICONS.mail} className="h-4 w-4 shrink-0" /><span className="truncate">{item.email}</span></a>
                  <span className="flex flex-wrap items-center gap-2 sm:ml-auto">
                    {(['new', 'contacted', 'closed'] as Status[]).filter(s => s !== item.status).map(s => (
                      <button key={s} type="button" disabled={busy === item.id} onClick={() => setStatus(item, s)} className={`${secondaryBtn} h-9 px-3 text-xs`}>
                        {s === 'new' ? 'Mark as new' : s === 'contacted' ? 'Mark contacted' : 'Close'}
                      </button>
                    ))}
                    <IconButton icon={ICONS.trash} label="Delete enquiry" tone="danger" disabled={busy === item.id} onClick={() => setDeleting(item)} />
                  </span>
                </div>
              </article>
            ))}
            {!visible.length && !error && (
              <p className="rounded-2xl border border-dashed border-white/10 py-16 text-center text-sm text-gray-500 light:border-gray-700">
                {loading ? 'Loading…' : query ? 'Nothing matches your search.' : tab === 'new' ? 'No new enquiries.' : 'Nothing here yet.'}
              </p>
            )}
          </div>
        </>
      )}

      {deleting && (
        <AdminModal
          icon={ICONS.trash}
          tone="rose"
          title="Delete this enquiry?"
          subtitle={deleting.institute_name || deleting.name}
          width="max-w-md"
          onClose={() => setDeleting(null)}
          footer={
            <>
              <button type="button" onClick={() => setDeleting(null)} className={`${secondaryBtn} px-4 py-2.5 text-sm`}>Cancel</button>
              <button type="button" onClick={remove} disabled={busy === deleting.id} className={`${dangerBtn} px-4 py-2.5 text-sm`}>Delete</button>
            </>
          }
        >
          <p className="text-sm text-gray-300">The message and contact details are removed for all admins. This can’t be undone.</p>
        </AdminModal>
      )}
    </div>
  );
};

export default EnquiriesPage;
