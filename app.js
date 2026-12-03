
const SUPABASE_URL = 'https://rvhartcxbooyjofrvfhv.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_LpfrayJbMoqUMGL6z-bbVA_H8i2EdGy';

let supabaseClient = null;
let currentUser = null;
let patientsCache = [];

const $ = id => document.getElementById(id);

if (window.supabase?.createClient) {
  supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
  );
} else {
  $('config-warning').hidden = false;
}

function msg(id, text, error = false) {
  $(id).textContent = text;
  $(id).style.color = error ? '#b42318' : '#087f6e';
}

function phoneValue() {
  let p = $('phone').value.trim().replace(/[\s()-]/g, '');

  if (/^01\d{9}$/.test(p)) p = '+88' + p;
  if (/^8801\d{9}$/.test(p)) p = '+' + p;

  return p;
}

// Internal email generated from mobile number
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

// Create account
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
    password: password,
    options: {
      data: {
        phone: phone
      }
    }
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
    password: password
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
  $('app-panel').hidden = true;
  $('auth-panel').hidden = false;
};

// Show application
async function showApp() {
  if (!currentUser) return;

  $('auth-panel').hidden = true;
  $('app-panel').hidden = false;
  $('welcome').textContent = 'স্বাগতম';
  $('user-phone').textContent =
    currentUser.user_metadata?.phone || '';

  await loadPatients();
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

  patientsCache.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name + ' (' + p.patient_type + ')';
    $('record-patient').appendChild(opt);

    const article = document.createElement('article');
    const strong = document.createElement('b');
    strong.textContent = p.name;

    const detail = document.createElement('div');
    detail.textContent = [
      p.relation,
      p.patient_type,
      p.dob
    ].filter(Boolean).join(' • ');

    article.append(strong, detail);
    $('patients-list').appendChild(article);
  });

  if (!patientsCache.length) {
    $('patients-list').textContent =
      'এখনো কোনো রোগী যোগ করা হয়নি।';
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
    name: name,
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
  } else {
    msg('patient-message', 'রোগী সংরক্ষণ হয়েছে।');

    ['patient-name', 'relation', 'dob', 'patient-phone']
      .forEach(id => $(id).value = '');

    await loadPatients();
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
    record_date: $('record-date').value ||
      new Date().toISOString().slice(0, 10),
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
  } else {
    msg('record-message', 'স্বাস্থ্য রেকর্ড সংরক্ষণ হয়েছে।');

    ['record-value', 'diagnosis', 'medicine', 'notes']
      .forEach(id => $(id).value = '');
  }
};

// ANC calculator
$('calculate-anc').onclick = () => {
  const raw = $('lmp').value;

  if (!raw) {
    msg('anc-result', 'LMP তারিখ নির্বাচন করুন।', true);
    return;
  }

  const lmp = new Date(raw + 'T00:00:00');
  const today = new Date();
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

// Restore login session
(async () => {
  if (!supabaseClient) return;

  const { data } = await supabaseClient.auth.getSession();

  if (data.session) {
    currentUser = data.session.user;
    await showApp();
  }
})();
