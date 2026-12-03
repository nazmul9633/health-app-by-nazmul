
const SUPABASE_URL = 'https://rvhartcxbooyjofrvfhv.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_LpfrayJbMoqUMGL6z-bbVA_H8i2EdGy';
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentUser = null, currentRole = 'user', patientsCache = [];
const $ = id => document.getElementById(id);
const today = () => new Date().toLocaleDateString('en-CA');
const msg = (id, text, error=false) => {
  if ($(id)) { $(id).textContent=text; $(id).style.color=error?'#b42318':'#087f6e'; }
};
const addText = (parent, tag, text) => {
  const el=document.createElement(tag); el.textContent=text; parent.appendChild(el); return el;
};
const phoneValue = () => {
  let p=$('phone').value.trim().replace(/[\s()-]/g,'');
  if (/^01\d{9}$/.test(p)) p='+88'+p;
  if (/^8801\d{9}$/.test(p)) p='+'+p;
  return p;
};
const phoneEmail = p => p.replace(/\D/g,'')+'@healthappnazmul.com';
const validPhone = p => /^\+8801\d{9}$/.test(p);
const ageText = dob => {
  if (!dob) return 'জন্ম তারিখ নেই';
  const b=new Date(dob+'T00:00:00'), n=new Date();
  let m=(n.getFullYear()-b.getFullYear())*12+n.getMonth()-b.getMonth();
  if(n.getDate()<b.getDate()) m--;
  if(m<0) return 'সঠিক জন্ম তারিখ দিন';
  return Math.floor(m/12)+' বছর '+m%12+' মাস';
};
const selectedPatient = id => patientsCache.find(p=>p.id===$(id).value);
const option = (select,p) => {
  const o=document.createElement('option');
  o.value=p.id; o.textContent=p.name+' ('+p.patient_type+')'; select.appendChild(o);
};

// Authentication
$('signup').onclick=async()=>{
  const phone=phoneValue(), password=$('password').value;
  if(!validPhone(phone)) return msg('auth-message','সঠিক বাংলাদেশি মোবাইল নম্বর দিন।',true);
  if(password.length<6) return msg('auth-message','পাসওয়ার্ড অন্তত ৬ অক্ষরের দিন।',true);
  msg('auth-message','অ্যাকাউন্ট তৈরি হচ্ছে...');
  const {data,error}=await supabaseClient.auth.signUp({
    email:phoneEmail(phone),password,options:{data:{phone}}
  });
  if(error) return msg('auth-message',error.message,true);
  if(data.session){currentUser=data.user;await showApp();}
  else msg('auth-message','অ্যাকাউন্ট তৈরি হয়েছে। এখন লগইন করুন।');
};
$('login').onclick=async()=>{
  const phone=phoneValue(),password=$('password').value;
  if(!validPhone(phone)||!password) return msg('auth-message','মোবাইল নম্বর ও পাসওয়ার্ড দিন।',true);
  msg('auth-message','লগইন হচ্ছে...');
  const {data,error}=await supabaseClient.auth.signInWithPassword({email:phoneEmail(phone),password});
  if(error) return msg('auth-message',error.message,true);
  currentUser=data.user; await showApp();
};
$('logout').onclick=async()=>{
  await supabaseClient.auth.signOut();
  currentUser=null; currentRole='user'; patientsCache=[];
  $('app-panel').hidden=true; $('auth-panel').hidden=false;
};

async function loadMyRole(){
  const {data,error}=await supabaseClient.from('profiles').select('role,status').eq('id',currentUser.id).maybeSingle();
  if(error||!data){msg('auth-message','প্রোফাইল যাচাই করা যায়নি।',true);return false;}
  if(data.status!=='active'){
    await supabaseClient.auth.signOut();currentUser=null;
    $('app-panel').hidden=true;$('auth-panel').hidden=false;
    msg('auth-message','আপনার অ্যাকাউন্ট সক্রিয় নেই।',true);return false;
  }
  currentRole=data.role==='admin'?'admin':'user';return true;
}
async function showApp(){
  if(!currentUser||!await loadMyRole()) return;
  $('auth-panel').hidden=true;$('app-panel').hidden=false;
  $('welcome').textContent='স্বাগতম';
  $('user-phone').textContent=currentUser.user_metadata?.phone||'';
  await loadPatients();
  $('admin-panel').hidden=currentRole!=='admin';
  await loadHelplines();
  if(currentRole==='admin') await loadAdminDashboard();
}

// Patients
async function loadPatients(){
  const {data,error}=await supabaseClient.from('patients')
    .select('id,name,relation,patient_type,dob,phone,owner_id')
    .order('created_at',{ascending:false});
  if(error){msg('patient-message',error.message,true);return;}
  patientsCache=data||[];
  ['record-patient','history-patient','profile-patient','anc-patient','pnc-patient','child-patient','pdf-patient','helpline-patient'].forEach(id=>{
    if(!$(id))return;
    $(id).innerHTML='<option value="">রোগী নির্বাচন করুন</option>';
    patientsCache.forEach(p=>option($(id),p));
  });
  $('patients-list').innerHTML='';
  patientsCache.forEach(p=>{
    const a=document.createElement('article');
    addText(a,'b',p.name);
    addText(a,'p',[p.relation,p.patient_type,p.dob].filter(Boolean).join(' • '));
    $('patients-list').appendChild(a);
  });
  if(!patientsCache.length)$('patients-list').textContent='এখনো কোনো রোগী নেই।';
}
$('add-patient').onclick=async()=>{
  const name=$('patient-name').value.trim();
  if(!name)return msg('patient-message','রোগীর নাম লিখুন।',true);
  const {error}=await supabaseClient.from('patients').insert({
    owner_id:currentUser.id,name,relation:$('relation').value,
    patient_type:$('patient-type').value,dob:$('dob').value||null,
    phone:$('patient-phone').value.trim()||null
  });
  if(error)return msg('patient-message',error.message,true);
  msg('patient-message','রোগী সংরক্ষণ হয়েছে।');
  ['patient-name','dob','patient-phone'].forEach(id=>$(id).value='');
  await loadPatients();
  if(currentRole==='admin')await loadAdminPatients();
};
$('profile-patient').onchange=()=>{
  const p=selectedPatient('profile-patient'),box=$('patient-profile');box.innerHTML='';
  if(!p)return;
  addText(box,'h3',p.name);
  addText(box,'p','সম্পর্ক: '+(p.relation||'উল্লেখ নেই'));
  addText(box,'p','ধরন: '+p.patient_type);
  addText(box,'p','জন্ম তারিখ: '+(p.dob||'নেই'));
  addText(box,'p','বয়স: '+ageText(p.dob));
  addText(box,'p','মোবাইল: '+(p.phone||'নেই'));
};

// Health records
async function saveRecord(patientId,type,value,diagnosis,medicine,notes,date,extra={}){
  if(!patientId)return {error:{message:'রোগী নির্বাচন করুন।'}};
  return await supabaseClient.from('health_records').insert({
    owner_id:currentUser.id,patient_id:patientId,record_date:date||today(),
    record_type:type,value:value||'',diagnosis:diagnosis||'',
    medicine:medicine||'',notes:notes||'',
    symptoms:extra.symptoms||'',tests:extra.tests||'',
    followup_date:extra.followup_date||null
  });
}
$('add-record').onclick=async()=>{
  const patientId=$('record-patient').value;
  const extra={
    symptoms:$('symptoms').value.trim(),
    tests:$('tests').value.trim(),
    followup_date:$('followup-date').value||null
  };
  const {error}=await saveRecord(
    patientId,$('record-type').value,$('record-value').value.trim(),
    $('diagnosis').value.trim(),$('medicine').value.trim(),
    $('notes').value.trim(),$('record-date').value,extra
  );
  if(error)return msg('record-message',error.message,true);
  msg('record-message','স্বাস্থ্য রেকর্ড সংরক্ষণ হয়েছে।');
  ['record-value','symptoms','diagnosis','tests','medicine','followup-date','notes'].forEach(id=>$(id).value='');
  $('history-patient').value=patientId;await loadHistory();
};
async function loadHistory(){
  const id=$('history-patient').value,list=$('health-history-list');list.innerHTML='';
  if(!id)return msg('history-message','রোগী নির্বাচন করুন।',true);
  msg('history-message','রেকর্ড লোড হচ্ছে...');
  const {data,error}=await supabaseClient.from('health_records')
    .select('record_date,record_type,value,diagnosis,medicine,notes,symptoms,tests,followup_date')
    .eq('patient_id',id).eq('owner_id',currentUser.id).order('record_date',{ascending:false});
  if(error)return msg('history-message',error.message,true);
  if(!data?.length)return msg('history-message','কোনো রেকর্ড পাওয়া যায়নি।');
  data.forEach(r=>{
    const a=document.createElement('article');
    addText(a,'h3',r.record_type+' — '+r.record_date);
    addText(a,'p','Value: '+(r.value||'নেই'));
    addText(a,'p','Symptoms: '+(r.symptoms||'নেই'));
    addText(a,'p','Diagnosis: '+(r.diagnosis||'নেই'));
    addText(a,'p','Tests/Results: '+(r.tests||'নেই'));
    addText(a,'p','Medicine: '+(r.medicine||'নেই'));
    addText(a,'p','Follow-up: '+(r.followup_date||'নেই'));
    addText(a,'p','Notes: '+(r.notes||'নেই'));
    list.appendChild(a);
  });
  msg('history-message','মোট রেকর্ড: '+data.length);
}
$('load-history').onclick=loadHistory;
$('history-patient').onchange=loadHistory;

// ANC calculator
$('calculate-anc').onclick=()=>{
  const raw=$('lmp').value,p=selectedPatient('anc-patient');
  if(!raw)return msg('anc-result','LMP তারিখ দিন।',true);
  const l=new Date(raw+'T00:00:00'),n=new Date();n.setHours(0,0,0,0);
  const days=Math.floor((n-l)/86400000);
  if(days<0||days>300)return msg('anc-result','তারিখ যাচাই করুন।',true);
  const weeks=Math.floor(days/7),rem=days%7,edd=new Date(l);edd.setDate(edd.getDate()+280);
  const box=$('anc-result');box.innerHTML='';
  addText(box,'h3','ANC Result');
  addText(box,'p','রোগী: '+(p?.name||'নির্বাচিত নয়'));
  addText(box,'p','গর্ভকাল: '+weeks+' সপ্তাহ '+rem+' দিন');
  addText(box,'p','Trimester: '+(weeks<14?'প্রথম':weeks<28?'দ্বিতীয়':'তৃতীয়'));
  addText(box,'p','EDD: '+edd.toLocaleDateString('en-GB'));
  showANCGuidance(weeks);
};
function showANCGuidance(w){
  const box=$('anc-guidance'),warn=$('anc-warning');box.innerHTML='';warn.innerHTML='';
  addText(box,'h3',w<14?'প্রথম Trimester':w<28?'দ্বিতীয় Trimester':'তৃতীয় Trimester');
  (w<14?['নিয়মিত ANC চেকআপ করুন।','ফলিক অ্যাসিড বিষয়ে পরামর্শ নিন।','পুষ্টিকর খাবার খান।','নিজে থেকে ওষুধ খাবেন না।']:w<28?['নিয়মিত ANC ও পরীক্ষা করান।','আয়রন ও ক্যালসিয়াম বিষয়ে পরামর্শ নিন।','পুষ্টিকর খাবার ও পানি গ্রহণ করুন।','শিশুর নড়াচড়া খেয়াল রাখুন।']:['নিয়মিত ANC করুন।','প্রসবের স্থান ও যাতায়াত পরিকল্পনা করুন।','শিশুর নড়াচড়া খেয়াল রাখুন।','জরুরি নম্বর প্রস্তুত রাখুন।']).forEach(t=>addText(box,'p','• '+t));
  addText(warn,'h3','গর্ভাবস্থার বিপদচিহ্ন');
  ['রক্তপাত','তীব্র মাথাব্যথা বা চোখে ঝাপসা','খিঁচুনি বা অজ্ঞান','তীব্র পেটব্যথা','শ্বাসকষ্ট বা জ্বর','শিশুর নড়াচড়া কমে যাওয়া'].forEach(t=>addText(warn,'p','⚠️ '+t));
  addText(warn,'p','এসব লক্ষণ হলে দ্রুত হাসপাতালে যান।');
}

// PNC
$('calculate-pnc').onclick=()=>{
  const p=selectedPatient('pnc-patient'),raw=$('delivery-date').value;
  if(!p||!raw)return msg('pnc-result','মা নির্বাচন করুন এবং প্রসবের তারিখ দিন।',true);
  const d=new Date(raw+'T00:00:00'),n=new Date();n.setHours(0,0,0,0);
  const days=Math.floor((n-d)/86400000);
  if(days<0)return msg('pnc-result','প্রসবের তারিখ সঠিক নয়।',true);
  const b=$('pnc-result');b.innerHTML='';
  addText(b,'h3','PNC Information');addText(b,'p','মা: '+p.name);
  addText(b,'p','প্রসবের ধরন: '+$('delivery-type').value);
  addText(b,'p','প্রসবের পর সময়: '+days+' দিন');
  const g=$('pnc-guidance');g.innerHTML='';addText(g,'h3','মায়ের যত্ন');
  ['বিশ্রাম ও পুষ্টিকর খাবার গ্রহণ করুন।','পরিচ্ছন্নতা বজায় রাখুন।','চিকিৎসকের পরামর্শ অনুযায়ী ওষুধ নিন।','মানসিক স্বাস্থ্যের যত্ন নিন।','পরিবার পরিকল্পনা বিষয়ে পরামর্শ নিন।','শিশুকে প্রথম ৬ মাস শুধু বুকের দুধ দিন, যদি সম্ভব হয়।'].forEach(t=>addText(g,'p','• '+t));
  const w=$('pnc-warning');w.innerHTML='';addText(w,'h3','মা ও শিশুর বিপদচিহ্ন');
  ['অতিরিক্ত রক্তপাত','জ্বর বা তীব্র পেটব্যথা','তীব্র মাথাব্যথা বা খিঁচুনি','শিশুর শ্বাসকষ্ট','শিশু দুধ না খাওয়া','শিশুর খিঁচুনি বা জন্ডিস বেড়ে যাওয়া'].forEach(t=>addText(w,'p','⚠️ '+t));
  addText(w,'p','বিপদচিহ্ন দেখা দিলে দ্রুত হাসপাতালে যান।');
};

// Child
$('calculate-child').onclick=()=>{
  const p=selectedPatient('child-patient');if(!p)return msg('child-result','শিশু নির্বাচন করুন।',true);
  const b=$('child-result');b.innerHTML='';addText(b,'h3',p.name);addText(b,'p','বয়স: '+ageText(p.dob));
  const g=$('child-guidance');g.innerHTML='';addText(g,'h3','শিশুর যত্ন');
  ['৬ মাস পর্যন্ত শুধু বুকের দুধ দিন।','৬ মাস পূর্ণ হলে পরিপূরক খাবার শুরু করুন।','বয়স অনুযায়ী খাবার দিন।','নিয়মিত ওজন ও বৃদ্ধি পর্যবেক্ষণ করুন।','টিকার কার্ড অনুযায়ী টিকা দিন।','পরিষ্কার পরিবেশে রাখুন।'].forEach(t=>addText(g,'p','• '+t));
  ['শ্বাসকষ্ট','দুধ বা খাবার না খাওয়া','খিঁচুনি','অস্বাভাবিক নিস্তেজ','জ্বর বা শরীর ঠান্ডা','বারবার বমি বা পানিশূন্যতা'].forEach(t=>addText(g,'p','⚠️ '+t));
  addText(g,'p','বিপদচিহ্ন দেখা দিলে দ্রুত স্বাস্থ্যকেন্দ্রে যান।');
};
$('save-growth').onclick=async()=>{
  const p=selectedPatient('child-patient'),weight=$('child-weight').value,height=$('child-height').value;
  if(!p||(!weight&&!height))return msg('child-message','শিশু নির্বাচন করে ওজন অথবা উচ্চতা দিন।',true);
  const {error}=await saveRecord(p.id,'Weight',weight?weight+' kg':'','Child Growth','',
    'Height: '+(height||'দেওয়া হয়নি')+' cm',today());
  if(error)return msg('child-message',error.message,true);
  msg('child-message','Growth Record সংরক্ষণ হয়েছে।');$('child-weight').value='';$('child-height').value='';
};
$('save-vaccine').onclick=async()=>{
  const p=selectedPatient('child-patient'),name=$('vaccine-name').value.trim(),date=$('vaccine-date').value;
  if(!p||!name||!date)return msg('child-message','শিশু, টিকার নাম ও তারিখ দিন।',true);
  const {error}=await saveRecord(p.id,'Other',name,'Vaccination','','Vaccination Record',date);
  if(error)return msg('child-message',error.message,true);
  msg('child-message','Vaccination Record সংরক্ষণ হয়েছে।');$('vaccine-name').value='';$('vaccine-date').value='';
};

// Admin
async function loadAdminDashboard(){await loadAdminUsers();await loadAdminPatients();}
async function changeUserStatus(id,status){
  if(!confirm('এই ব্যবহারকারীর Status পরিবর্তন করবেন?'))return;
  const {data,error}=await supabaseClient.rpc('admin_set_user_status',{target_user_id:id,new_status:status});
  if(error||!data)return msg('admin-user-message',error?.message||'পরিবর্তন করা যায়নি।',true);
  msg('admin-user-message','Status পরিবর্তন হয়েছে।');await loadAdminUsers();
}
function actionButton(label,id,status){
  const b=document.createElement('button');b.textContent=label;b.onclick=()=>changeUserStatus(id,status);return b;
}
async function loadAdminUsers(){
  const list=$('admin-users-list');list.innerHTML='লোড হচ্ছে...';
  const {data,error}=await supabaseClient.from('profiles').select('id,phone,role,status').order('id',{ascending:false});
  if(error){list.textContent=error.message;return;}
  list.innerHTML='';
  (data||[]).forEach(u=>{
    const a=document.createElement('article');addText(a,'b',u.phone||'ফোন নম্বর নেই');
    addText(a,'p','Role: '+u.role+' | Status: '+u.status);
    if(u.id!==currentUser.id){
      if(u.status==='active')a.append(actionButton('Suspend',u.id,'suspended'),actionButton('Permanent Ban',u.id,'banned'));
      else a.appendChild(actionButton('Reactivate',u.id,'active'));
    }else addText(a,'small','এটি আপনার Admin Account');
    list.appendChild(a);
  });
  msg('admin-user-message','মোট ব্যবহারকারী: '+(data||[]).length);
}
async function loadAdminPatients(){
  const list=$('admin-patients-list');list.innerHTML='লোড হচ্ছে...';
  const {data,error}=await supabaseClient.from('patients').select('id,name,patient_type,owner_id').order('created_at',{ascending:false});
  if(error){list.textContent=error.message;return;}
  list.innerHTML='';
  (data||[]).forEach(p=>{
    const a=document.createElement('article');addText(a,'b',p.name);
    addText(a,'p','ধরন: '+p.patient_type+' | User ID: '+p.owner_id);
    const b=document.createElement('button');b.textContent='এই রোগীর PDF';
    b.onclick=()=>printPatientPDF(p.id);a.appendChild(b);list.appendChild(a);
  });
  msg('admin-patient-message','মোট রোগী: '+(data||[]).length);
}
$('admin-refresh').onclick=loadAdminDashboard;

// Duty helpline
async function loadHelplines(){
  const {data,error}=await supabaseClient.from('duty_helplines').select('*').order('created_at',{ascending:false});
  if(error){msg('helpline-message',error.message,true);return;}
  const list=$('helpline-list');list.innerHTML='';
  (data||[]).forEach(h=>{
    const a=document.createElement('article');
    addText(a,'b',h.worker_name+' — '+(h.worker_title||'স্বাস্থ্যকর্মী'));
    addText(a,'p','Shift: '+h.shift+' | সময়: '+(h.start_time||'')+' - '+(h.end_time||''));
    addText(a,'p','মোবাইল: '+h.mobile+' | '+(h.is_active?'Active':'Inactive'));
    if(h.is_active){
      const c=document.createElement('a');c.href='tel:'+h.mobile;c.textContent='Call';
      const w=document.createElement('a');w.href='https://wa.me/'+h.mobile.replace(/\D/g,'');w.target='_blank';w.textContent='WhatsApp';
      a.append(c,document.createTextNode(' | '),w);
    }
    if(currentRole==='admin'){
      const e=document.createElement('button');e.textContent='Edit';
      e.onclick=()=>{ $('helpline-id').value=h.id;$('worker-name').value=h.worker_name;$('worker-title').value=h.worker_title||'';$('worker-mobile').value=h.mobile;$('worker-shift').value=h.shift;$('worker-start').value=(h.start_time||'').slice(0,5);$('worker-end').value=(h.end_time||'').slice(0,5);$('worker-active').checked=h.is_active; };
      const d=document.createElement('button');d.textContent='Delete';d.className='danger';
      d.onclick=async()=>{if(confirm('এই Helpline মুছে ফেলবেন?')){const {error}=await supabaseClient.from('duty_helplines').delete().eq('id',h.id);if(error)msg('helpline-message',error.message,true);else loadHelplines();}};
      a.append(e,d);
    }
    list.appendChild(a);
  });
  if(!(data||[]).length)list.textContent='কোনো Helpline যোগ করা হয়নি।';
}
$('save-helpline').onclick=async()=>{
  if(currentRole!=='admin')return;
  const id=$('helpline-id').value;
  const payload={
    worker_name:$('worker-name').value.trim(),worker_title:$('worker-title').value.trim(),
    mobile:$('worker-mobile').value.trim(),shift:$('worker-shift').value,
    start_time:$('worker-start').value||null,end_time:$('worker-end').value||null,
    is_active:$('worker-active').checked,created_by:currentUser.id
  };
  if(!payload.worker_name||!payload.mobile)return msg('helpline-message','নাম ও মোবাইল নম্বর দিন।',true);
  const result=id
    ?await supabaseClient.from('duty_helplines').update(payload).eq('id',id)
    :await supabaseClient.from('duty_helplines').insert(payload);
  if(result.error)return msg('helpline-message',result.error.message,true);
  msg('helpline-message','Helpline সংরক্ষণ হয়েছে।');
  $('helpline-form').reset();$('helpline-id').value='';await loadHelplines();
};
$('clear-helpline').onclick=()=>{$('helpline-form').reset();$('helpline-id').value='';};

// PDF / Print
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function openPrintWindow(){
  const w=window.open('','_blank');
  if(!w)alert('Browser popup অনুমতি দিন।');
  return w;
}
function printDocument(w,title,body){
  if(!w)return;
  w.document.open();
  w.document.write(`<!doctype html><html lang="bn"><meta charset="utf-8"><title>${esc(title)}</title>
  <style>body{font-family:Arial,sans-serif;padding:25px;color:#222}h1,h2{text-align:center}table{width:100%;border-collapse:collapse;margin:12px 0}td,th{border:1px solid #aaa;padding:7px;text-align:left}button{padding:10px 18px;margin:15px 0}@media print{button{display:none}}</style>
  <h1>Health App By Nazmul</h1><h2>${esc(title)}</h2>${body}<button onclick="window.print()">Print / Save as PDF</button></html>`);
  w.document.close();
}
async function printPatientPDF(id){
  const w=openPrintWindow();if(!w)return;
  const p=patientsCache.find(x=>x.id===id);
  if(!p){w.close();return;}
  const {data,error}=await supabaseClient.from('health_records').select('*').eq('patient_id',id).eq('owner_id',p.owner_id).order('record_date',{ascending:false});
  if(error){w.close();return alert(error.message);}
  let body=`<h3>Patient Information</h3><p>Name: ${esc(p.name)}</p><p>Relation: ${esc(p.relation)}</p><p>Type: ${esc(p.patient_type)}</p><p>Date of Birth: ${esc(p.dob)}</p><p>Phone: ${esc(p.phone)}</p><h3>Health Records</h3>`;
  (data||[]).forEach(r=>{
    body+=`<table><tr><th colspan="2">${esc(r.record_type)} — ${esc(r.record_date)}</th></tr>
    <tr><td>Value</td><td>${esc(r.value)}</td></tr><tr><td>Symptoms</td><td>${esc(r.symptoms)}</td></tr>
    <tr><td>Diagnosis</td><td>${esc(r.diagnosis)}</td></tr><tr><td>Tests</td><td>${esc(r.tests)}</td></tr>
    <tr><td>Medicine</td><td>${esc(r.medicine)}</td></tr><tr><td>Follow-up</td><td>${esc(r.followup_date)}</td></tr>
    <tr><td>Notes</td><td>${esc(r.notes)}</td></tr></table>`;
  });
  printDocument(w,'Patient Report - '+p.name,body);
}
$('download-patient-pdf').onclick=()=>{
  const id=$('pdf-patient').value;
  if(!id)return msg('pdf-message','রোগী নির্বাচন করুন।',true);
  printPatientPDF(id);
};
$('download-all-pdf').onclick=async()=>{
  if(currentRole!=='admin')return;
  const w=openPrintWindow();if(!w)return;
  const {data,error}=await supabaseClient.from('patients').select('*').order('created_at',{ascending:false});
  if(error){w.close();return alert(error.message);}
  let body='';
  for(const p of data||[]){
    const {data:records,error:e}=await supabaseClient.from('health_records').select('*').eq('patient_id',p.id).eq('owner_id',p.owner_id).order('record_date',{ascending:false});
    if(e){w.close();return alert(e.message);}
    body+=`<h2>${esc(p.name)}</h2><p>সম্পর্ক: ${esc(p.relation)} | ধরন: ${esc(p.patient_type)} | জন্ম: ${esc(p.dob)} | মোবাইল: ${esc(p.phone)}</p>`;
    (records||[]).forEach(r=>body+=`<table><tr><th colspan="2">${esc(r.record_type)} — ${esc(r.record_date)}</th></tr><tr><td>Symptoms</td><td>${esc(r.symptoms)}</td></tr><tr><td>Diagnosis</td><td>${esc(r.diagnosis)}</td></tr><tr><td>Tests</td><td>${esc(r.tests)}</td></tr><tr><td>Medicine</td><td>${esc(r.medicine)}</td></tr><tr><td>Follow-up</td><td>${esc(r.followup_date)}</td></tr><tr><td>Notes</td><td>${esc(r.notes)}</td></tr></table>`);
  }
  printDocument(w,'All Patients Report',body);
};
$('admin-refresh').onclick=loadAdminDashboard;

// Restore session
(async()=>{
  const {data}=await supabaseClient.auth.getSession();
  if(data.session){currentUser=data.session.user;await showApp();}
})();
