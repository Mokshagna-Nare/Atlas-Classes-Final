const express = require('express'); 
const router = express.Router();
const { supabaseAdmin, createAnonClient } = require('../supabaseClient');
const { requireAuth, identify } = require('../middleware/requireAuth');
const { limitPerIp } = require('../middleware/limitPerIp');

// Institutes may only act on their own students; admins on any institute's.
// Returns the institute to use, or false when an institute asks for another institute.
function scopedInstituteId(req, requested) {
  if (req.auth.role === 'admin') return requested;
  if (requested && requested !== req.auth.instituteId) return false;
  return req.auth.instituteId;
}

async function canManageStudent(req, studentId) {
  if (req.auth.role === 'admin') return true;
  const { data } = await supabaseAdmin.from('users').select('institute_id, role').eq('id', studentId).maybeSingle();
  return Boolean(data && data.role === 'student' && data.institute_id === req.auth.instituteId);
}

// ---------------------------------------------------------
// 0. WHO AM I — profile + two-step level for the current Supabase session
// ---------------------------------------------------------
router.get('/me', async (req, res) => {
  try {
    const result = await identify(req);
    if (!result.auth) return res.status(result.status).json({ message: result.message });

    const { data: p } = await supabaseAdmin
      .from('users')
      .select('id, name, email, role, institute_id, class_id, roll_no, logo_url')
      .eq('id', result.auth.userId)
      .single();
    res.json({ aal: result.auth.aal, user: { ...p, class_id: p.class_id || null, roll_no: p.roll_no || null, logo_url: p.logo_url || null } });
  } catch (err) {
    res.status(500).json({ message: 'Could not load your profile.' });
  }
});

// ---------------------------------------------------------
// 0b. MY PROFILE (admins): display name and profile photo
//     Photos are cropped to a square in the browser and sent as a data URL.
// ---------------------------------------------------------
const PROFILE_BUCKET = 'institute-logos';
const PHOTO_PREFIX = 'admins/';
const PHOTO_MAX_BYTES = 3 * 1024 * 1024;

const profileOf = async (userId) => {
  const { data, error } = await supabaseAdmin
    .from('users')
    .select('id, name, email, role, institute_id, class_id, roll_no, logo_url, created_at')
    .eq('id', userId)
    .single();
  if (error) throw error;
  return { ...data, class_id: data.class_id || null, roll_no: data.roll_no || null, logo_url: data.logo_url || null };
};

/** Storage path of a photo we stored ourselves (so we only ever delete our own files). */
const ownPhotoPath = (url, userId) => {
  const marker = `/object/public/${PROFILE_BUCKET}/`;
  const at = String(url || '').indexOf(marker);
  if (at < 0) return null;
  const path = decodeURIComponent(String(url).slice(at + marker.length).split('?')[0]);
  return path.startsWith(`${PHOTO_PREFIX}${userId}-`) ? path : null;
};

router.patch('/me/profile', requireAuth('admin'), async (req, res) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.replace(/\s+/g, ' ').trim() : '';
    if (name.length < 2 || name.length > 60) return res.status(400).json({ message: 'Your name should be 2–60 characters.' });
    const { error } = await supabaseAdmin.from('users').update({ name }).eq('id', req.auth.userId);
    if (error) throw error;
    res.json({ user: await profileOf(req.auth.userId) });
  } catch (err) {
    console.error('Profile update failed:', err.message);
    res.status(500).json({ message: "Couldn't save your profile. Please try again." });
  }
});

router.post('/me/photo', requireAuth('admin'), async (req, res) => {
  try {
    const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body?.image || ''));
    if (!match) return res.status(400).json({ message: 'Please choose a JPG, PNG or WebP image.' });
    const bytes = Buffer.from(match[2], 'base64');
    if (!bytes.length || bytes.length > PHOTO_MAX_BYTES) return res.status(400).json({ message: 'The photo must be smaller than 3 MB.' });

    const before = await profileOf(req.auth.userId);
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const path = `${PHOTO_PREFIX}${req.auth.userId}-${Date.now()}.${ext}`;
    const up = await supabaseAdmin.storage.from(PROFILE_BUCKET).upload(path, bytes, { contentType: `image/${match[1]}`, upsert: false });
    if (up.error) throw up.error;
    const url = supabaseAdmin.storage.from(PROFILE_BUCKET).getPublicUrl(path).data.publicUrl;

    const { error } = await supabaseAdmin.from('users').update({ logo_url: url }).eq('id', req.auth.userId);
    if (error) throw error;

    const old = ownPhotoPath(before.logo_url, req.auth.userId);
    if (old) await supabaseAdmin.storage.from(PROFILE_BUCKET).remove([old]).catch(() => undefined);
    res.json({ user: await profileOf(req.auth.userId) });
  } catch (err) {
    console.error('Photo upload failed:', err.message);
    res.status(500).json({ message: "Couldn't upload your photo. Please try again." });
  }
});

router.delete('/me/photo', requireAuth('admin'), async (req, res) => {
  try {
    const before = await profileOf(req.auth.userId);
    const { error } = await supabaseAdmin.from('users').update({ logo_url: null }).eq('id', req.auth.userId);
    if (error) throw error;
    const old = ownPhotoPath(before.logo_url, req.auth.userId);
    if (old) await supabaseAdmin.storage.from(PROFILE_BUCKET).remove([old]).catch(() => undefined);
    res.json({ user: await profileOf(req.auth.userId) });
  } catch (err) {
    console.error('Photo removal failed:', err.message);
    res.status(500).json({ message: "Couldn't remove your photo. Please try again." });
  }
});

// 1. CREATE INSTITUTE
router.post('/create-institute', requireAuth('admin'), async (req, res) => {
  try {
    const { name, email, password, logo_url } = req.body;
    console.log("--- INCOMING REQUEST ---");
    console.log("Logo URL Received:", logo_url ? logo_url : "None");

    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: email,
      password: password,
      email_confirm: true 
    });

    if (authError) throw new Error(authError.message);

    const userId = authData.user.id;

    const { data: instData, error: instError } = await supabaseAdmin
      .from('institutes')
      .insert([{ id: userId, name: name, logo_url: logo_url }])
      .select()
      .single();

    if (instError) throw new Error(instError.message);

    const { error: userError } = await supabaseAdmin
      .from('users')
      .insert([{
        id: userId,
        institute_id: userId,
        role: 'institute',
        email: email,
        name: name,
        logo_url: logo_url
      }]);

    if (userError) throw new Error(userError.message);

    res.status(201).json({ message: 'Institute created successfully', user: authData.user });

  } catch (err) {
    console.error("Error:", err.message);
    res.status(400).json({ message: err.message || 'Failed to create institute' });
  }
});

// ---------------------------------------------------------
// 2. DELETE INSTITUTE & USER COMPLETELY
// ---------------------------------------------------------
router.delete('/delete-institute/:id', requireAuth('admin'), async (req, res) => {
  try {
    const { id } = req.params; 
    console.log(`Attempting to delete institute with ID: ${id}`);

    // 1. Get the actual user ID from the users table using the institute_id
    const { data: userRecord, error: userError } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('institute_id', id)
      .single();

    if (userError && userError.code !== 'PGRST116') {
      throw new Error(userError.message);
    }

    const actualUserId = userRecord ? userRecord.id : id;

    // 2. Delete from public.users FIRST
    const { error: userTableDeleteError } = await supabaseAdmin
      .from('users')
      .delete()
      .eq('id', actualUserId);
      
    if (userTableDeleteError) {
        console.warn("Could not delete from users table:", userTableDeleteError.message);
    }

    // 3. Delete from public.institutes SECOND
    const { error: instDeleteError } = await supabaseAdmin
      .from('institutes')
      .delete()
      .eq('id', id);

    if (instDeleteError) {
        console.warn("Could not delete from institutes table:", instDeleteError.message);
    }

    // 4. Finally, Delete from Supabase Auth
    const { error: authDeleteError } = await supabaseAdmin.auth.admin.deleteUser(actualUserId);
    if (authDeleteError) {
        console.warn("Could not delete from Auth:", authDeleteError.message);
    }

    console.log(`Successfully deleted institute with ID: ${id}`);
    res.status(200).json({ message: 'Institute permanently deleted from all tables' });

  } catch (err) {
    console.error("Delete Error:", err.message);
    res.status(400).json({ message: err.message || 'Failed to delete institute' });
  }
});

// ---------------------------------------------------------
// 2b. STUDENT SIGN-UP (public): students who aren't with a partner institute.
//     Always creates a student with no institute or class, whatever the request says.
// ---------------------------------------------------------
router.post('/signup', limitPerIp({ max: 60, windowMs: 60 * 60 * 1000 }), async (req, res) => {
  const body = req.body || {};
  const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (body.role && body.role !== 'student') return res.status(403).json({ message: 'Institute accounts are created by the Atlas team. Please request access instead.' });
  if (name.length < 2 || name.length > 120) return res.status(400).json({ message: 'Please enter your full name.' });
  if (email.length > 200 || !/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: 'Please enter a valid email address.' });
  if (password.length < 8) return res.status(400).json({ message: 'Use at least 8 characters for your password.' });
  if (Buffer.byteLength(password) > 72) return res.status(400).json({ message: 'That password is too long. Use 72 characters or fewer.' });

  try {
    const { data, error } = await supabaseAdmin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) {
      if (error.code === 'email_exists' || /already (been )?registered/i.test(error.message)) {
        return res.status(409).json({ code: 'email_taken', message: 'An account with this email already exists. Please sign in instead.' });
      }
      if (error.code === 'weak_password') return res.status(400).json({ message: 'That password is too easy to guess. Please choose a stronger one.' });
      throw error;
    }
    const { error: profileError } = await supabaseAdmin.from('users').insert([{ id: data.user.id, role: 'student', name, email, institute_id: null, class_id: null }]);
    if (profileError) {
      // Don't leave a login without a profile behind.
      await supabaseAdmin.auth.admin.deleteUser(data.user.id).catch(() => {});
      throw profileError;
    }
    res.status(201).json({ ok: true });
  } catch (err) {
    console.error('Signup Error:', err.message);
    res.status(500).json({ message: 'We couldn’t create your account. Please try again.' });
  }
});

// ---------------------------------------------------------
// 3. UNIVERSAL LOGIN (Handles Admin, Institute, and Student)
// ---------------------------------------------------------
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // 1. Authenticate with Supabase Auth
    const { data: authData, error: authError } = await createAnonClient().auth.signInWithPassword({
      email,
      password,
    });

    if (authError) throw authError;

    // 2. Fetch User Profile from 'users' table
    const { data: userProfile, error: profileError } = await supabaseAdmin
      .from('users')
      .select('*')
      .eq('id', authData.user.id)
      .single();

    if (profileError || !userProfile) {
      return res.status(404).json({ message: 'User profile not found in database.' });
    }

    // Admins sign in through the admin console (Google or email + two-step verification).
    if (userProfile.role === 'admin') {
      return res.status(403).json({ message: 'Administrators sign in from the admin console.' });
    }

    // 3. IF NO LOGO IN USERS, FETCH IT FROM INSTITUTES TABLE (Fallback)
    let logoUrl = userProfile.logo_url;
    
    if (!logoUrl && userProfile.role === 'institute') {
       const { data: instData } = await supabaseAdmin
         .from('institutes')
         .select('logo_url')
         .eq('id', userProfile.institute_id)
         .single();
         
       if (instData && instData.logo_url) {
           logoUrl = instData.logo_url;
       }
    }

    // 4. Return JSON exactly as frontend expects (ADDED refreshToken)
    res.json({
      token: authData.session.access_token,
      refreshToken: authData.session.refresh_token, // Added for frontend session injection
      user: {
        id: userProfile.id,
        name: userProfile.name,
        email: userProfile.email,
        role: userProfile.role,
        institute_id: userProfile.institute_id,
        class_id: userProfile.class_id || null,
        roll_no: userProfile.roll_no || null,
        logo_url: logoUrl || null
      }
    });

  } catch (err) {
    console.error("Login Error:", err.message);
    const msg = err.message || 'Invalid credentials';
    res.status(400).json({ message: msg });
  }
});

// ---------------------------------------------------------
// 4. UPDATE INSTITUTE DETAILS
// ---------------------------------------------------------
router.put('/update-institute/:id', requireAuth('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, password, logo_url } = req.body;
    
    console.log(`Attempting to update institute: ${id}`);

    // 1. Find the associated Auth user ID
    const { data: userRecord, error: userRecordError } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('institute_id', id)
      .single();

    if (userRecordError && userRecordError.code !== 'PGRST116') {
       throw new Error(userRecordError.message);
    }

    // 2. Update Supabase Auth Email/Password
    if (userRecord && userRecord.id && (email || password)) {
        const updateAuthData = {
           email_confirm: true,
           user_metadata: { password_updated: new Date().toISOString() }
        };
        
        if (email) updateAuthData.email = email;
        if (password) updateAuthData.password = password;
        
        const { error: authUpdateError } = await supabaseAdmin.auth.admin.updateUserById(
            userRecord.id, 
            updateAuthData
        );

        if (authUpdateError) throw new Error(authUpdateError.message);
    }

    // 3. Update public.institutes table
    const updateInstData = {};
    if (name) updateInstData.name = name;
    if (logo_url !== undefined) updateInstData.logo_url = logo_url;

    if (Object.keys(updateInstData).length > 0) {
      const { error: instError } = await supabaseAdmin
        .from('institutes')
        .update(updateInstData)
        .eq('id', id);

      if (instError) throw new Error(instError.message);
    }

    // 4. Update public.users table
    if (userRecord && userRecord.id) {
       const updateUserData = {};
       if (name) updateUserData.name = name;
       if (email) updateUserData.email = email;
       if (logo_url !== undefined) updateUserData.logo_url = logo_url;

       if (Object.keys(updateUserData).length > 0) {
          await supabaseAdmin
            .from('users')
            .update(updateUserData)
            .eq('id', userRecord.id);
       }
    }

    console.log(`Successfully updated institute: ${id}`);
    res.status(200).json({ message: 'Institute updated successfully' });
  } catch (err) {
    console.error("Update Error:", err.message);
    res.status(400).json({ message: err.message || 'Failed to update institute' });
  }
});

// ---------------------------------------------------------
// 5. CREATE STUDENT (institute/admin provisions a student login)
// ---------------------------------------------------------
router.post('/create-student', requireAuth('admin', 'institute'), async (req, res) => {
  try {
    const { name, email, password, class_id, roll_no } = req.body;
    const institute_id = scopedInstituteId(req, req.body.institute_id);
    if (institute_id === false) return res.status(403).json({ message: 'You can only add students to your own institute.' });

    if (!name || !email || !password || !institute_id) {
      return res.status(400).json({ message: 'name, email, password and institute_id are required.' });
    }

    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true
    });

    if (authError) throw new Error(authError.message);

    const userId = authData.user.id;

    const { error: userError } = await supabaseAdmin
      .from('users')
      .insert([{
        id: userId,
        institute_id,
        class_id: class_id || null,
        roll_no: roll_no || null,
        role: 'student',
        email,
        name
      }]);

    if (userError) {
      // Roll back the auth user so we don't leave an orphaned login
      await supabaseAdmin.auth.admin.deleteUser(userId).catch(() => {});
      throw new Error(userError.message);
    }

    res.status(201).json({ message: 'Student created successfully', user: { id: userId, name, email, institute_id, class_id, roll_no } });
  } catch (err) {
    console.error("Create Student Error:", err.message);
    res.status(400).json({ message: err.message || 'Failed to create student' });
  }
});

// ---------------------------------------------------------
// 5b. BULK CREATE STUDENTS (from an uploaded spreadsheet)
// ---------------------------------------------------------
router.post('/bulk-create-students', requireAuth('admin', 'institute'), async (req, res) => {
  const { students } = req.body;
  const institute_id = scopedInstituteId(req, req.body.institute_id);
  if (institute_id === false) return res.status(403).json({ message: 'You can only add students to your own institute.' });

  if (!institute_id || !Array.isArray(students) || students.length === 0) {
    return res.status(400).json({ message: 'institute_id and a non-empty students array are required.' });
  }
  if (students.length > 500) {
    return res.status(400).json({ message: 'Please upload at most 500 students per file.' });
  }

  const results = [];

  // Sequential, not Promise.all: Supabase Auth admin.createUser is rate-limited,
  // and we want a clean per-row success/failure report either way.
  for (const row of students) {
    const { name, email, password, class_id, roll_no } = row || {};
    if (!name || !email || !password) {
      results.push({ email: email || '(missing)', success: false, message: 'Missing name, email, or password.' });
      continue;
    }
    try {
      const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true
      });
      if (authError) throw new Error(authError.message);

      const userId = authData.user.id;
      const { error: userError } = await supabaseAdmin
        .from('users')
        .insert([{ id: userId, institute_id, class_id: class_id || null, roll_no: roll_no || null, role: 'student', email, name }]);

      if (userError) {
        await supabaseAdmin.auth.admin.deleteUser(userId).catch(() => {});
        throw new Error(userError.message);
      }

      results.push({ id: userId, name, email, password, class_id: class_id || null, roll_no: roll_no || null, success: true });
    } catch (err) {
      results.push({ email, success: false, message: err.message || 'Failed to create this student.' });
    }
  }

  const successCount = results.filter(r => r.success).length;
  res.status(200).json({
    message: `Created ${successCount} of ${students.length} students.`,
    results
  });
});

// ---------------------------------------------------------
// 6. UPDATE STUDENT
// ---------------------------------------------------------
router.put('/update-student/:id', requireAuth('admin', 'institute'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!(await canManageStudent(req, id))) return res.status(403).json({ message: 'You can only manage students of your own institute.' });
    const { name, email, password, class_id, roll_no } = req.body;

    if (email || password) {
      const updateAuthData = {};
      if (email) updateAuthData.email = email;
      if (password) updateAuthData.password = password;
      const { error: authUpdateError } = await supabaseAdmin.auth.admin.updateUserById(id, updateAuthData);
      if (authUpdateError) throw new Error(authUpdateError.message);
    }

    const updateUserData = {};
    if (name !== undefined) updateUserData.name = name;
    if (email !== undefined) updateUserData.email = email;
    if (class_id !== undefined) updateUserData.class_id = class_id;
    if (roll_no !== undefined) updateUserData.roll_no = roll_no;

    if (Object.keys(updateUserData).length > 0) {
      const { error: userError } = await supabaseAdmin
        .from('users')
        .update(updateUserData)
        .eq('id', id)
        .eq('role', 'student');
      if (userError) throw new Error(userError.message);
    }

    res.status(200).json({ message: 'Student updated successfully' });
  } catch (err) {
    console.error("Update Student Error:", err.message);
    res.status(400).json({ message: err.message || 'Failed to update student' });
  }
});

// ---------------------------------------------------------
// 7. DELETE STUDENT
// ---------------------------------------------------------
router.delete('/delete-student/:id', requireAuth('admin', 'institute'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!(await canManageStudent(req, id))) return res.status(403).json({ message: 'You can only manage students of your own institute.' });

    const { error: userDeleteError } = await supabaseAdmin
      .from('users')
      .delete()
      .eq('id', id)
      .eq('role', 'student');
    if (userDeleteError) console.warn("Could not delete from users table:", userDeleteError.message);

    const { error: authDeleteError } = await supabaseAdmin.auth.admin.deleteUser(id);
    if (authDeleteError) console.warn("Could not delete from Auth:", authDeleteError.message);

    res.status(200).json({ message: 'Student permanently deleted' });
  } catch (err) {
    console.error("Delete Student Error:", err.message);
    res.status(400).json({ message: err.message || 'Failed to delete student' });
  }
});

module.exports = router;