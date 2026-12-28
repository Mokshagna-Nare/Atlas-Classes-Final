/**
 * Messages from the public website.
 *
 *   POST   /api/enquiries       anyone   { source, name, institute_name, email, phone, message }
 *   GET    /api/enquiries       admins   newest first, plus how many are new
 *   PATCH  /api/enquiries/:id   admins   { status: 'new' | 'contacted' | 'closed' }
 *   DELETE /api/enquiries/:id   admins
 */
const express = require('express');
const router = express.Router();
const { supabaseAdmin } = require('../supabaseClient');
const { requireAuth } = require('../middleware/requireAuth');
const { limitPerIp } = require('../middleware/limitPerIp');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUSES = ['new', 'contacted', 'closed'];
const LIST_LIMIT = 1000;

const fail = (res, err) => {
  console.error('Enquiries error:', err.code || '', err.message);
  // The table isn't there yet: migration 008 hasn't been run.
  if (err.code === '42P01' || err.code === 'PGRST205') return res.status(503).json({ code: 'not_set_up', message: 'Enquiries are not set up yet.' });
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
};
const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

router.post('/', limitPerIp({ max: 20, windowMs: 60 * 60 * 1000 }), async (req, res) => {
  try {
    const body = req.body || {};
    // A hidden field people never see; bots fill it in. Pretend it worked.
    if (body.website) return res.status(201).json({ ok: true });

    const row = {
      source: body.source === 'institute' ? 'institute' : 'contact',
      name: text(body.name, 120),
      institute_name: text(body.institute_name, 160) || null,
      email: text(body.email, 200).toLowerCase(),
      phone: text(body.phone, 30),
      message: text(body.message, 4000),
    };
    if (!row.name) return res.status(400).json({ message: 'Please enter your name.' });
    if (!/^\S+@\S+\.\S+$/.test(row.email)) return res.status(400).json({ message: 'Please enter a valid email address.' });
    const digits = row.phone.replace(/\D/g, '').length;
    if (digits < 8 || digits > 15) return res.status(400).json({ message: 'Please enter a valid phone number.' });
    if (row.source === 'contact' && !row.message) return res.status(400).json({ message: 'Please write a message.' });
    if (row.source === 'institute' && !row.institute_name) return res.status(400).json({ message: 'Please enter your institute’s name.' });

    const { error } = await supabaseAdmin.from('enquiries').insert(row);
    if (error) throw error;
    res.status(201).json({ ok: true });
  } catch (err) {
    fail(res, err);
  }
});

router.get('/', requireAuth('admin'), async (req, res) => {
  try {
    const [list, fresh] = await Promise.all([
      supabaseAdmin.from('enquiries').select('*').order('created_at', { ascending: false }).limit(LIST_LIMIT),
      supabaseAdmin.from('enquiries').select('id', { count: 'exact', head: true }).eq('status', 'new'),
    ]);
    if (list.error) throw list.error;
    res.json({ items: list.data, new_count: fresh.count || 0 });
  } catch (err) {
    fail(res, err);
  }
});

router.patch('/:id', requireAuth('admin'), async (req, res) => {
  try {
    const status = req.body?.status;
    if (!UUID.test(req.params.id) || !STATUSES.includes(status)) return res.status(400).json({ message: 'That change isn’t valid.' });
    const handled = status === 'new' ? { handled_by: null, handled_at: null } : { handled_by: req.auth.userId, handled_at: new Date().toISOString() };
    const { data, error } = await supabaseAdmin.from('enquiries').update({ status, ...handled }).eq('id', req.params.id).select('*').maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ message: 'This enquiry no longer exists.' });
    res.json({ item: data });
  } catch (err) {
    fail(res, err);
  }
});

router.delete('/:id', requireAuth('admin'), async (req, res) => {
  try {
    if (!UUID.test(req.params.id)) return res.status(400).json({ message: 'That enquiry isn’t valid.' });
    const { error } = await supabaseAdmin.from('enquiries').delete().eq('id', req.params.id);
    if (error) throw error;
    res.json({ ok: true });
  } catch (err) {
    fail(res, err);
  }
});

module.exports = router;
