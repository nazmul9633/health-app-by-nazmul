
const SUPABASE_URL = 'https://rvhartcxbooyjofrvfhv.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_LpfrayJbMoqUMGL6z-bbVA_H8i2EdGy';

let supabaseClient = null;
let currentUser = null;
let patientsCache = [];
let currentRole = 'user';

const $ = id => document.getElementById(id);

if (window.supabase?.createClient) {
  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
} else if ($('config-warning')) {
  $('config-warning').hidden = false;
}

function msg(id, text, error = false) {
  const el = $(id);
  if (!el) return;
  el.textContent = text;
  el.style.color = error ? '#b42318' : '#087f6e';
}

function phoneValue() {
  let p = $('phone').value.trim().replace(/[\s()-]/g, '');
  if (/^01\d{9}$/.test(p)) p = '+88' + p;
  if (/^8801\d{9}$/.test(p)) p = '+' + p;
  return p;
}

function phoneEmail(phone) {
  return phone.replace(/\D/g, '') + '@healthappnazmul.com';
}

function validPhone(phone) {
  return /^\+8801\d{9}$/.test(phone);
}

async function requireClient() {
  if (!supabaseClient) {
    msg('auth-message', 'Supabase সংযোগ পাওয়া যাচ্ছে না।', true);
    return false;
  }
  return true;
}

// Registration
$('signup').onclick = async () => {
  if (!await requireClient()) return;

  const phone = phoneValue();
  const password = $('password').value;

  if (!validPhone(phone)) {
    msg('auth-message', 'সঠিক বাংলাদেশি মোবাইল নম্বর দিন।', true);
    return;
  }

  if (password.length < 6) {
    msg('auth-message', 'পাসওয়ার্ড অন্তত ৬ অক্ষরের দিন।', true);
    return;
  }

  msg('auth-message', 'অ্যাকাউন্ট তৈরি হচ্ছে...');

  const { data, error } = await supabaseClient.auth.signUp({
    email: phoneEmail(phone),
    password,
    options: { data: { phone } }
  });

  if (error) {
    msg('auth-message', error.message, true);
    return;
  }

  if (data.session) {
    currentUser = data.user;
    await showApp();
    msg('auth-message', 'অ্যাকাউন্ট তৈরি হয়েছে।');
  } else {
    msg('auth-message', 'অ্যাকাউন্ট তৈরি হয়েছে। এখন লগইন করুন।');
  }
};

// Login
$('login').onclick = async () => {
  if (!await requireClient()) return;

  const phone = phoneValue();
  const password = $('password').value;

  if (!validPhone(phone) || !password) {
    msg('auth-message', 'মোবাইল নম্বর ও পাসওয়ার্ড সঠিকভাবে দিন।', true);
    return;
  }

  msg('auth-message', 'লগইন হচ্ছে...');

  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email: phoneEmail(phone),
    password
  });

  if (error) {
    msg('auth-message', error.message, true);
    return;
  }

  currentUser = data.user;
  await showApp();
};

// Logout
$('logout').onclick = async () => {
  await supabaseClient.auth.signOut();
  currentUser = null;
  currentRole = 'user';
  patientsCache = [];
  $('app-panel').hidden = true;
  $('auth-panel').hidden = false;
  $('admin-panel').hidden = true;
};

// Role and status
async function loadMyRole() {
  currentRole = 'user';

  const { data, error } = await supabaseClient
    .from('profiles')
    .select('role,status')
    .eq('id', currentUser.id)
    .maybeSingle();

  if (error) {
    console.error(error.message);
    msg('auth-message', 'প্রোফাইল যাচাই করা যায়নি।', true);
    return false;
  }

  if (!data) {
    msg('auth-message', 'আপনার প্রোফাইল পাওয়া যায়নি। Admin-এর সঙ্গে যোগাযোগ করুন।', true);
    return false;
  }

  if (data.status !== 'active') {
    await supabaseClient.auth.signOut();
    currentUser = null;
    $('app-panel').hidden = true;
    $('auth-panel').hidden = false;

    msg(
      'auth-message',
      data.status === 'banned'
        ? 'আপনার অ্যাকাউন্ট নিষিদ্ধ।'
        : 'আপনার অ্যাকাউন্ট সাময়িক বন্ধ।',
      true
    );

    return false;
  }

  if (data.role === 'admin') currentRole = 'admin';
  return true;
}

// Show app
async function showApp() {
  if (!currentUser) return;

  if (!await loadMyRole()) return;

  $('auth-panel').hidden = true;
  $('app-panel').hidden = false;
  $('welcome').textContent = 'স্বাগতম';
  $('user-phone').textContent =
    currentUser.user_metadata?.phone || '';

  await loadPatients();

  $('admin-panel').hidden = currentRole !== 'admin';

  if (currentRole === 'admin') {
    await loadAdminDashboard();
  }
}

// Load patients
async function loadPatients() {
  const { data, error } = await supabaseClient
    .from('patients')
    .select('id,name,relation,patient_type,dob')
    .order('created_at', { ascending: false });

  if (error) {
    $('patients-list').textContent = error.message;
    return;
  }

  patientsCache = data || [];

  $('patients-list').innerHTML = '';
  $('record-patient').innerHTML =
    '<option value="">রোগী নির্বাচন করুন</option>';
  $('history-patient').innerHTML =
    '<option value="">রোগী নির্বাচন করুন</option>';

  patientsCache.forEach(p => {
    const label = p.name + ' (' + p.patient_type + ')';

    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = label;
    $('record-patient').appendChild(opt);

    const historyOpt = document.createElement('option');
    historyOpt.value = p.id;
    historyOpt.textContent = label;
    $('history-patient').appendChild(historyOpt);

    const article = document.createElement('article');

    const title = document.createElement('b');
    title.textContent = p.name;

    const detail = document.createElement('div');
    detail.textContent = [p.relation, p.patient_type, p.dob]
      .filter(Boolean).join(' • ');

    article.append(title, detail);
    $('patients-list').appendChild(article);
  });

  if (!patientsCache.length) {
    $('patients-list').textContent =
      'এখনো কোনো রোগী যোগ করা হয়নি।';
  }
}

// Admin dashboard
async function loadAdminDashboard() {
  if (currentRole !== 'admin') return;

  await loadAdminUsers();
  await loadAdminPatients();
}

async function changeUserStatus(userId, status) {
  if (currentRole !== 'admin') return;

  const labels = {
    active: 'Reactivate',
    suspended: 'Suspend',
    banned: 'Permanent Ban'
  };

  if (!confirm(
    'এই ব্যবহারকারীর জন্য ' + labels[status] + ' কার্যকর করতে চান?'
  )) return;

  msg('admin-user-message', 'পরিবর্তন করা হচ্ছে...');

  const { data, error } = await supabaseClient.rpc(
    'admin_set_user_status',
    {
      target_user_id: userId,
      new_status: status
    }
  );

  if (error) {
    msg('admin-user-message', error.message, true);
    return;
  }

  if (!data) {
    msg('admin-user-message', 'ব্যবহারকারী পাওয়া যায়নি।', true);
    return;
  }

  msg('admin-user-message', 'Status পরিবর্তন হয়েছে।');
  await loadAdminUsers();
}

async function loadAdminUsers() {
  const list = $('admin-users-list');
  list.textContent = 'লোড হচ্ছে...';

  const { data, error } = await supabaseClient
    .from('profiles')
    .select('id,phone,role,status')
    .order('id', { ascending: false });

  if (error) {
    list.textContent = error.message;
    msg('admin-user-message', error.message, true);
    return;
  }

  list.innerHTML = '';

  if (!data?.length) {
    list.textContent = 'কোনো ব্যবহারকারী পাওয়া যায়নি।';
    return;
  }

  data.forEach(user => {
    const article = document.createElement('article');

    const title = document.createElement('b');
    title.textContent = user.phone || 'ফোন নম্বর নেই';

    const detail = document.createElement('div');
    detail.textContent =
      'Role: ' + user.role + ' | Status: ' + user.status;

    const idText = document.createElement('small');
    idText.textContent = 'User ID: ' + user.id;

    article.append(title, detail, idText);

    if (user.id !== currentUser.id) {
      const actions = document.createElement('div');
      actions.className = 'actions';

      if (user.status === 'active') {
        actions.append(
          makeActionButton('Suspend', user.id, 'suspended'),
          makeActionButton('Permanent Ban', user.id, 'banned')
        );
      } else if (user.status === 'suspended') {
        actions.append(
          makeActionButton('Reactivate', user.id, 'active'),
          makeActionButton('Permanent Ban', user.id, 'banned')
        );
      } else {
        const banned = document.createElement('p');
        banned.textContent = 'স্থায়ীভাবে নিষিদ্ধ';
        actions.appendChild(banned);
      }

      article.appendChild(actions);
    } else {
      const own = document.createElement('small');
      own.textContent = 'এটি আপনার Admin Account';
      article.appendChild(own);
    }

    list.appendChild(article);
  });

  msg('admin-user-message', 'মোট ব্যবহারকারী: ' + data.length);
}

function makeActionButton(label, userId, status) {
  const button = document.createElement('button');
  button.textContent = label;

  if (status !== 'active') {
    button.className = 'secondary';
  }

  button.onclick = () => changeUserStatus(userId, status);
  return button;
}

async function loadAdminPatients() {
  const list = $('admin-patients-list');
  list.textContent = 'লোড হচ্ছে...';

  const { data, error } = await supabaseClient
    .from('patients')
    .select('id,name,patient_type,owner_id')
    .order('created_at', { ascending: false });

  if (error) {
    list.textContent = error.message;
    msg('admin-patient-message', error.message, true);
    return;
  }

  list.innerHTML = '';

  if (!data?.length) {
    list.textContent = 'কোনো রোগী পাওয়া যায়নি।';
    msg('admin-patient-message', 'মোট রোগী: ০');
    return;
  }

  data.forEach(patient => {
    const article = document.createElement('article');

    const title = document.createElement('b');
    title.textContent = patient.name || 'নাম নেই';

    const detail = document.createElement('div');
    detail.textContent =
      'ধরন: ' + (patient.patient_type || 'উল্লেখ নেই');

    const owner = document.createElement('small');
    owner.textContent = 'User ID: ' + patient.owner_id;

    article.append(title, detail, owner);
    list.appendChild(article);
  });

  msg('admin-patient-message', 'মোট রোগী: ' + data.length);
}

$('admin-refresh').onclick = async () => {
  if (currentRole === 'admin') {
    await loadAdminDashboard();
  }
};

// Add patient
$('add-patient').onclick = async () => {
  const name = $('patient-name').value.trim();

  if (!name) {
    msg('patient-message', 'রোগীর নাম লিখুন।', true);
    return;
  }

  const payload = {
    owner_id: currentUser.id,
    name,
    relation: $('relation').value.trim(),
    patient_type: $('patient-type').value,
    dob: $('dob').value || null,
    phone: $('patient-phone').value.trim() || null
  };

  const { error } = await supabaseClient
    .from('patients')
    .insert(payload);

  if (error) {
    msg('patient-message', error.message, true);
    return;
  }

  msg('patient-message', 'রোগী সংরক্ষণ হয়েছে।');

  ['patient-name', 'dob', 'patient-phone']
    .forEach(id => $(id).value = '');

  $('relation').value = 'Self';

  await loadPatients();

  if (currentRole === 'admin') {
    await loadAdminPatients();
  }
};

// Add health record
$('add-record').onclick = async () => {
  const patientId = $('record-patient').value;

  if (!patientId) {
    msg('record-message', 'আগে রোগী নির্বাচন করুন।', true);
    return;
  }

  const payload = {
    owner_id: currentUser.id,
    patient_id: patientId,
    record_date:
      $('record-date').value || new Date().toISOString().slice(0, 10),
    record_type: $('record-type').value,
    value: $('record-value').value.trim(),
    diagnosis: $('diagnosis').value.trim(),
    medicine: $('medicine').value.trim(),
    notes: $('notes').value.trim()
  };

  const { error } = await supabaseClient
    .from('health_records')
    .insert(payload);

  if (error) {
    msg('record-message', error.message, true);
    return;
  }

  msg('record-message', 'স্বাস্থ্য রেকর্ড সংরক্ষণ হয়েছে।');

  ['record-value', 'diagnosis', 'medicine', 'notes']
    .forEach(id => $(id).value = '');

  // নতুন রেকর্ডের রোগীকে History-তে নির্বাচন করা
  $('history-patient').value = patientId;
  await loadHealthHistory();
};

// Load health record history
async function loadHealthHistory() {
  const patientId = $('history-patient').value;
  const list = $('health-history-list');

  if (!patientId) {
    list.textContent = 'রেকর্ড দেখতে রোগী নির্বাচন করুন।';
    msg('history-message', '');
    return;
  }

  list.textContent = 'রেকর্ড লোড হচ্ছে...';
  msg('history-message', '');

  const { data, error } = await supabaseClient
    .from('health_records')
    .select('record_date,record_type,value,diagnosis,medicine,notes')
    .eq('patient_id', patientId)
    .eq('owner_id', currentUser.id)
    .order('record_date', { ascending: false });

  if (error) {
    list.textContent = error.message;
    msg('history-message', 'রেকর্ড লোড করা যায়নি।', true);
    return;
  }

  list.innerHTML = '';

  if (!data?.length) {
    list.textContent = 'এই রোগীর কোনো স্বাস্থ্য রেকর্ড নেই।';
    msg('history-message', 'কোনো রেকর্ড পাওয়া যায়নি।');
    return;
  }

  data.forEach(record => {
    const article = document.createElement('article');

    const title = document.createElement('b');
    title.textContent =
      record.record_type + ' — ' + record.record_date;

    const details = document.createElement('div');
    details.textContent =
      'মান / ফলাফল: ' + (record.value || 'নেই');

    const diagnosis = document.createElement('p');
    diagnosis.textContent =
      'সমস্যা: ' + (record.diagnosis || 'নেই');

    const medicine = document.createElement('p');
    medicine.textContent =
      'ওষুধ: ' + (record.medicine || 'নেই');

    const notes = document.createElement('p');
    notes.textContent =
      'নোট: ' + (record.notes || 'নেই');

    article.append(title, details, diagnosis, medicine, notes);
    list.appendChild(article);
  });

  msg('history-message', 'মোট রেকর্ড: ' + data.length);
}

// History button and patient selection
$('load-history').onclick = loadHealthHistory;
$('history-patient').onchange = loadHealthHistory;

// ANC calculator
$('calculate-anc').onclick = () => {
  const raw = $('lmp').value;

  if (!raw) {
    msg('anc-result', 'LMP তারিখ নির্বাচন করুন।', true);
    return;
  }

  const lmp = new Date(raw + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const days = Math.floor((today - lmp) / 86400000);

  if (days < 0) {
    msg('anc-result', 'সঠিক LMP তারিখ দিন।', true);
    return;
  }

  const edd = new Date(lmp);
  edd.setDate(edd.getDate() + 280);

  const weeks = Math.floor(days / 7);
  const rem = days % 7;

  msg(
    'anc-result',
    `গর্ভকাল: ${weeks} সপ্তাহ ${rem} দিন। সম্ভাব্য প্রসবের তারিখ (EDD): ${edd.toLocaleDateString('en-GB')}.`
  );
};

// Restore session
(async () => {
  if (!supabaseClient) return;

  const { data } = await supabaseClient.auth.getSession();

  if (data.session) {
    currentUser = data.session.user;
    await showApp();
  }
})();
