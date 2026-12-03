
const SUPABASE_URL = 'https://rvhartcxbooyjofrvfhv.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_LpfrayJbMoqUMGL6z-bbVA_H8i2EdGy';

const supabaseClient = window.supabase?.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

let currentUser = null;
let currentRole = 'user';
let patientsCache = [];

const $ = id => document.getElementById(id);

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

function today() {
  return new Date().toISOString().slice(0, 10);
}

function addDays(date, days) {
  const d = new Date(date + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return d;
}

function ageText(dob) {
  if (!dob) return 'জন্ম তারিখ নেই';
  const birth = new Date(dob + 'T00:00:00');
  const now = new Date();
  let months = (now.getFullYear() - birth.getFullYear()) * 12 +
    now.getMonth() - birth.getMonth();

  if (now.getDate() < birth.getDate()) months--;

  if (months < 0) return 'সঠিক জন্ম তারিখ দিন';

  const years = Math.floor(months / 12);
  const remaining = months % 12;

  return years + ' বছর ' + remaining + ' মাস';
}

function makeOption(select, patient) {
  const option = document.createElement('option');
  option.value = patient.id;
  option.textContent = patient.name + ' (' + patient.patient_type + ')';
  select.appendChild(option);
}

function selectedPatient(id) {
  return patientsCache.find(p => p.id === $(id).value);
}

function addText(parent, tag, text) {
  const el = document.createElement(tag);
  el.textContent = text;
  parent.appendChild(el);
  return el;
}

// Registration
$('signup').onclick = async () => {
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
  } else {
    msg('auth-message', 'অ্যাকাউন্ট তৈরি হয়েছে। এখন লগইন করুন।');
  }
};

// Login
$('login').onclick = async () => {
  const phone = phoneValue();
  const password = $('password').value;

  if (!validPhone(phone) || !password) {
    msg('auth-message', 'মোবাইল নম্বর ও পাসওয়ার্ড দিন।', true);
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
};

// Role check
async function loadMyRole() {
  const { data, error } = await supabaseClient
    .from('profiles')
    .select('role,status')
    .eq('id', currentUser.id)
    .maybeSingle();

  if (error || !data) {
    msg('auth-message', 'প্রোফাইল যাচাই করা যায়নি।', true);
    return false;
  }

  if (data.status !== 'active') {
    await supabaseClient.auth.signOut();
    currentUser = null;
    $('app-panel').hidden = true;
    $('auth-panel').hidden = false;
    msg('auth-message', 'আপনার অ্যাকাউন্ট সক্রিয় নেই।', true);
    return false;
  }

  currentRole = data.role === 'admin' ? 'admin' : 'user';
  return true;
}

// Show app
async function showApp() {
  if (!currentUser || !await loadMyRole()) return;

  $('auth-panel').hidden = true;
  $('app-panel').hidden = false;
  $('welcome').textContent = 'স্বাগতম';
  $('user-phone').textContent = currentUser.user_metadata?.phone || '';

  await loadPatients();

  $('admin-panel').hidden = currentRole !== 'admin';
  if (currentRole === 'admin') await loadAdminDashboard();
}

// Load patients
async function loadPatients() {
  const { data, error } = await supabaseClient
    .from('patients')
    .select('id,name,relation,patient_type,dob,phone')
    .order('created_at', { ascending: false });

  if (error) {
    msg('patient-message', error.message, true);
    return;
  }

  patientsCache = data || [];

  const ids = [
    'record-patient',
    'history-patient',
    'profile-patient',
    'anc-patient',
    'pnc-patient',
    'child-patient'
  ];

  ids.forEach(id => {
    $(id).innerHTML = '<option value="">রোগী নির্বাচন করুন</option>';
    patientsCache.forEach(p => makeOption($(id), p));
  });

  $('patients-list').innerHTML = '';

  patientsCache.forEach(p => {
    const article = document.createElement('article');
    addText(article, 'b', p.name);
    addText(article, 'p',
      [p.relation, p.patient_type, p.dob].filter(Boolean).join(' • '));
    $('patients-list').appendChild(article);
  });

  if (!patientsCache.length) {
    $('patients-list').textContent = 'এখনো কোনো রোগী নেই।';
  }
}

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
    relation: $('relation').value,
    patient_type: $('patient-type').value,
    dob: $('dob').value || null,
    phone: $('patient-phone').value.trim() || null
  };

  const { error } = await supabaseClient.from('patients').insert(payload);

  if (error) {
    msg('patient-message', error.message, true);
    return;
  }

  msg('patient-message', 'রোগী সংরক্ষণ হয়েছে।');

  ['patient-name', 'dob', 'patient-phone'].forEach(id => $(id).value = '');

  await loadPatients();
  if (currentRole === 'admin') await loadAdminPatients();
};

// Patient profile
$('profile-patient').onchange = () => {
  const p = selectedPatient('profile-patient');
  const box = $('patient-profile');
  box.innerHTML = '';

  if (!p) return;

  addText(box, 'h3', p.name);
  addText(box, 'p', 'সম্পর্ক: ' + (p.relation || 'উল্লেখ নেই'));
  addText(box, 'p', 'ধরন: ' + p.patient_type);
  addText(box, 'p', 'জন্ম তারিখ: ' + (p.dob || 'উল্লেখ নেই'));
  addText(box, 'p', 'বয়স: ' + ageText(p.dob));
  addText(box, 'p', 'মোবাইল: ' + (p.phone || 'উল্লেখ নেই'));
};

// Add health record
async function saveRecord(patientId, type, value, diagnosis, medicine, notes, date) {
  if (!patientId) {
    return { error: { message: 'রোগী নির্বাচন করুন।' } };
  }

  return await supabaseClient.from('health_records').insert({
    owner_id: currentUser.id,
    patient_id: patientId,
    record_date: date || today(),
    record_type: type,
    value: value || '',
    diagnosis: diagnosis || '',
    medicine: medicine || '',
    notes: notes || ''
  });
}

$('add-record').onclick = async () => {
  const patientId = $('record-patient').value;

  const notes = [
    'Symptoms: ' + $('symptoms').value.trim(),
    'Tests: ' + $('tests').value.trim(),
    'Follow-up: ' + $('followup-date').value,
    'Notes: ' + $('notes').value.trim()
  ].join('\n');

  const { error } = await saveRecord(
    patientId,
    $('record-type').value,
    $('record-value').value.trim(),
    $('diagnosis').value.trim(),
    $('medicine').value.trim(),
    notes,
    $('record-date').value
  );

  if (error) {
    msg('record-message', error.message, true);
    return;
  }

  msg('record-message', 'স্বাস্থ্য রেকর্ড সংরক্ষণ হয়েছে।');

  [
    'record-value', 'symptoms', 'diagnosis',
    'tests', 'medicine', 'followup-date', 'notes'
  ].forEach(id => $(id).value = '');

  $('history-patient').value = patientId;
  await loadHistory();
};

// History
async function loadHistory() {
  const patientId = $('history-patient').value;
  const list = $('health-history-list');
  list.innerHTML = '';

  if (!patientId) {
    msg('history-message', 'রোগী নির্বাচন করুন।', true);
    return;
  }

  msg('history-message', 'রেকর্ড লোড হচ্ছে...');

  const { data, error } = await supabaseClient
    .from('health_records')
    .select('record_date,record_type,value,diagnosis,medicine,notes')
    .eq('patient_id', patientId)
    .eq('owner_id', currentUser.id)
    .order('record_date', { ascending: false });

  if (error) {
    msg('history-message', error.message, true);
    return;
  }

  if (!data?.length) {
    msg('history-message', 'কোনো রেকর্ড পাওয়া যায়নি।');
    return;
  }

  data.forEach(r => {
    const article = document.createElement('article');
    addText(article, 'h3', r.record_type + ' — ' + r.record_date);
    addText(article, 'p', 'Value: ' + (r.value || 'নেই'));
    addText(article, 'p', 'Diagnosis: ' + (r.diagnosis || 'নেই'));
    addText(article, 'p', 'Medicine: ' + (r.medicine || 'নেই'));
    addText(article, 'p', 'Notes: ' + (r.notes || 'নেই'));
    list.appendChild(article);
  });

  msg('history-message', 'মোট রেকর্ড: ' + data.length);
}

$('load-history').onclick = loadHistory;
$('history-patient').onchange = loadHistory;

// ANC Calculator
$('calculate-anc').onclick = () => {
  const raw = $('lmp').value;
  const patient = selectedPatient('anc-patient');

  if (!raw) {
    msg('anc-result', 'LMP তারিখ দিন।', true);
    return;
  }

  const lmp = new Date(raw + 'T00:00:00');
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const days = Math.floor((now - lmp) / 86400000);

  if (days < 0 || days > 300) {
    msg('anc-result', 'তারিখ যাচাই করুন। গর্ভকাল ৩০০ দিনের বেশি হলে চিকিৎসকের মূল্যায়ন প্রয়োজন।', true);
    return;
  }

  const weeks = Math.floor(days / 7);
  const remaining = days % 7;
  const edd = addDays(raw, 280);

  let trimester = weeks < 14
    ? 'প্রথম Trimester'
    : weeks < 28
      ? 'দ্বিতীয় Trimester'
      : 'তৃতীয় Trimester';

  $('anc-result').innerHTML = '';
  addText($('anc-result'), 'h3', 'ANC Result');
  addText($('anc-result'), 'p', 'রোগী: ' + (patient?.name || 'নির্বাচিত নয়'));
  addText($('anc-result'), 'p', 'গর্ভকাল: ' + weeks + ' সপ্তাহ ' + remaining + ' দিন');
  addText($('anc-result'), 'p', 'Trimester: ' + trimester);
  addText($('anc-result'), 'p', 'EDD: ' + edd.toLocaleDateString('en-GB'));

  showANCGuidance(weeks);
};

function showANCGuidance(weeks) {
  const box = $('anc-guidance');
  const warning = $('anc-warning');
  box.innerHTML = '';
  warning.innerHTML = '';

  let title, tips;

  if (weeks < 14) {
    title = 'প্রথম Trimester';
    tips = [
      'নিয়মিত ANC চেকআপ করুন।',
      'ফলিক অ্যাসিড বিষয়ে স্বাস্থ্যকর্মীর পরামর্শ নিন।',
      'ডিম, মাছ, ডাল, শাকসবজি ও ফল খান।',
      'নিজে থেকে ওষুধ খাবেন না।'
    ];
  } else if (weeks < 28) {
    title = 'দ্বিতীয় Trimester';
    tips = [
      'নিয়মিত ANC ও প্রয়োজনীয় পরীক্ষা করান।',
      'আয়রন ও ক্যালসিয়াম বিষয়ে পরামর্শ নিন।',
      'পুষ্টিকর খাবার ও পর্যাপ্ত পানি গ্রহণ করুন।',
      'শিশুর নড়াচড়া সম্পর্কে সচেতন থাকুন।'
    ];
  } else {
    title = 'তৃতীয় Trimester';
    tips = [
      'নিয়মিত ANC চেকআপ চালিয়ে যান।',
      'প্রসবের স্থান ও যাতায়াত পরিকল্পনা করুন।',
      'শিশুর নড়াচড়া খেয়াল রাখুন।',
      'জরুরি যোগাযোগ নম্বর প্রস্তুত রাখুন।'
    ];
  }

  addText(box, 'h3', title + ' – করণীয়');
  tips.forEach(t => addText(box, 'p', '• ' + t));

  addText(warning, 'h3', 'গর্ভাবস্থার বিপদচিহ্ন');
  [
    'যোনিপথে রক্তপাত',
    'তীব্র মাথাব্যথা বা চোখে ঝাপসা দেখা',
    'খিঁচুনি বা অজ্ঞান হওয়া',
    'তীব্র পেটব্যথা',
    'শ্বাসকষ্ট বা জ্বর',
    'শিশুর নড়াচড়া কমে যাওয়া বা বন্ধ হওয়া'
  ].forEach(t => addText(warning, 'p', '⚠️ ' + t));

  addText(warning, 'p', 'এসব লক্ষণ হলে দ্রুত হাসপাতালে যান।');
}

// PNC Module
$('calculate-pnc').onclick = () => {
  const patient = selectedPatient('pnc-patient');
  const delivery = $('delivery-date').value;

  if (!patient || !delivery) {
    msg('pnc-result', 'মা নির্বাচন করুন এবং প্রসবের তারিখ দিন।', true);
    return;
  }

  const date = new Date(delivery + 'T00:00:00');
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const days = Math.floor((now - date) / 86400000);

  if (days < 0) {
    msg('pnc-result', 'প্রসবের তারিখ সঠিক নয়।', true);
    return;
  }

  const box = $('pnc-result');
  box.innerHTML = '';
  addText(box, 'h3', 'PNC Information');
  addText(box, 'p', 'মা: ' + patient.name);
  addText(box, 'p', 'প্রসবের ধরন: ' + $('delivery-type').value);
  addText(box, 'p', 'প্রসবের পর সময়: ' + days + ' দিন');

  const advice = $('pnc-guidance');
  advice.innerHTML = '';
  addText(advice, 'h3', 'মায়ের যত্ন');
  [
    'পর্যাপ্ত বিশ্রাম ও পুষ্টিকর খাবার গ্রহণ করুন।',
    'পরিচ্ছন্নতা বজায় রাখুন।',
    'চিকিৎসকের পরামর্শ অনুযায়ী আয়রন ও অন্যান্য ওষুধ নিন।',
    'প্রসব-পরবর্তী মানসিক স্বাস্থ্যের যত্ন নিন।',
    'পরিবার পরিকল্পনা বিষয়ে স্বাস্থ্যকর্মীর সঙ্গে কথা বলুন।',
    'শিশুকে জন্মের পর থেকে ৬ মাস শুধু বুকের দুধ দিন, যদি চিকিৎসাগত বাধা না থাকে।'
  ].forEach(t => addText(advice, 'p', '• ' + t));

  const warning = $('pnc-warning');
  warning.innerHTML = '';
  addText(warning, 'h3', 'মা ও শিশুর বিপদচিহ্ন');

  [
    'মায়ের অতিরিক্ত রক্তপাত',
    'জ্বর, তীব্র পেটব্যথা বা দুর্গন্ধযুক্ত স্রাব',
    'তীব্র মাথাব্যথা, চোখে ঝাপসা বা খিঁচুনি',
    'শিশুর শ্বাসকষ্ট বা বুক দেবে যাওয়া',
    'শিশু দুধ না খাওয়া বা খুব নিস্তেজ থাকা',
    'শিশুর জ্বর বা শরীর অস্বাভাবিক ঠান্ডা হওয়া',
    'শিশুর খিঁচুনি বা জন্ডিস বেড়ে যাওয়া'
  ].forEach(t => addText(warning, 'p', '⚠️ ' + t));

  addText(warning, 'p', 'মা বা শিশুর বিপদচিহ্ন দেখা দিলে দ্রুত হাসপাতালে যান।');
};

// Child Module
$('calculate-child').onclick = () => {
  const p = selectedPatient('child-patient');

  if (!p) {
    msg('child-result', 'শিশু নির্বাচন করুন।', true);
    return;
  }

  const box = $('child-result');
  box.innerHTML = '';

  addText(box, 'h3', p.name);
  addText(box, 'p', 'বয়স: ' + ageText(p.dob));

  const guidance = $('child-guidance');
  guidance.innerHTML = '';

  addText(guidance, 'h3', 'শিশুর যত্ন');
  [
    'জন্মের পর থেকে ৬ মাস শুধু বুকের দুধ দিন।',
    '৬ মাস পূর্ণ হলে বুকের দুধের পাশাপাশি বয়সোপযোগী পরিপূরক খাবার শুরু করুন।',
    'শিশুর বয়স অনুযায়ী খাবারের ঘনত্ব ও পরিমাণ বাড়ান।',
    'নিয়মিত ওজন ও বৃদ্ধি পর্যবেক্ষণ করুন।',
    'টিকার কার্ড অনুযায়ী সব টিকা সময়মতো দিন।',
    'শিশুকে পরিষ্কার ও নিরাপদ পরিবেশে রাখুন।'
  ].forEach(t => addText(guidance, 'p', '• ' + t));

  addText(guidance, 'h3', 'শিশুর বিপদচিহ্ন');
  [
    'শ্বাস নিতে কষ্ট হওয়া',
    'দুধ বা খাবার না খাওয়া',
    'খিঁচুনি',
    'অস্বাভাবিক নিস্তেজ হয়ে যাওয়া',
    'জ্বর বা শরীর অস্বাভাবিক ঠান্ডা হওয়া',
    'বারবার বমি বা পানিশূন্যতার লক্ষণ'
  ].forEach(t => addText(guidance, 'p', '⚠️ ' + t));

  addText(guidance, 'p', 'বিপদচিহ্ন দেখা দিলে দ্রুত স্বাস্থ্যকেন্দ্রে যান।');
};

// Save child growth
$('save-growth').onclick = async () => {
  const p = selectedPatient('child-patient');
  const weight = $('child-weight').value;
  const height = $('child-height').value;

  if (!p || (!weight && !height)) {
    msg('child-message', 'শিশু নির্বাচন করে ওজন অথবা উচ্চতা দিন।', true);
    return;
  }

  const { error } = await saveRecord(
    p.id,
    'Weight',
    weight ? weight + ' kg' : '',
    'Child Growth',
    '',
    'Height: ' + (height || 'দেওয়া হয়নি') + ' cm',
    today()
  );

  if (error) {
    msg('child-message', error.message, true);
    return;
  }

  msg('child-message', 'Growth Record সংরক্ষণ হয়েছে।');
  $('child-weight').value = '';
  $('child-height').value = '';
};

// Save vaccination
$('save-vaccine').onclick = async () => {
  const p = selectedPatient('child-patient');
  const name = $('vaccine-name').value.trim();
  const date = $('vaccine-date').value;

  if (!p || !name || !date) {
    msg('child-message', 'শিশু, টিকার নাম ও তারিখ দিন।', true);
    return;
  }

  const { error } = await saveRecord(
    p.id,
    'Other',
    name,
    'Vaccination',
    '',
    'Vaccination Record',
    date
  );

  if (error) {
    msg('child-message', error.message, true);
    return;
  }

  msg('child-message', 'Vaccination Record সংরক্ষণ হয়েছে।');
  $('vaccine-name').value = '';
  $('vaccine-date').value = '';
};

// Admin
async function loadAdminDashboard() {
  if (currentRole !== 'admin') return;
  await loadAdminUsers();
  await loadAdminPatients();
}

async function changeUserStatus(userId, status) {
  if (!confirm('এই ব্যবহারকারীর Status পরিবর্তন করবেন?')) return;

  const { data, error } = await supabaseClient.rpc('admin_set_user_status', {
    target_user_id: userId,
    new_status: status
  });

  if (error || !data) {
    msg('admin-user-message', error?.message || 'পরিবর্তন করা যায়নি।', true);
    return;
  }

  msg('admin-user-message', 'Status পরিবর্তন হয়েছে।');
  await loadAdminUsers();
}

function actionButton(label, userId, status) {
  const button = document.createElement('button');
  button.textContent = label;
  button.onclick = () => changeUserStatus(userId, status);
  return button;
}

async function loadAdminUsers() {
  const list = $('admin-users-list');
  list.innerHTML = 'লোড হচ্ছে...';

  const { data, error } = await supabaseClient
    .from('profiles')
    .select('id,phone,role,status')
    .order('id', { ascending: false });

  if (error) {
    list.textContent = error.message;
    return;
  }

  list.innerHTML = '';

  (data || []).forEach(u => {
    const article = document.createElement('article');
    addText(article, 'b', u.phone || 'ফোন নম্বর নেই');
    addText(article, 'p', 'Role: ' + u.role + ' | Status: ' + u.status);

    if (u.id !== currentUser.id) {
      if (u.status === 'active') {
        article.append(
          actionButton('Suspend', u.id, 'suspended'),
          actionButton('Permanent Ban', u.id, 'banned')
        );
      } else {
        article.appendChild(actionButton('Reactivate', u.id, 'active'));
      }
    } else {
      addText(article, 'small', 'এটি আপনার Admin Account');
    }

    list.appendChild(article);
  });

  msg('admin-user-message', 'মোট ব্যবহারকারী: ' + (data || []).length);
}

async function loadAdminPatients() {
  const list = $('admin-patients-list');
  list.innerHTML = 'লোড হচ্ছে...';

  const { data, error } = await supabaseClient
    .from('patients')
    .select('name,patient_type,owner_id')
    .order('created_at', { ascending: false });

  if (error) {
    list.textContent = error.message;
    return;
  }

  list.innerHTML = '';

  (data || []).forEach(p => {
    const article = document.createElement('article');
    addText(article, 'b', p.name);
    addText(article, 'p', 'ধরন: ' + p.patient_type);
    addText(article, 'small', 'User ID: ' + p.owner_id);
    list.appendChild(article);
  });

  msg('admin-patient-message', 'মোট রোগী: ' + (data || []).length);
}

$('admin-refresh').onclick = loadAdminDashboard;

// Restore session
(async () => {
  if (!supabaseClient) {
    msg('config-warning', 'Supabase সংযোগ পাওয়া যায়নি।');
    return;
  }

  const { data } = await supabaseClient.auth.getSession();

  if (data.session) {
    currentUser = data.session.user;
    await showApp();
  }
})();
