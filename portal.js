/* ============================================================
   House of TYAGOG Member Portal
   One file. Each function once. No intervals, no patches.
   ============================================================ */
const supabaseClient = window.supabase.createClient(
  'https://axxoadsuldobribnjupc.supabase.co',
  'sb_publishable_136EWWSFpTgeMz2aBaxgNw_FqW4CKzW'
);
let currentMember = null;
let allMembers = [];

const ALL_POSITIONS = ['MD','GS','FA','PFC','ESM','SAC','UPC','MCD','MCO','DO','MWO','VT'];

/* ---------- Helpers ---------- */
function esc(v){
  return String(v == null ? '-' : v)
    .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;');
}
function selected(current, value){ return current === value ? ' selected' : ''; }
function isLeader(){
  return currentMember && (currentMember.role === 'md' || currentMember.role === 'admin');
}
function hasPosition(p){
  return currentMember && (currentMember.positions || []).includes(p);
}
function isMD(){
  return currentMember && (currentMember.role === 'md' || hasPosition('MD'));
}
function money(n){ return '₦' + Number(n).toLocaleString('en-NG'); }
function birthdayText(m){
  const months = ['January','February','March','April','May','June',
    'July','August','September','October','November','December'];
  if (m.birth_day && m.birth_month){
    let text = m.birth_day + ' ' + months[m.birth_month - 1];
    if (m.date_of_birth) text += ' ' + m.date_of_birth.slice(0,4);
    if (m.age_range) text += ' (Age ' + m.age_range + ')';
    return text;
  }
  return m.date_of_birth || '-';
}
function positionChecks(cssClass, chosen){
  return '<div class="checks">' + ALL_POSITIONS.map(function(p){
    const checked = (chosen || []).includes(p) ? ' checked' : '';
    return '<label><input type="checkbox" class="' + cssClass + '" value="' + p + '"' +
      checked + '>' + p + '</label>';
  }).join('') + '</div>';
}
function checkedValues(cssClass){
  return Array.from(document.querySelectorAll('.' + cssClass + ':checked'))
    .map(function(c){ return c.value; });
}
function fmtDate(value){
  return new Date(value).toLocaleDateString('en-GB',
    {day:'numeric', month:'long', year:'numeric'});
}

/* ---------- Blue line icons ---------- */
const ICONS = {
  dashboard:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  financials:'<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01"/>',
  announcements:'<path d="M3 11l14-6v14L3 13v-2z"/><path d="M7 13v6a2 2 0 0 0 4 0v-5"/>',
  attendance:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 12l3 3 5-6"/>',
  events:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  constitution:'<path d="M12 3v18M5 7l7-4 7 4"/><path d="M3 13l2-6 2 6a3.5 3.5 0 0 1-4 0zM17 13l2-6 2 6a3.5 3.5 0 0 1-4 0z"/><path d="M8 21h8"/>',
  minutes:'<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h6M9 17h6"/>',
    classrooms:'<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5"/><path d="M22 9v5"/>',
   chat:'<path d="M21 12a8 8 0 0 1-8 8H4l-1 1V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8z"/><path d="M8 11h8M8 15h5"/>',
  members:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5a3.5 3.5 0 0 1 0 7M17.5 14.5a6.5 6.5 0 0 1 4 5.5"/>',
  applications:'<circle cx="10" cy="8" r="3.5"/><path d="M3.5 20a6.5 6.5 0 0 1 13 0"/><path d="M19 5v6M16 8h6"/>',
  profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>'
};
function icon(name){
  return '<svg viewBox="0 0 24 24">' + (ICONS[name] || ICONS.dashboard) + '</svg>';
}

/* ---------- Navigation ---------- */
const NAV = [
  ['dashboard','Dashboard'],
  ['financials','Financials'],
  ['announcements','Announcements'],
  ['attendance','Attendance'],
  ['events','Events'],
  ['constitution','The Constitution'],
     ['classrooms','Classrooms'],
  ['minutes','Meeting Minutes'],
  ['chat','Chat'],
  ['members','Members Directory'],
  ['applications','Pending Applications'],
  ['profile','My Profile'],
  ['logout','Sign Out']
];
function navVisible(key){
  if (key === 'members' || key === 'applications') return isLeader();
  return true;
}
function buildNav(){
  document.getElementById('side-nav').innerHTML = NAV
    .filter(function(n){ return navVisible(n[0]); })
    .map(function(n){
      return '<button class="nav-item" id="nav-' + n[0] +
        '" onclick="goTo(\'' + n[0] + '\')">' + icon(n[0]) + n[1] + '</button>';
    }).join('');
}
function closeSidebar(){ document.getElementById('sidebar').classList.remove('open'); }
document.getElementById('sidebar-handle').addEventListener('click', function(){
  document.getElementById('sidebar').classList.toggle('open');
});

function showView(name){
  document.querySelectorAll('.view').forEach(function(v){ v.classList.remove('active'); });
  document.getElementById('view-' + name).classList.add('active');
  document.querySelectorAll('.nav-item').forEach(function(b){ b.classList.remove('active'); });
  window.scrollTo(0, 0);
}
const PANEL_TITLES = {
  financials:'Financials', announcements:'Announcements',
  attendance:'Attendance', events:'Events',
  constitution:'The Constitution', minutes:'Meeting Minutes',
  chat:'Chat'
};
function goTo(key){
  closeSidebar();
  if (key === 'logout'){ logout(); return; }
     if (key === 'classrooms'){ window.open('classrooms.html', '_blank'); return; }
  if (key === 'dashboard'){
    showView('dashboard');
    document.getElementById('nav-dashboard').classList.add('active');
    loadStats();
         loadStats();
    loadRings();
    return;
  }
  if (key === 'profile'){
    showView('profile');
    document.getElementById('nav-profile').classList.add('active');
    renderMyDetails();
    return;
  }
  if (key === 'members'){
    showView('members');
    document.getElementById('nav-members').classList.add('active');
    loadMembers();
    return;
  }
  if (key === 'applications'){
    showView('applications');
    document.getElementById('nav-applications').classList.add('active');
    loadApplications();
    return;
  }
  showView('panel');
  const btn = document.getElementById('nav-' + key);
  if (btn) btn.classList.add('active');
  document.getElementById('panel-title').textContent = PANEL_TITLES[key] || key;
  document.getElementById('panel-body').innerHTML = 'Loading...';
  if (['announcements','events','constitution','minutes'].includes(key)) renderContent(key);
  else if (key === 'financials') renderFinancials();
  else if (key === 'attendance') renderAttendance();
  else if (key === 'chat') renderChat();
}

/* ---------- Login / session ---------- */
document.getElementById('login-form').addEventListener('submit', async function(event){
  event.preventDefault();
  const button = document.getElementById('login-button');
  const message = document.getElementById('login-message');
  const code = document.getElementById('member-code').value.trim().toUpperCase();
  const password = document.getElementById('password').value;
  button.disabled = true;
  button.textContent = 'Signing in...';
  message.textContent = '';
    const { data: email } = await supabaseClient
    .rpc('get_email_by_member_code', { code: code });
  if (!email){
    message.textContent = 'Member code not found.';
    message.className = 'message error';
    button.disabled = false;
    button.textContent = 'Sign In';
    return;
  }
  const { data, error } = await supabaseClient.auth
    .signInWithPassword({ email: email, password: password });
  if (error || !data.user){
    message.textContent = 'Incorrect password.';
    message.className = 'message error';
    button.disabled = false;
    button.textContent = 'Sign In';
    return;
  }
  await loadCurrentMember(data.user.id);
  button.disabled = false;
  button.textContent = 'Sign In';
});

async function loadCurrentMember(authUserId){
  const { data: member } = await supabaseClient.from('members')
    .select('*').eq('auth_user_id', authUserId).single();
  if (!member){
    alert('Your account is not approved yet. Please contact the MD.');
    await supabaseClient.auth.signOut();
    return;
  }
  showDashboard(member);
}

async function restoreSession(){
  const { data } = await supabaseClient.auth.getSession();
  if (data.session && data.session.user){
    await loadCurrentMember(data.session.user.id);
  }
}
restoreSession();

async function logout(){
  await supabaseClient.auth.signOut();
  location.reload();
}

/* ---------- Dashboard ---------- */
async function showDashboard(member){
  currentMember = member;
  if (member.status !== 'active'){
    await supabaseClient.auth.signOut();
    alert('Your account is inactive. Please contact the MD.');
    location.reload();
    return;
  }
  document.getElementById('login-view').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  document.getElementById('welcome').textContent = 'Welcome, ' + member.full_name;
  document.getElementById('member-info').textContent =
    member.member_code + ' | ' + member.role.toUpperCase() + ' | ' + member.department_code +
    ((member.positions || []).length ? ' | ' + member.positions.join(', ') : '');
  const pic = member.avatar_url
    ? '<img src="' + member.avatar_url + '" alt="">'
    : '<div class="side-initial">' + esc(member.full_name.charAt(0)) + '</div>';
  document.getElementById('side-user').innerHTML = pic +
    '<div class="name">' + esc(member.full_name) + '</div>' +
    '<div class="meta">' + esc(member.member_code) + '<br>' +
    esc(member.department_code) + ' | ' + esc(member.role.toUpperCase()) + '</div>';
  if (member.avatar_url){
    const img = document.getElementById('avatar');
    img.src = member.avatar_url;
    img.classList.remove('hidden');
  }
  buildNav();
  goTo('dashboard');
  loadMyWarnings();
  if (isLeader()) loadBirthdays();
}

async function loadStats(){
  const box = document.getElementById('stats');
  box.innerHTML = '';
  const today = new Date().toISOString().slice(0,10);
  const results = await Promise.all([
    supabaseClient.from('members').select('id', {count:'exact', head:true})
      .eq('status','active'),
    supabaseClient.from('applications').select('id', {count:'exact', head:true})
      .eq('status','pending'),
    supabaseClient.from('content').select('id', {count:'exact', head:true})
      .eq('category','events').eq('status','approved').gte('event_date', today),
    supabaseClient.from('debts').select('amount')
      .eq('member_id', currentMember.id)
      .eq('status','unpaid').eq('approval_status','approved')
  ]);
  const debtTotal = (results[3].data || [])
    .reduce(function(s,d){ return s + Number(d.amount); }, 0);
  const stats = [
    [results[0].count || 0, 'Active Members'],
    [results[1].count || 0, 'Pending Applications'],
    [results[2].count || 0, 'Upcoming Events'],
    [money(debtTotal), 'My Debts']
  ];
  box.innerHTML = stats.map(function(s){
    return '<div class="stat"><div class="num">' + s[0] +
      '</div><div class="lbl">' + s[1] + '</div></div>';
  }).join('');
}
/* ============================================================
   SECTION 2: Profile, warnings, birthdays, members, applications
   ============================================================ */

/* ---------- Profile picture ---------- */
document.getElementById('avatar-button').addEventListener('click', async function(){
  const file = document.getElementById('avatar-file').files[0];
  const msg = document.getElementById('avatar-message');
  if (!file){ msg.textContent = 'Choose a picture first.'; msg.className = 'message error'; return; }
  msg.textContent = 'Uploading...'; msg.className = 'message';
  const ext = file.name.split('.').pop();
  const path = currentMember.id + '-' + Date.now() + '.' + ext;
  const { error: uploadError } = await supabaseClient.storage
    .from('avatars').upload(path, file);
  if (uploadError){
    msg.textContent = 'Upload failed: ' + uploadError.message;
    msg.className = 'message error';
    return;
  }
  const url = supabaseClient.storage.from('avatars').getPublicUrl(path).data.publicUrl;
  const { error } = await supabaseClient.from('members')
    .update({avatar_url: url}).eq('id', currentMember.id);
  if (error){
    msg.textContent = 'Failed: ' + error.message;
    msg.className = 'message error';
    return;
  }
  currentMember.avatar_url = url;
  const img = document.getElementById('avatar');
  img.src = url;
  img.classList.remove('hidden');
  msg.textContent = 'Profile picture updated.';
  msg.className = 'message success';
  showDashboard(currentMember);
  goTo('profile');
});

/* ---------- My details ---------- */
function renderMyDetails(){
  const m = currentMember;
  document.getElementById('my-details').innerHTML =
    '<strong>Name:</strong> ' + esc(m.full_name) + '<br>' +
    '<strong>Member Code:</strong> ' + esc(m.member_code) + '<br>' +
    '<strong>Department:</strong> ' + esc(m.department_code) + '<br>' +
    '<strong>Classification:</strong> ' + esc(m.classification) + '<br>' +
    '<strong>Position(s):</strong> ' + esc((m.positions || []).join(', ') || '-') + '<br>' +
    '<strong>Role:</strong> ' + esc(m.role) + '<br>' +
    '<strong>Status:</strong> ' + esc(m.status) + '<br>' +
    '<strong>Phone:</strong> ' + esc(m.phone) + '<br>' +
    '<strong>Email:</strong> ' + esc(m.email) + '<br>' +
    '<strong>Gender:</strong> ' + esc(m.gender) + '<br>' +
    '<strong>Birthday:</strong> ' + esc(birthdayText(m)) + '<br>' +
    '<strong>Address:</strong> ' + esc(m.address) + '<br>' +
    '<strong>Date Joined:</strong> ' + esc(m.date_joined) + '<br>' +
    '<strong>Skills:</strong> ' + esc(m.skills) + '<br>' +
    '<strong>Emergency Contact:</strong> ' + esc(m.emergency_contact) + '<br>' +
    '<strong>Church Status:</strong> ' + esc(m.church_status);
}

/* ---------- My warnings ---------- */
async function loadMyWarnings(){
  const { data } = await supabaseClient.from('warnings').select('*')
    .eq('member_id', currentMember.id)
    .order('created_at', {ascending:false});
  const box = document.getElementById('my-warnings');
  if (!data || !data.length){ box.innerHTML = ''; return; }
  box.innerHTML =
    '<div class="card" style="border-color:var(--red)">' +
    '<h2 style="color:var(--red)">My Warnings (' + data.length + ')</h2>' +
    data.map(function(w){
      return '<div class="app" style="border-color:var(--red)"><p>' +
        '<strong style="color:var(--red)">' + esc(w.status.toUpperCase()) + '</strong><br>' +
        '<strong>Date:</strong> ' + fmtDate(w.created_at) + '<br>' +
        '<strong>Offence:</strong> ' + esc(w.offence) + '<br>' +
        '<strong>Punishment:</strong> ' + esc(w.punishment) + '<br>' +
        '<strong>Issued by:</strong> ' + esc(w.issued_by) + '</p></div>';
    }).join('') + '</div>';
}

/* ---------- Birthdays (leaders) ---------- */
async function loadBirthdays(){
  const { data } = await supabaseClient.from('members')
    .select('full_name,department_code,birth_day,birth_month')
    .eq('status','active');
  const today = new Date(); today.setHours(0,0,0,0);
  const list = (data || []).filter(function(m){ return m.birth_day && m.birth_month; })
    .map(function(m){
      let next = new Date(today.getFullYear(), m.birth_month - 1, m.birth_day);
      if (next < today) next = new Date(today.getFullYear() + 1, m.birth_month - 1, m.birth_day);
      return { name:m.full_name, dept:m.department_code, date:next,
        days: Math.round((next - today) / 86400000) };
    })
    .sort(function(a,b){ return a.days - b.days; }).slice(0,10);
  document.getElementById('birthdays-card').classList.remove('hidden');
  document.getElementById('birthdays').innerHTML = list.length ? list.map(function(b){
    const when = b.days === 0 ? 'Today' : b.days === 1 ? 'Tomorrow' : 'In ' + b.days + ' days';
    const dateText = b.date.toLocaleDateString('en-GB', {day:'numeric', month:'long'});
    return '<div class="birthday"><strong>' + esc(b.name) + '</strong>' +
      '<span>' + dateText + ' | ' + esc(b.dept) + '<br>' + when + '</span></div>';
  }).join('') : '<p class="message">No birthdays recorded yet.</p>';
}

/* ---------- Members directory (leaders) ---------- */
['member-search','filter-dept','filter-class'].forEach(function(id){
  document.getElementById(id).addEventListener('input', renderMembers);
});
function toggleMember(id){
  document.getElementById('member-' + id).classList.toggle('hidden');
}
async function loadMembers(){
  const msg = document.getElementById('members-message');
  const { data, error } = await supabaseClient.from('members')
    .select('*').order('full_name', {ascending:true});
  if (error){
    msg.textContent = 'Could not load members.';
    msg.className = 'message error';
    return;
  }
  allMembers = data;
  renderMembers();
}
function renderMembers(){
  const box = document.getElementById('members');
  const msg = document.getElementById('members-message');
  if (!box) return;
  const q = document.getElementById('member-search').value.trim().toLowerCase();
  const dept = document.getElementById('filter-dept').value;
  const cls = document.getElementById('filter-class').value;
  const data = allMembers.filter(function(m){
    const matches = !q ||
      m.full_name.toLowerCase().includes(q) ||
      m.member_code.toLowerCase().includes(q) ||
      (m.phone || '').includes(q);
    return matches && (!dept || m.department_code === dept) &&
      (!cls || m.classification === cls);
  });
  msg.textContent = data.length + ' of ' + allMembers.length + ' member(s)';
  msg.className = 'message success';
  if (!data.length){ box.innerHTML = '<p class="message">No members match.</p>'; return; }
  box.innerHTML = data.map(function(m){
    const pic = m.avatar_url
      ? '<img class="member-pic" src="' + m.avatar_url + '">'
      : '<div class="member-initial">' + esc(m.full_name.charAt(0)) + '</div>';
    return '<div class="app">' +
      '<div class="member-head" onclick="toggleMember(\'' + m.id + '\')">' + pic +
      '<div><h3 style="margin-bottom:4px">' + esc(m.full_name) + '</h3>' +
      '<p>' + esc(m.member_code) + '<br>' + esc(m.department_code) + ' | ' +
      esc(m.classification) + ' | ' + esc(m.role.toUpperCase()) +
      ((m.positions || []).length ? '<br>' + esc(m.positions.join(', ')) : '') + '</p>' +
      '<span class="tap-hint">Tap for full details</span></div></div>' +
      '<div id="member-' + m.id + '" class="member-details hidden"><p>' +
      '<strong>Birthday:</strong> ' + esc(birthdayText(m)) + '<br>' +
      '<strong>Phone:</strong> ' + esc(m.phone) + '<br>' +
      '<strong>Email:</strong> ' + esc(m.email) + '<br>' +
      '<strong>Gender:</strong> ' + esc(m.gender) + '<br>' +
      '<strong>Address:</strong> ' + esc(m.address) + '<br>' +
      '<strong>Date Joined TYAGOG:</strong> ' + esc(m.date_joined) + '<br>' +
      '<strong>Preferred Departments:</strong> ' + esc((m.preferred_departments || []).join(', ') || '-') + '<br>' +
      '<strong>Skills:</strong> ' + esc(m.skills) + '<br>' +
      '<strong>Emergency Contact:</strong> ' + esc(m.emergency_contact) + '<br>' +
      '<strong>Church Status:</strong> ' + esc(m.church_status) + '<br>' +
      '<strong>Reason for Joining:</strong> ' + esc(m.reason_for_joining) + '</p>' +
      '<div class="row"><div><label>Department</label>' +
      '<select id="edit-dept-' + m.id + '">' +
      ['SIN','DRA','KEY','DRM','CON'].map(function(d){
        return '<option' + selected(m.department_code, d) + '>' + d + '</option>';
      }).join('') + '</select></div>' +
      '<div><label>Classification</label>' +
      '<select id="edit-class-' + m.id + '">' +
      '<option value="REG"' + selected(m.classification,'REG') + '>Regular</option>' +
      '<option value="PRO"' + selected(m.classification,'PRO') + '>Probation</option>' +
      '<option value="EXE"' + selected(m.classification,'EXE') + '>Executive</option>' +
      '</select></div></div>' +
      '<div class="row"><div><label>Role</label>' +
      '<select id="edit-role-' + m.id + '">' +
      '<option value="member"' + selected(m.role,'member') + '>Member</option>' +
      '<option value="admin"' + selected(m.role,'admin') + '>Admin</option>' +
      '<option value="md"' + selected(m.role,'md') + '>MD</option>' +
      '</select></div>' +
      '<div><label>Status</label>' +
      '<select id="edit-status-' + m.id + '">' +
      '<option value="active"' + selected(m.status,'active') + '>Active</option>' +
      '<option value="inactive"' + selected(m.status,'inactive') + '>Inactive</option>' +
      '</select></div></div>' +
      '<label>Position(s)</label>' + positionChecks('edit-pos-' + m.id, m.positions) +
      '<button class="btn btn-green" onclick="saveMember(\'' + m.id + '\')">Save Changes</button>' +
      '<label>Warnings</label>' +
      '<div id="warnings-' + m.id + '"><p>Loading...</p></div>' +
      '<label>Offence</label>' +
      '<textarea id="offence-' + m.id + '" rows="3" placeholder="What did the member do?"></textarea>' +
      '<label>Punishment</label>' +
      '<textarea id="punishment-' + m.id + '" rows="2" placeholder="e.g. Suspended for 2 rehearsals. Next offence: dismissal."></textarea>' +
      '<button class="btn btn-red" onclick="issueWarning(\'' + m.id + '\')">Issue Warning</button>' +
      '</div></div>';
  }).join('');
  data.forEach(function(m){ loadWarningList(m.id); });
}
async function saveMember(id){
  const member = allMembers.find(function(m){ return m.id === id; });
  const dept = document.getElementById('edit-dept-' + id).value;
  const cls = document.getElementById('edit-class-' + id).value;
  const parts = member.member_code.split('-');
  parts[1] = dept;
  parts[2] = cls;
  const newCode = parts.join('-');
  const { error } = await supabaseClient.from('members').update({
    department_code: dept,
    classification: cls,
    role: document.getElementById('edit-role-' + id).value,
    status: document.getElementById('edit-status-' + id).value,
    positions: checkedValues('edit-pos-' + id),
    member_code: newCode
  }).eq('id', id);
  if (error){ alert('Save failed: ' + error.message); return; }
  alert('Saved. Member code: ' + newCode);
  loadMembers();
}

/* ---------- Warnings management ---------- */
async function loadWarningList(memberId){
  const box = document.getElementById('warnings-' + memberId);
  if (!box) return;
  const { data, error } = await supabaseClient.from('warnings').select('*')
    .eq('member_id', memberId).order('created_at', {ascending:false});
  if (error){ box.innerHTML = '<p>Could not load warnings.</p>'; return; }
  if (!data.length){ box.innerHTML = '<p>No warnings.</p>'; return; }
  box.innerHTML = data.map(function(w){
    const resolveBtn = w.status === 'active'
      ? '<button class="btn btn-green" onclick="resolveWarning(\'' + w.id + '\',\'' + memberId + '\')">Mark Resolved</button>'
      : '';
    return '<div class="app" style="border-color:var(--red)"><p>' +
      '<strong style="color:var(--red)">WARNING - ' + esc(w.status.toUpperCase()) + '</strong><br>' +
      '<strong>Date:</strong> ' + fmtDate(w.created_at) + '<br>' +
      '<strong>Offence:</strong> ' + esc(w.offence) + '<br>' +
      '<strong>Punishment:</strong> ' + esc(w.punishment) + '<br>' +
      '<strong>Issued by:</strong> ' + esc(w.issued_by) + '</p>' + resolveBtn + '</div>';
  }).join('');
}
async function issueWarning(memberId){
  const offence = document.getElementById('offence-' + memberId).value.trim();
  const punishment = document.getElementById('punishment-' + memberId).value.trim();
  if (!offence){ alert('Type the offence first.'); return; }
  if (!confirm('Issue this warning? The member will see it when they log in.')) return;
  const { error } = await supabaseClient.from('warnings').insert({
    member_id: memberId,
    offence: offence,
    punishment: punishment,
    issued_by: currentMember.full_name + ' (' + currentMember.role.toUpperCase() + ')'
  });
  if (error){ alert('Failed: ' + error.message); return; }
  alert('Warning issued.');
  loadWarningList(memberId);
}
async function resolveWarning(warningId, memberId){
  if (!confirm('Mark this warning as resolved?')) return;
  const { error } = await supabaseClient.from('warnings')
    .update({status:'resolved'}).eq('id', warningId);
  if (error){ alert('Failed: ' + error.message); return; }
  loadWarningList(memberId);
}

/* ---------- Applications (leaders) ---------- */
async function loadApplications(){
  const box = document.getElementById('applications');
  const msg = document.getElementById('applications-message');
  const { data, error } = await supabaseClient.from('applications').select('*')
    .eq('status','pending').order('created_at', {ascending:true});
  if (error){
    msg.textContent = 'Could not load applications.';
    msg.className = 'message error';
    return;
  }
  if (!data.length){
    box.innerHTML = '';
    msg.textContent = 'No pending applications.';
    msg.className = 'message success';
    return;
  }
  msg.textContent = '';
  box.innerHTML = data.map(function(app){
    const positionsHtml = app.is_current_member
      ? '<label>Current member: Yes. Confirm position(s)</label>' +
        positionChecks('pos-check-' + app.id, app.positions)
      : '<p><strong>Current member:</strong> No</p>';
    return '<div class="app" id="app-' + app.id + '">' +
      '<h3>' + esc(app.full_name) + '</h3>' +
      '<p><strong>Phone:</strong> ' + esc(app.phone) + '<br>' +
      '<strong>Email:</strong> ' + esc(app.email) + '<br>' +
      '<strong>Gender:</strong> ' + esc(app.gender) +
      ' | <strong>Birthday:</strong> ' + esc(birthdayText(app)) + '<br>' +
      '<strong>Address:</strong> ' + esc(app.address) + '<br>' +
      '<strong>Joined TYAGOG:</strong> ' + esc(app.date_joined) + '<br>' +
      '<strong>Preferred:</strong> ' + esc((app.preferred_departments || []).join(', ')) + '<br>' +
      '<strong>Skills:</strong> ' + esc(app.skills) + '<br>' +
      '<strong>Emergency:</strong> ' + esc(app.emergency_contact) + '<br>' +
      '<strong>Church:</strong> ' + esc(app.church_status) + '<br>' +
      '<strong>Why:</strong> ' + esc(app.reason_for_joining) + '</p>' +
      positionsHtml +
      '<div class="row"><div><label>Department</label>' +
      '<select id="dept-' + app.id + '"><option>SIN</option><option>DRA</option>' +
      '<option>KEY</option><option>DRM</option><option>CON</option></select></div>' +
      '<div><label>Classification</label>' +
      '<select id="class-' + app.id + '">' +
      '<option value="REG">Regular</option><option value="PRO">Probation</option>' +
      '<option value="EXE">Executive</option></select></div></div>' +
      '<button class="btn btn-green" onclick="approveApplication(\'' + app.id + '\')">Approve</button>' +
      '<button class="btn btn-red" onclick="rejectApplication(\'' + app.id + '\')">Reject</button>' +
      '</div>';
  }).join('');
}
async function approveApplication(id){
  const dept = document.getElementById('dept-' + id).value;
  const cls = document.getElementById('class-' + id).value;
  const positions = checkedValues('pos-check-' + id);
  const { data: app } = await supabaseClient.from('applications')
    .select('*').eq('id', id).single();
  if (!app || !app.auth_user_id){
    alert('This applicant has no account. Ask them to register again.');
    return;
  }
  const d = app.date_joined.replaceAll('-','').slice(2);
  const prefix = 'HOT-' + dept + '-' + cls + '-' + d;
  const { count } = await supabaseClient.from('members')
    .select('id', {count:'exact', head:true}).like('member_code', prefix + '%');
  const code = prefix + String((count || 0) + 1).padStart(3,'0');
  const { error } = await supabaseClient.from('members').insert({
    auth_user_id: app.auth_user_id,
    full_name: app.full_name,
    email: app.email,
    phone: app.phone,
    member_code: code,
    department_code: dept,
    classification: cls,
    positions: positions,
    role: positions.includes('MD') ? 'md' : 'member',
    status: 'active',
    date_joined: app.date_joined,
    date_of_birth: app.date_of_birth,
    birth_day: app.birth_day,
    birth_month: app.birth_month,
    age_range: app.age_range,
    gender: app.gender,
    address: app.address,
    skills: app.skills,
    emergency_contact: app.emergency_contact,
    church_status: app.church_status,
    reason_for_joining: app.reason_for_joining,
    preferred_departments: app.preferred_departments
  });
  if (error){ alert('Approval failed: ' + error.message); return; }
  await supabaseClient.from('applications').update({status:'approved'}).eq('id', id);
  alert('Approved. Member code: ' + code);
  loadApplications();
}
async function rejectApplication(id){
  if (!confirm('Reject this application?')) return;
  await supabaseClient.from('applications').update({status:'rejected'}).eq('id', id);
  loadApplications();
}
/* ============================================================
   SECTION 3: Content
   GS = minutes, constitution, announcements. PFC = events.
   Officers submit, MD approves.
   ============================================================ */
function canEditCategory(category){
  if (!currentMember) return false;
  if (isMD()) return true;
  if (hasPosition('GS') &&
      ['minutes','constitution','announcements'].includes(category)) return true;
  if (hasPosition('PFC') && category === 'events') return true;
  return false;
}

async function renderContent(category){
  const body = document.getElementById('panel-body');
  if (!body || !currentMember) return;
  const { data } = await supabaseClient.from('content').select('*')
    .eq('category', category)
    .order('created_at', {ascending:false});
  const visible = (data || []).filter(function(item){
    return item.status === 'approved' ||
      (item.status === 'pending' &&
        (isMD() || item.created_by_id === currentMember.id));
  });
  let html = '';
  if (canEditCategory(category)){
    html += '<label>Title</label>' +
      '<input id="new-title" placeholder="Title">';
    if (category === 'events'){
      html += '<label>Event Date</label><input type="date" id="new-date">';
    }
    html += '<label>Content</label>' +
      '<textarea id="new-body" rows="5" placeholder="Write here..."></textarea>' +
      '<label>Picture (optional)</label>' +
      '<input type="file" id="new-image" accept="image/*">' +
      '<button class="btn" id="post-button" onclick="postContent(\'' + category + '\')">' +
      (isMD() ? 'Post' : 'Submit for MD Approval') + '</button>' +
      '<p class="message" id="post-message"></p>';
  }
  if (!visible.length){
    html += '<p style="margin-top:14px">Nothing here yet.</p>';
  } else {
    html += visible.map(function(item){
      const date = item.event_date
        ? new Date(item.event_date + 'T00:00:00').toLocaleDateString('en-GB',
            {weekday:'long', day:'numeric', month:'long', year:'numeric'})
        : fmtDate(item.created_at);
      let actions = '';
      if (item.status === 'pending'){
        actions += '<div class="pending">Pending MD approval' +
          (item.replaces_id ? ' (edit of an approved record)' : '') + '</div>';
        if (isMD()){
          actions += '<button class="btn btn-green" onclick="approveContent(\'' +
            item.id + '\',\'' + category + '\')">Approve</button>' +
            '<button class="btn btn-red" onclick="rejectContent(\'' +
            item.id + '\',\'' + category + '\')">Reject</button>';
        }
      } else if (canEditCategory(category)){
        actions += '<button class="btn" onclick="editContent(\'' +
          item.id + '\',\'' + category + '\')">Edit</button>';
        if (isMD()){
          actions += '<button class="btn btn-red" onclick="deleteContent(\'' +
            item.id + '\',\'' + category + '\')">Delete</button>';
        }
      }
      return '<div style="border-top:1px solid rgba(255,255,255,.15);padding:14px 0">' +
        '<strong style="color:#fff;font-size:16px">' + esc(item.title) + '</strong>' +
        '<div style="font-size:12px;color:#8fa3c8;margin:4px 0 8px">' + date +
        (item.posted_by ? ' | ' + esc(item.posted_by) : '') + '</div>' +
        (item.image_url
          ? '<img src="' + item.image_url +
            '" style="width:100%;border-radius:14px;margin:10px 0;display:block">'
          : '') +
        '<div style="white-space:pre-wrap">' + esc(item.body) + '</div>' +
        actions + '</div>';
    }).join('');
  }
  body.innerHTML = html;
}

async function postContent(category){
  if (!canEditCategory(category)){ alert('You do not have rights here.'); return; }
  const title = document.getElementById('new-title').value.trim();
  const text = document.getElementById('new-body').value.trim();
  const file = document.getElementById('new-image').files[0];
  const msg = document.getElementById('post-message');
  const button = document.getElementById('post-button');
  if (!title || !text){ alert('Enter a title and the content.'); return; }
  button.disabled = true;
  msg.textContent = 'Posting...';
  msg.className = 'message';
  let imageUrl = null;
  if (file){
    const path = Date.now() + '-' + file.name.replace(/[^a-zA-Z0-9.]/g, '_');
    const { error: uploadError } = await supabaseClient.storage
      .from('content-images').upload(path, file);
    if (uploadError){
      msg.textContent = 'Picture upload failed: ' + uploadError.message;
      msg.className = 'message error';
      button.disabled = false;
      return;
    }
    imageUrl = supabaseClient.storage.from('content-images')
      .getPublicUrl(path).data.publicUrl;
  }
  const row = {
    category: category, title: title, body: text,
    image_url: imageUrl,
    posted_by: currentMember.full_name,
    created_by_id: currentMember.id,
    status: isMD() ? 'approved' : 'pending'
  };
  if (category === 'events'){
    row.event_date = document.getElementById('new-date').value || null;
  }
  const { error } = await supabaseClient.from('content').insert(row);
  button.disabled = false;
  if (error){
    msg.textContent = 'Failed: ' + error.message;
    msg.className = 'message error';
    return;
  }
  alert(isMD() ? 'Posted.' : 'Submitted. It will appear once the MD approves.');
  renderContent(category);
}

async function editContent(id, category){
  const { data: item } = await supabaseClient.from('content')
    .select('*').eq('id', id).single();
  if (!item) return;
  const title = prompt('Title', item.title);
  if (title === null) return;
  const text = prompt('Content', item.body);
  if (text === null) return;
  if (isMD()){
    const { error } = await supabaseClient.from('content')
      .update({title: title, body: text}).eq('id', id);
    if (error){ alert('Failed: ' + error.message); return; }
    alert('Saved.');
  } else {
    const { error } = await supabaseClient.from('content').insert({
      category: category, title: title, body: text,
      event_date: item.event_date, image_url: item.image_url,
      posted_by: currentMember.full_name,
      created_by_id: currentMember.id,
      status: 'pending', replaces_id: id
    });
    if (error){ alert('Failed: ' + error.message); return; }
    alert('Edit submitted. The current version stays until the MD approves.');
  }
  renderContent(category);
}

async function approveContent(id, category){
  const { data: item } = await supabaseClient.from('content')
    .select('*').eq('id', id).single();
  if (!item) return;
  if (item.replaces_id){
    const { error } = await supabaseClient.from('content').update({
      title: item.title, body: item.body,
      event_date: item.event_date, image_url: item.image_url
    }).eq('id', item.replaces_id);
    if (error){ alert('Failed: ' + error.message); return; }
    await supabaseClient.from('content').delete().eq('id', id);
  } else {
    const { error } = await supabaseClient.from('content')
      .update({status:'approved'}).eq('id', id);
    if (error){ alert('Failed: ' + error.message); return; }
  }
  alert('Approved and now public.');
  if (category === 'contributions') renderFinancials();
  else renderContent(category);
}

async function rejectContent(id, category){
  if (!confirm('Reject and delete this submission?')) return;
  await supabaseClient.from('content').delete().eq('id', id);
  if (category === 'contributions') renderFinancials();
  else renderContent(category);
}

async function deleteContent(id, category){
  if (!isMD()){ alert('Only the MD can delete.'); return; }
  if (!confirm('Delete this?')) return;
  await supabaseClient.from('content').delete().eq('id', id);
  renderContent(category);
}
/* ============================================================
   SECTION 4: Financials and Attendance
   FA adds and edits debts, MD approves.
   GS marks attendance for others, MD approves.
   ============================================================ */
function canManageMoney(){
  return currentMember && (isMD() || hasPosition('FA'));
}

window.payDebt = async function(id, amount) {
  try {
    let email = currentMember && currentMember.email;
    if (!email) {
      const { data } = await supabaseClient.auth.getUser();
      email = data && data.user && data.user.email;
    }
    if (!email) { alert('No email found for payment.'); return; }

    const kobo = Math.round(Number(amount) * 100);
    if (!Number.isFinite(kobo) || kobo <= 0) { alert('Invalid amount: ' + amount); return; }

    if (typeof PaystackPop === 'undefined') {
      alert('Paystack did not load. Refresh and try again.');
      return;
    }

    const handler = PaystackPop.setup({
      key: 'pk_live_3f4b0730f8d6b41e2daf6fe44d84195cb4c4eff9',
      email: email,
      amount: kobo,
      currency: 'NGN',
      ref: 'TYAGOG-' + Date.now(),
      callback: function(res) {
        (async () => {
          const { error } = await supabaseClient
            .from('debts')
            .update({ status: 'paid' })
            .eq('id', id);
          if (error) {
            alert('Paid (' + res.reference + '), DB update failed: ' + error.message);
            return;
          }
          alert('Payment successful. Ref: ' + res.reference);
          renderFinancials();
        })();
      },
      onClose: function() {}
    });
    handler.openIframe();
  } catch (e) {
    alert('ERROR: ' + (e && e.message ? e.message : e));
  }
};
async function renderFinancials(){
  const body = document.getElementById('panel-body');
  if (!body || !currentMember) return;
  let html = '';

  const { data: info } = await supabaseClient.from('content').select('*')
    .eq('category','contributions').eq('status','approved')
    .order('created_at', {ascending:false}).limit(1);
  html += '<h3 style="color:#fff;margin-bottom:8px">How to Make Major Contributions</h3>';
  html += (info && info.length)
    ? '<div style="white-space:pre-wrap;margin-bottom:14px">' + esc(info[0].body) + '</div>'
    : '<p style="margin-bottom:14px">Contribution details coming soon.</p>';

  if (canManageMoney()){
    html += '<textarea id="contrib-info" rows="4" ' +
      'placeholder="Bank, account number, account name, instructions...">' +
      (info && info.length ? esc(info[0].body) : '') + '</textarea>' +
      '<button class="btn" onclick="saveContribInfo()">' +
      (isMD() ? 'Save Contribution Details' : 'Submit for MD Approval') + '</button>';
    const { data: pendingInfo } = await supabaseClient.from('content').select('*')
      .eq('category','contributions').eq('status','pending')
      .order('created_at', {ascending:false});
    (pendingInfo || []).filter(function(i){
      return isMD() || i.created_by_id === currentMember.id;
    }).forEach(function(i){
      html += '<div class="pending">Pending contribution details by ' +
        esc(i.posted_by) + '</div>' +
        '<div style="white-space:pre-wrap">' + esc(i.body) + '</div>';
      if (isMD()){
        html += '<button class="btn btn-green" onclick="approveContent(\'' +
          i.id + '\',\'contributions\')">Approve</button>' +
          '<button class="btn btn-red" onclick="rejectContent(\'' +
          i.id + '\',\'contributions\')">Reject</button>';
      }
    });
  }

  const { data: myDebts } = await supabaseClient.from('debts').select('*')
    .eq('member_id', currentMember.id).eq('approval_status','approved')
    .order('created_at', {ascending:false});
  const unpaid = (myDebts || []).filter(function(d){ return d.status === 'unpaid'; });
  const total = unpaid.reduce(function(s,d){ return s + Number(d.amount); }, 0);
  html += '<h3 style="color:#fff;margin:22px 0 8px">My Debts</h3>';
  html += unpaid.length
    ? '<p style="color:var(--red);font-weight:700">Total owed: ' + money(total) + '</p>'
    : '<p style="color:var(--green)">You owe nothing.</p>';
  html += (myDebts || []).map(function(d){
    const color = d.status === 'unpaid' ? 'var(--red)' : 'var(--green)';
    return '<div style="border-top:1px solid rgba(255,255,255,.15);padding:12px 0">' +
      '<strong style="color:#fff">' + esc(d.title) + '</strong> - ' + money(d.amount) +
      '<div style="font-size:13px;color:' + color + '">' +
      esc(d.status.toUpperCase()) + ' | ' + fmtDate(d.created_at) +
      (d.note ? ' | ' + esc(d.note) : '') + (d.status==='unpaid' ? '<div style="margin-top:10px"><button onclick="payDebt(\'' + d.id + '\',' + Number(d.amount) + ')" style="background:#1DB954;color:#fff;border:none;padding:10px 18px;border-radius:10px;font-weight:800;cursor:pointer">Pay online</button></div>' : '') + '</div></div>';
  }).join('');

  if (canManageMoney()){
    const { data: members } = await supabaseClient.from('members')
      .select('id,full_name,member_code').eq('status','active')
      .order('full_name', {ascending:true});
    const names = {};
    (members || []).forEach(function(m){ names[m.id] = m.full_name; });

    html += '<h3 style="color:#fff;margin:26px 0 8px">FA / MD: Add a Debt</h3>' +
      '<label>Member</label><select id="debt-member">' +
      (members || []).map(function(m){
        return '<option value="' + m.id + '">' + esc(m.full_name) +
          ' (' + esc(m.member_code) + ')</option>';
      }).join('') + '</select>' +
      '<label>Title</label><input id="debt-title" placeholder="e.g. Late fee, Uniform balance">' +
      '<label>Amount</label><input id="debt-amount" type="number" min="1" placeholder="150">' +
      '<label>Note (optional)</label><input id="debt-note" placeholder="Optional note">' +
      '<button class="btn" onclick="addDebt()">' +
      (isMD() ? 'Add Debt' : 'Submit for MD Approval') + '</button>';

    const { data: pending } = await supabaseClient.from('debts').select('*')
      .eq('approval_status','pending').order('created_at', {ascending:false});
    const mine = (pending || []).filter(function(d){
      return isMD() || d.created_by_id === currentMember.id;
    });
    if (mine.length){
      html += '<h3 style="color:var(--light-gold);margin:26px 0 8px">' +
        'Pending MD Approval (' + mine.length + ')</h3>';
      html += mine.map(function(d){
        return '<div style="border-top:1px solid rgba(255,255,255,.15);padding:12px 0">' +
          '<strong style="color:#fff">' + esc(names[d.member_id] || 'Member') +
          '</strong><br>' + esc(d.title) + ' - ' + money(d.amount) +
          (d.replaces_id ? '<br><span class="pending">Edit of an approved debt</span>' : '') +
          (isMD()
            ? '<button class="btn btn-green" onclick="approveDebt(\'' + d.id + '\')">Approve</button>' +
              '<button class="btn btn-red" onclick="rejectDebt(\'' + d.id + '\')">Reject</button>'
            : '') + '</div>';
      }).join('');
    }

    const { data: allDebts } = await supabaseClient.from('debts').select('*')
      .eq('status','unpaid').eq('approval_status','approved')
      .order('created_at', {ascending:false});
    html += '<h3 style="color:#fff;margin:26px 0 8px">All Unpaid Debts (' +
      (allDebts || []).length + ')</h3>';
    html += (allDebts || []).length ? allDebts.map(function(d){
      return '<div style="border-top:1px solid rgba(255,255,255,.15);padding:12px 0">' +
        '<strong style="color:#fff">' + esc(names[d.member_id] || 'Member') + '</strong><br>' +
        esc(d.title) + ' - ' + money(d.amount) +
        '<button class="btn" onclick="editDebt(\'' + d.id + '\')">Edit</button>' +
        (isMD()
          ? '<button class="btn btn-green" onclick="markDebtPaid(\'' + d.id + '\')">Mark Paid</button>' +
            '<button class="btn btn-red" onclick="deleteDebt(\'' + d.id + '\')">Remove</button>'
          : '') + '</div>';
    }).join('') : '<p>Nobody owes anything.</p>';
  }

  body.innerHTML = html;
}

async function saveContribInfo(){
  const text = document.getElementById('contrib-info').value.trim();
  if (!text){ alert('Type the contribution details first.'); return; }
  const { data: info } = await supabaseClient.from('content').select('*')
    .eq('category','contributions').eq('status','approved')
    .order('created_at', {ascending:false}).limit(1);
  const { error } = await supabaseClient.from('content').insert({
    category: 'contributions', title: 'Contribution Details',
    body: text, posted_by: currentMember.full_name,
    created_by_id: currentMember.id,
    status: isMD() ? 'approved' : 'pending',
    replaces_id: (!isMD() && info && info.length) ? info[0].id : null
  });
  if (error){ alert('Failed: ' + error.message); return; }
  alert(isMD() ? 'Saved.' : 'Submitted for MD approval.');
  renderFinancials();
}

async function addDebt(){
  const title = document.getElementById('debt-title').value.trim();
  const amount = Number(document.getElementById('debt-amount').value);
  const note = document.getElementById('debt-note').value.trim();
  if (!title || !amount){ alert('Enter a title and amount.'); return; }
  const { error } = await supabaseClient.from('debts').insert({
    member_id: document.getElementById('debt-member').value,
    title: title, amount: amount,
    note: note || null, created_by: currentMember.full_name,
    created_by_id: currentMember.id,
    approval_status: isMD() ? 'approved' : 'pending'
  });
  if (error){ alert('Failed: ' + error.message); return; }
  alert(isMD() ? 'Debt added.' : 'Submitted for MD approval.');
  renderFinancials();
}

async function editDebt(id){
  const { data: d } = await supabaseClient.from('debts')
    .select('*').eq('id', id).single();
  if (!d) return;
  const title = prompt('Title', d.title);
  if (title === null) return;
  const amount = Number(prompt('Amount', d.amount));
  if (!amount) return;
  const note = prompt('Note (optional)', d.note || '');
  if (note === null) return;
  if (isMD()){
    const { error } = await supabaseClient.from('debts')
      .update({title: title, amount: amount, note: note || null}).eq('id', id);
    if (error){ alert('Failed: ' + error.message); return; }
    alert('Saved.');
  } else {
    const { error } = await supabaseClient.from('debts').insert({
      member_id: d.member_id, title: title, amount: amount,
      note: note || null, status: 'unpaid',
      created_by: currentMember.full_name,
      created_by_id: currentMember.id,
      approval_status: 'pending', replaces_id: id
    });
    if (error){ alert('Failed: ' + error.message); return; }
    alert('Edit submitted for MD approval.');
  }
  renderFinancials();
}

async function approveDebt(id){
  const { data: d } = await supabaseClient.from('debts')
    .select('*').eq('id', id).single();
  if (!d) return;
  if (d.replaces_id){
    const { error } = await supabaseClient.from('debts').update({
      title: d.title, amount: d.amount, note: d.note
    }).eq('id', d.replaces_id);
    if (error){ alert('Failed: ' + error.message); return; }
    await supabaseClient.from('debts').delete().eq('id', id);
  } else {
    const { error } = await supabaseClient.from('debts')
      .update({approval_status:'approved'}).eq('id', id);
    if (error){ alert('Failed: ' + error.message); return; }
  }
  alert('Approved. The member can now see it.');
  renderFinancials();
}

async function rejectDebt(id){
  if (!confirm('Reject and delete this submission?')) return;
  await supabaseClient.from('debts').delete().eq('id', id);
  renderFinancials();
}

async function markDebtPaid(id){
  if (!isMD()){ alert('Only the MD can mark debts paid.'); return; }
  if (!confirm('Mark this debt as paid?')) return;
  const { error } = await supabaseClient.from('debts')
    .update({status:'paid', paid_at:new Date().toISOString()}).eq('id', id);
  if (error){ alert('Failed: ' + error.message); return; }
  renderFinancials();
}

async function deleteDebt(id){
  if (!isMD()){ alert('Only the MD can remove debts.'); return; }
  if (!confirm('Remove this debt completely?')) return;
  const { error } = await supabaseClient.from('debts').delete().eq('id', id);
  if (error){ alert('Failed: ' + error.message); return; }
  renderFinancials();
}

/* ---------- Attendance ---------- */
const SCHEDULE = [
  { key:'sun', day:0, title:'Sunday: Song Learning and Music Tutorials',
    start:'17:30', end:'20:30', lateExe:'17:29', lateFloor:'17:32' },
  { key:'mon', day:1, title:'Monday: Drama Rehearsals',
    start:'20:00', end:'21:30', lateExe:'19:59', lateFloor:'20:02' },
  { key:'wed', day:3, title:'Wednesday: Personal Development (Not Compulsory)',
    start:'20:00', end:'21:00', lateExe:null, lateFloor:null },
  { key:'thu', day:4, title:'Thursday: Song Arrangements',
    start:'20:00', end:'21:30', lateExe:'19:59', lateFloor:'20:02' },
  { key:'sat-drama', day:6, title:'Saturday: Drama Rehearsals',
    start:'19:00', end:'20:30', lateExe:'19:02', lateFloor:'19:02' },
  { key:'sat-choir', day:6, title:'Saturday: Choir Rehearsals and Sunday Plan',
    start:'20:30', end:'21:30', lateExe:'20:32', lateFloor:'20:32' }
];
const YEAR_START = new Date(2027, 0, 10);

function isThirdFriday(date){
  return date.getDay() === 5 && date.getDate() >= 15 && date.getDate() <= 21;
}
function sessionsOn(date){
  const list = SCHEDULE.filter(function(s){ return s.day === date.getDay(); })
    .map(function(s){ return Object.assign({}, s); });
  if (isThirdFriday(date)){
    list.push({ key:'fri-fellowship',
      title:'Third Friday: Compulsory Fellowship Meeting',
      start:'22:30', end:'26:00', lateExe:'22:25', lateFloor:'22:35' });
  }
  return list;
}
function dateKey(date){
  return date.getFullYear() + '-' +
    String(date.getMonth() + 1).padStart(2,'0') + '-' +
    String(date.getDate()).padStart(2,'0');
}
function timeOn(date, hhmm){
  const parts = hhmm.split(':');
  const d = new Date(date);
  d.setHours(Number(parts[0]), Number(parts[1]), 0, 0);
  return d;
}
function fmtTime(hhmm){
  const parts = hhmm.split(':');
  let h = Number(parts[0]) % 24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return h + ':' + parts[1] + ' ' + suffix;
}
function canMarkOthers(){
  return currentMember && (isMD() || hasPosition('GS'));
}

async function renderAttendance(){
  const body = document.getElementById('panel-body');
  if (!body || !currentMember) return;
  const now = new Date();
  const today = new Date(now); today.setHours(0,0,0,0);
  let html = '<p>Today: <strong style="color:#fff">' +
    now.toLocaleDateString('en-GB',
      {weekday:'long', day:'numeric', month:'long', year:'numeric'}) +
    '</strong><br>Current time: <strong style="color:#fff">' +
    now.toLocaleTimeString('en-GB', {hour:'numeric', minute:'2-digit'}) +
    '</strong></p>';

  if (today < YEAR_START){
    html += '<p style="margin-top:12px">Meetings for the year begin Sunday, 10 January 2027.</p>';
  }

  const { data: mine } = await supabaseClient.from('attendance').select('*')
    .eq('member_id', currentMember.id)
    .order('session_date', {ascending:false}).limit(30);
  const markedKeys = {};
  (mine || []).forEach(function(a){ markedKeys[a.session_key] = a; });

  const todays = today >= YEAR_START ? sessionsOn(today) : [];
  html += '<h3 style="color:#fff;margin:20px 0 8px">Todays Meeting(s)</h3>';
  if (!todays.length){
    html += '<p>No meeting today.</p>';
  } else {
    html += todays.map(function(s){
      const key = dateKey(today) + '-' + s.key;
      const opens = new Date(timeOn(today, s.start).getTime() - 60 * 60000);
      const closes = timeOn(today, s.end);
      const marked = markedKeys[key];
      let action;
      if (marked){
        action = '<p style="color:var(--green);font-weight:700">Marked present' +
          (marked.is_late ? ' (Late)' : '') +
          (marked.approval_status === 'pending' ? ' - pending MD approval' : '') + '</p>';
      } else if (now < opens){
        action = '<p>Marking opens at ' + fmtTime(
          String(opens.getHours()).padStart(2,'0') + ':' +
          String(opens.getMinutes()).padStart(2,'0')) + '.</p>';
      } else if (now > closes){
        action = '<p style="color:var(--red)">Marking closed for this meeting.</p>';
      } else {
        action = '<button class="btn" onclick="markAttendance(\'' +
          s.key + '\')">Mark My Attendance</button>';
      }
      const lateInfo = s.lateExe
        ? 'Late after ' + fmtTime(
            currentMember.classification === 'EXE' ? s.lateExe : s.lateFloor) + ' for you'
        : 'No late fee';
      return '<div style="border-top:1px solid rgba(255,255,255,.15);padding:14px 0">' +
        '<strong style="color:#fff">' + esc(s.title) + '</strong><br>' +
        fmtTime(s.start) + ' to ' + fmtTime(s.end) + ' | ' + lateInfo + action + '</div>';
    }).join('');
  }

  html += '<h3 style="color:#fff;margin:24px 0 8px">Upcoming Meetings</h3>';
  let upcoming = '';
  let shown = 0;
  for (let i = 1; i <= 60 && shown < 12; i++){
    const d = new Date(today.getTime() + i * 86400000);
    if (d < YEAR_START) continue;
    sessionsOn(d).forEach(function(s){
      if (shown >= 12) return;
      upcoming += '<div style="padding:8px 0;border-bottom:1px solid rgba(255,255,255,.1)">' +
        d.toLocaleDateString('en-GB', {weekday:'short', day:'numeric', month:'short'}) +
        ' | ' + esc(s.title) + '<br>' + fmtTime(s.start) + ' to ' + fmtTime(s.end) + '</div>';
      shown++;
    });
  }
  html += upcoming || '<p>None.</p>';

  if (canMarkOthers()){
    const { data: members } = await supabaseClient.from('members')
      .select('id,full_name,member_code,classification').eq('status','active')
      .order('full_name', {ascending:true});
    window.attendanceMembers = members || [];
    html += '<h3 style="color:#fff;margin:26px 0 8px">GS / MD: Mark for a Member</h3>' +
      '<label>Member</label><select id="att-member">' +
      (members || []).map(function(m){
        return '<option value="' + m.id + '">' + esc(m.full_name) +
          ' (' + esc(m.member_code) + ')</option>';
      }).join('') + '</select>' +
      '<label>Todays Meeting</label><select id="att-session">' +
      todays.map(function(s){
        return '<option value="' + s.key + '">' + esc(s.title) + '</option>';
      }).join('') + '</select>' +
      '<label style="font-weight:400"><input type="checkbox" id="att-late" ' +
      'style="width:auto;margin-right:8px">This member is late (adds late fee)</label>' +
      '<button class="btn" onclick="markForMember()">' +
      (isMD() ? 'Mark Present' : 'Submit for MD Approval') + '</button>';

    const { data: pending } = await supabaseClient.from('attendance').select('*')
      .eq('approval_status','pending').order('created_at', {ascending:false});
    const pendingMine = (pending || []).filter(function(a){
      return isMD() || a.created_by_id === currentMember.id;
    });
    if (pendingMine.length){
      const names = {};
      (members || []).forEach(function(m){ names[m.id] = m.full_name; });
      html += '<h3 style="color:var(--light-gold);margin:26px 0 8px">' +
        'Pending MD Approval (' + pendingMine.length + ')</h3>';
      html += pendingMine.map(function(a){
        return '<div style="border-top:1px solid rgba(255,255,255,.15);padding:12px 0">' +
          '<strong style="color:#fff">' + esc(names[a.member_id] || 'Member') +
          '</strong><br>' + esc(a.session_date) + ' | ' + esc(a.title) +
          (a.is_late ? ' | <span style="color:var(--red)">Late</span>' : ' | On time') +
          (isMD()
            ? '<button class="btn btn-green" onclick="approveAttendance(\'' + a.id + '\')">Approve</button>' +
              '<button class="btn btn-red" onclick="rejectAttendance(\'' + a.id + '\')">Reject</button>'
            : '') + '</div>';
      }).join('');
    }
  }

  html += '<h3 style="color:#fff;margin:24px 0 8px">My Attendance History</h3>';
  html += (mine && mine.length) ? mine.map(function(a){
    return '<div style="padding:8px 0;border-bottom:1px solid rgba(255,255,255,.1)">' +
      esc(a.session_date) + ' | ' + esc(a.title) +
      (a.is_late ? ' | <span style="color:var(--red)">Late</span>' : ' | On time') +
      (a.approval_status === 'pending'
        ? ' | <span class="pending">Pending</span>' : '') +
      '</div>';
  }).join('') : '<p>No attendance marked yet.</p>';

  body.innerHTML = html;
}

async function saveAttendance(member, session, isLate, approvalStatus){
  const today = new Date(); today.setHours(0,0,0,0);
  const { error } = await supabaseClient.from('attendance').insert({
    member_id: member.id,
    session_key: dateKey(today) + '-' + session.key,
    title: session.title,
    session_date: dateKey(today),
    is_late: isLate,
    marked_by: currentMember.full_name,
    created_by_id: currentMember.id,
    approval_status: approvalStatus
  });
  if (error) return error;
  if (isLate && approvalStatus === 'approved'){
    await supabaseClient.from('debts').insert({
      member_id: member.id,
      title: 'Late fee: ' + session.title,
      amount: member.classification === 'EXE' ? 250 : 150,
      note: dateKey(today),
      created_by: 'Attendance System',
      approval_status: 'approved'
    });
  }
  return null;
}

async function markAttendance(sessionKey){
  const now = new Date();
  const today = new Date(now); today.setHours(0,0,0,0);
  const session = sessionsOn(today).find(function(s){ return s.key === sessionKey; });
  if (!session) return;
  let isLate = false;
  if (session.lateExe){
    const lateTime = currentMember.classification === 'EXE'
      ? session.lateExe : session.lateFloor;
    isLate = now > timeOn(today, lateTime);
  }
  if (!confirm('Mark attendance now, ' +
    now.toLocaleTimeString('en-GB', {hour:'numeric', minute:'2-digit'}) + '?' +
    (isLate ? '\n\nYou are late. A late fee of ' +
      (currentMember.classification === 'EXE' ? '250' : '150') +
      ' will be added.' : ''))) return;
  const error = await saveAttendance(currentMember, session, isLate, 'approved');
  if (error){
    alert(error.message.includes('duplicate')
      ? 'You have already marked attendance for this meeting.'
      : 'Failed: ' + error.message);
    return;
  }
  alert(isLate
    ? 'Marked present. You were late, late fee added to Financials.'
    : 'Marked present. On time.');
  renderAttendance();
}

async function markForMember(){
  const member = (window.attendanceMembers || []).find(function(m){
    return m.id === document.getElementById('att-member').value;
  });
  const today = new Date(); today.setHours(0,0,0,0);
  const session = sessionsOn(today).find(function(s){
    return s.key === document.getElementById('att-session').value;
  });
  if (!member || !session){ alert('Select a member and a meeting.'); return; }
  const isLate = document.getElementById('att-late').checked;
  const error = await saveAttendance(member, session, isLate,
    isMD() ? 'approved' : 'pending');
  if (error){
    alert(error.message.includes('duplicate')
      ? 'Already marked for this meeting.'
      : 'Failed: ' + error.message);
    return;
  }
  alert(isMD()
    ? 'Marked present for ' + member.full_name + (isLate ? ' (late, fee added).' : '.')
    : 'Submitted for MD approval. Late fee applies only after approval.');
  renderAttendance();
}

async function approveAttendance(id){
  const { data: a } = await supabaseClient.from('attendance')
    .select('*').eq('id', id).single();
  if (!a) return;
  const { error } = await supabaseClient.from('attendance')
    .update({approval_status:'approved'}).eq('id', id);
  if (error){ alert('Failed: ' + error.message); return; }
  if (a.is_late){
    const { data: member } = await supabaseClient.from('members')
      .select('classification').eq('id', a.member_id).single();
    await supabaseClient.from('debts').insert({
      member_id: a.member_id,
      title: 'Late fee: ' + a.title,
      amount: member && member.classification === 'EXE' ? 250 : 150,
      note: a.session_date,
      created_by: 'Attendance System',
      approval_status: 'approved'
    });
  }
  alert('Attendance approved.');
  renderAttendance();
}

async function rejectAttendance(id){
  if (!confirm('Reject and delete this attendance submission?')) return;
  await supabaseClient.from('attendance').delete().eq('id', id);
  renderAttendance();
}
/* ============================================================
   SECTION 5: Chat
   ============================================================ */
let chatWith = null;
let chatMembers = {};
let chatTimer = null;
let voiceRecorder = null;
let voiceChunks = [];

async function renderChat(){
  const body = document.getElementById('panel-body');
  if (!body || !currentMember) return;

  if (!currentMember.chat_username){
    body.innerHTML =
      '<p>Choose your chat username. This is what members will see when you chat. ' +
      'Your profile picture will be used.</p>' +
      '<label>Username</label>' +
      '<input id="chat-username" placeholder="e.g. marvie_kings" autocapitalize="none">' +
      '<button class="btn" onclick="saveChatUsername()">Save Username</button>' +
      '<p class="message" id="chat-username-message"></p>';
    return;
  }

  const { data: members } = await supabaseClient.from('members')
    .select('id,full_name,chat_username,avatar_url,positions')
    .eq('status','active').order('full_name', {ascending:true});
  chatMembers = {};
  (members || []).forEach(function(m){ chatMembers[m.id] = m; });
  const others = (members || []).filter(function(m){ return m.id !== currentMember.id; });

  body.innerHTML =
    '<p>Signed in to chat as <strong style="color:#fff">@' +
    esc(currentMember.chat_username) + '</strong></p>' +
    '<div style="display:flex;gap:8px;overflow-x:auto;padding:12px 0">' +
    '<div onclick="openChat(null)" style="text-align:center;cursor:pointer;min-width:70px">' +
    '<div class="member-initial" style="margin:auto">' +
    '<svg viewBox="0 0 24 24" style="width:28px;height:28px;fill:none;stroke:var(--blue);stroke-width:2;stroke-linecap:round;stroke-linejoin:round">' +
    ICONS.members + '</svg></div>' +
    '<div style="font-size:12px;margin-top:5px">Community</div></div>' +
    others.map(function(m){
      const pic = m.avatar_url
        ? '<img class="member-pic" src="' + m.avatar_url + '">'
        : '<div class="member-initial">' + esc(m.full_name.charAt(0)) + '</div>';
      return '<div onclick="openChat(\'' + m.id + '\')" ' +
        'style="text-align:center;cursor:pointer;min-width:70px">' + pic +
        '<div style="font-size:12px;margin-top:5px">@' +
        esc(m.chat_username || m.full_name) + '</div></div>';
    }).join('') + '</div>' +
    '<h3 id="chat-title" style="color:#fff;margin:8px 0"></h3>' +
    '<div id="chat-messages" style="max-height:420px;overflow-y:auto;padding:6px 2px"></div>' +
    '<div style="display:flex;gap:8px;margin-top:12px;align-items:center">' +
    '<label for="chat-file" style="margin:0;cursor:pointer" aria-label="Attach file">' +
    '<svg viewBox="0 0 24 24" style="width:26px;height:26px;fill:none;stroke:var(--blue);stroke-width:2;stroke-linecap:round;stroke-linejoin:round">' +
    '<path d="M21 12.5l-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8L13 5a3.7 3.7 0 0 1 5.2 5.2l-8.2 8.2a1.8 1.8 0 0 1-2.6-2.6L15 8.2"/></svg></label>' +
    '<input type="file" id="chat-file" accept="image/*,audio/*,video/*" ' +
    'style="display:none" onchange="sendChatFile()">' +
    '<button id="voice-button" onclick="toggleVoice()" aria-label="Voice note" ' +
    'style="width:auto;margin:0;padding:11px;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:var(--mid)">' +
    '<svg viewBox="0 0 24 24" style="width:22px;height:22px;fill:none;stroke:var(--blue);stroke-width:2;stroke-linecap:round;stroke-linejoin:round;display:block">' +
    '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 19v3"/></svg></button>' +
    '<input id="chat-input" placeholder="Type a message..." style="flex:1" ' +
    'onkeydown="if(event.key===\'Enter\')sendChat()">' +
    '<button class="btn" onclick="sendChat()" ' +
    'style="width:auto;margin:0;padding:13px 20px">Send</button>' +
    '</div>' +
    '<p class="message" id="chat-message"></p>';

  openChat(chatWith);
  clearInterval(chatTimer);
  chatTimer = setInterval(loadChatMessages, 4000);
}

async function saveChatUsername(){
  const username = document.getElementById('chat-username').value.trim()
    .toLowerCase().replace(/[^a-z0-9_]/g, '');
  const msg = document.getElementById('chat-username-message');
  if (username.length < 3){
    msg.textContent = 'Username must be at least 3 characters (letters, numbers, underscore).';
    msg.className = 'message error';
    return;
  }
  const { error } = await supabaseClient.from('members')
    .update({chat_username: username}).eq('id', currentMember.id);
  if (error){
    msg.textContent = error.message.includes('duplicate')
      ? 'That username is taken. Try another.'
      : 'Failed: ' + error.message;
    msg.className = 'message error';
    return;
  }
  currentMember.chat_username = username;
  renderChat();
}

function openChat(memberId){
  chatWith = memberId;
  const title = document.getElementById('chat-title');
  if (title){
    const person = chatMembers[memberId] || {};
    title.textContent = memberId
      ? '@' + (person.chat_username || person.full_name || 'member')
      : 'The TYAGOG Community';
  }
  loadChatMessages();
}
async function loadChatMessages(){
  const box = document.getElementById('chat-messages');
  if (!box || !currentMember) return;
  let query = supabaseClient.from('messages').select('*')
    .order('created_at', {ascending:true}).limit(200);
  if (chatWith){
    query = query.or(
      'and(sender_id.eq.' + currentMember.id + ',recipient_id.eq.' + chatWith + '),' +
      'and(sender_id.eq.' + chatWith + ',recipient_id.eq.' + currentMember.id + ')'
    );
  } else {
    query = query.is('recipient_id', null);
  }
  const { data } = await query;
  window._chatMessages = {};
  (data || []).forEach(function(m){ window._chatMessages[m.id] = m; });
  window._reactions = {};
  window._myReactions = {};
  if (data && data.length){
    const { data: reacts } = await supabaseClient.from('message_reactions')
      .select('*').in('message_id', data.map(function(m){ return m.id; }));
    (reacts || []).forEach(function(r){
      if (!window._reactions[r.message_id]) window._reactions[r.message_id] = {};
      window._reactions[r.message_id][r.emoji] = (window._reactions[r.message_id][r.emoji] || 0) + 1;
      if (r.member_id === currentMember.id) window._myReactions[r.message_id] = r.emoji;
    });
  }
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
  box.innerHTML = (data && data.length) ? data.map(function(m){
    const sender = chatMembers[m.sender_id] || {};
    const mine = m.sender_id === currentMember.id;
    const time = new Date(m.created_at).toLocaleTimeString('en-GB', {hour:'numeric', minute:'2-digit'});
    let media = '';
    if (!m.deleted_at && m.media_url && m.media_type === 'image'){
      media = '<img src="' + m.media_url + '" style="width:100%;border-radius:12px;margin-top:6px">';
    } else if (!m.deleted_at && m.media_url && m.media_type === 'audio'){
      media = '<audio controls src="' + m.media_url + '" style="width:100%;margin-top:6px"></audio>';
    } else if (!m.deleted_at && m.media_url && m.media_type === 'video'){
      media = '<video controls src="' + m.media_url + '" style="width:100%;border-radius:12px;margin-top:6px"></video>';
    }
    const quoted = m.reply_to_id ? window._chatMessages[m.reply_to_id] : null;
    const quotedSender = quoted ? (chatMembers[quoted.sender_id] || {}) : {};
    const quoteHtml = quoted
      ? '<div style="background:rgba(0,0,0,.25);border-left:4px solid var(--light-gold);border-radius:8px;padding:6px 8px;margin:4px 0;font-size:13px">' +
        '<b style="color:var(--light-gold)">@' + esc(quotedSender.chat_username || quotedSender.full_name || 'member') + '</b><br>' +
        esc(quoted.deleted_at ? 'This message was deleted' : (quoted.body || '📎 Media')) + '</div>'
      : '';
    const content = m.deleted_at
      ? '<div style="font-style:italic;color:#8fa3c8">🚫 This message was deleted</div>'
      : quoteHtml + (m.body ? '<div style="white-space:pre-wrap">' + esc(m.body) + '</div>' : '') + media;
    const reactionCounts = window._reactions[m.id] || {};
    const reactionsHtml = (!m.deleted_at && Object.keys(reactionCounts).length)
      ? '<div style="margin-top:6px;font-size:14px">' + Object.keys(reactionCounts).map(function(e){
          return '<span style="background:rgba(0,0,0,.3);border-radius:999px;padding:2px 8px;margin-right:4px">' + e + ' ' + reactionCounts[e] + '</span>';
        }).join('') + '</div>'
      : '';
    const actions = !m.deleted_at
      ? '<div style="display:flex;gap:12px;justify-content:flex-end;margin-top:6px;font-size:12px">' +
        '<a href="#" onclick="replyToMessage(\'' + m.id + '\');return false;" style="color:#8fa3c8">Reply</a>' +
        '<a href="#" onclick="reactToMessage(\'' + m.id + '\');return false;" style="color:#8fa3c8">React</a>' +
        (mine && m.body ? '<a href="#" onclick="editChatMessage(\'' + m.id + '\');return false;" style="color:var(--light-gold)">Edit</a>' : '') +
        (mine ? '<a href="#" onclick="deleteChatMessage(\'' + m.id + '\');return false;" style="color:#ff8a8a">Delete</a>' : '') +
        '</div>'
      : '';
    return '<div style="display:flex;gap:8px;margin:10px 0;' + (mine ? 'flex-direction:row-reverse' : '') + '">' +
      (sender.avatar_url
        ? '<img class="member-pic" style="width:38px;height:38px;min-width:38px" src="' + sender.avatar_url + '">'
        : '<div class="member-initial" style="width:38px;height:38px;min-width:38px;font-size:16px">' + esc((sender.full_name || '?').charAt(0)) + '</div>') +
      '<div style="background:' + (mine ? '#2a3f6b' : '#172943') + ';border-radius:14px;padding:10px 13px;max-width:78%">' +
      '<div style="font-size:12px;color:var(--light-gold);font-weight:700">@' + esc(sender.chat_username || sender.full_name || 'member') + '</div>' +
      content + reactionsHtml +
      '<div style="font-size:11px;color:#8fa3c8;text-align:right;margin-top:4px">' + (m.edited_at && !m.deleted_at ? 'Edited · ' : '') + time + '</div>' +
      actions + '</div></div>';
  }).join('') : '<p>No messages yet. Say hello.</p>';
  if (nearBottom) box.scrollTop = box.scrollHeight;
}

window.editChatMessage = async function(id){
  const m = window._chatMessages && window._chatMessages[id];
  if (!m) return;
  const body = prompt('Edit message:', m.body || '');
  if (body === null || !body.trim() || body.trim() === m.body) return;
  const { data, error } = await supabaseClient.from('messages')
    .update({ body: body.trim(), edited_at: new Date().toISOString() }).eq('id', id).select('id');
  if (error) { alert('Edit failed: ' + error.message); return; }
  if (!data || !data.length) { alert('Edit blocked: 0 rows updated'); return; }
  loadChatMessages();
};
async function loadChatMessages(){
  const box = document.getElementById('chat-messages');
  if (!box || !currentMember) return;
  let query = supabaseClient.from('messages').select('*')
    .order('created_at', {ascending:true}).limit(200);
  if (chatWith){
    query = query.or(
      'and(sender_id.eq.' + currentMember.id + ',recipient_id.eq.' + chatWith + '),' +
      'and(sender_id.eq.' + chatWith + ',recipient_id.eq.' + currentMember.id + ')'
    );
  } else {
    query = query.is('recipient_id', null);
  }
  const { data } = await query;
  window._chatMessages = {};
  (data || []).forEach(function(m){ window._chatMessages[m.id] = m; });
  window._reactions = {};
  window._myReactions = {};
  if (data && data.length){
    const { data: reacts } = await supabaseClient.from('message_reactions')
      .select('*').in('message_id', data.map(function(m){ return m.id; }));
    (reacts || []).forEach(function(r){
      if (!window._reactions[r.message_id]) window._reactions[r.message_id] = {};
      window._reactions[r.message_id][r.emoji] = (window._reactions[r.message_id][r.emoji] || 0) + 1;
      if (r.member_id === currentMember.id) window._myReactions[r.message_id] = r.emoji;
    });
  }
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
  box.innerHTML = (data && data.length) ? data.map(function(m){
    const sender = chatMembers[m.sender_id] || {};
    const mine = m.sender_id === currentMember.id;
    const time = new Date(m.created_at).toLocaleTimeString('en-GB', {hour:'numeric', minute:'2-digit'});
    let media = '';
    if (!m.deleted_at && m.media_url && m.media_type === 'image'){
      media = '<img src="' + m.media_url + '" style="width:100%;border-radius:12px;margin-top:6px">';
    } else if (!m.deleted_at && m.media_url && m.media_type === 'audio'){
      media = '<audio controls src="' + m.media_url + '" style="width:100%;margin-top:6px"></audio>';
    } else if (!m.deleted_at && m.media_url && m.media_type === 'video'){
      media = '<video controls src="' + m.media_url + '" style="width:100%;border-radius:12px;margin-top:6px"></video>';
    }
    const quoted = m.reply_to_id ? window._chatMessages[m.reply_to_id] : null;
    const quotedSender = quoted ? (chatMembers[quoted.sender_id] || {}) : {};
    const quoteHtml = quoted
      ? '<div style="background:rgba(0,0,0,.25);border-left:4px solid var(--light-gold);border-radius:8px;padding:6px 8px;margin:4px 0;font-size:13px">' +
        '<b style="color:var(--light-gold)">@' + esc(quotedSender.chat_username || quotedSender.full_name || 'member') + '</b><br>' +
        esc(quoted.deleted_at ? 'This message was deleted' : (quoted.body || '📎 Media')) + '</div>'
      : '';
    const content = m.deleted_at
      ? '<div style="font-style:italic;color:#8fa3c8">🚫 This message was deleted</div>'
      : quoteHtml + (m.body ? '<div style="white-space:pre-wrap">' + esc(m.body) + '</div>' : '') + media;
    const reactionCounts = window._reactions[m.id] || {};
    const reactionsHtml = (!m.deleted_at && Object.keys(reactionCounts).length)
      ? '<div style="margin-top:6px;font-size:14px">' + Object.keys(reactionCounts).map(function(e){
          return '<span style="background:rgba(0,0,0,.3);border-radius:999px;padding:2px 8px;margin-right:4px">' + e + ' ' + reactionCounts[e] + '</span>';
        }).join('') + '</div>'
      : '';
    const actions = !m.deleted_at
      ? '<div style="display:flex;gap:12px;justify-content:flex-end;margin-top:6px;font-size:12px">' +
        '<a href="#" onclick="replyToMessage(\'' + m.id + '\');return false;" style="color:#8fa3c8">Reply</a>' +
        (mine && m.body ? '<a href="#" onclick="editChatMessage(\'' + m.id + '\');return false;" style="color:var(--light-gold)">Edit</a>' : '') +
        (mine ? '<a href="#" onclick="deleteChatMessage(\'' + m.id + '\');return false;" style="color:#ff8a8a">Delete</a>' : '') +
        '</div>'
      : '';
    return '<div ontouchstart="startPress(\'' + m.id + '\')" ontouchend="endPress()" ontouchmove="endPress()" oncontextmenu="reactToMessage(\'' + m.id + '\');return false;" style="display:flex;gap:8px;margin:10px 0;-webkit-user-select:none;user-select:none;' + (mine ? 'flex-direction:row-reverse' : '') + '">' +
      (sender.avatar_url
        ? '<img class="member-pic" style="width:38px;height:38px;min-width:38px" src="' + sender.avatar_url + '">'
        : '<div class="member-initial" style="width:38px;height:38px;min-width:38px;font-size:16px">' + esc((sender.full_name || '?').charAt(0)) + '</div>') +
      '<div style="background:' + (mine ? '#2a3f6b' : '#172943') + ';border-radius:14px;padding:10px 13px;max-width:78%">' +
      '<div style="font-size:12px;color:var(--light-gold);font-weight:700">@' + esc(sender.chat_username || sender.full_name || 'member') + '</div>' +
      content + reactionsHtml +
      '<div style="font-size:11px;color:#8fa3c8;text-align:right;margin-top:4px">' + (m.edited_at && !m.deleted_at ? 'Edited · ' : '') + time + '</div>' +
      actions + '</div></div>';
  }).join('') : '<p>No messages yet. Say hello.</p>';
  if (nearBottom) box.scrollTop = box.scrollHeight;
}

window.editChatMessage = async function(id){
  const m = window._chatMessages && window._chatMessages[id];
  if (!m) return;
  const body = prompt('Edit message:', m.body || '');
  if (body === null || !body.trim() || body.trim() === m.body) return;
  const { data, error } = await supabaseClient.from('messages')
    .update({ body: body.trim(), edited_at: new Date().toISOString() }).eq('id', id).select('id');
  if (error) { alert('Edit failed: ' + error.message); return; }
  if (!data || !data.length) { alert('Edit blocked: 0 rows updated'); return; }
  loadChatMessages();
};

window.deleteChatMessage = async function(id){
  if (!confirm('Delete this message for everyone?')) return;
  const { data, error } = await supabaseClient.from('messages')
    .update({ deleted_at: new Date().toISOString(), body: '', media_url: null }).eq('id', id).select('id');
  if (error) { alert('Delete failed: ' + error.message); return; }
  if (!data || !data.length) { alert('Delete blocked: 0 rows updated'); return; }
  loadChatMessages();
};

window.replyToMessage = function(id){
  const m = window._chatMessages && window._chatMessages[id];
  if (!m) return;
  window.replyingTo = m;
  const sender = chatMembers[m.sender_id] || {};
  let bar = document.getElementById('chat-reply-bar');
  if (!bar){
    bar = document.createElement('div');
    bar.id = 'chat-reply-bar';
    const input = document.getElementById('chat-input');
    input.parentNode.parentNode.insertBefore(bar, input.parentNode);
  }
  bar.style.cssText = 'background:#172943;border-left:4px solid var(--light-gold);border-radius:8px;padding:8px 10px;margin:6px 0;font-size:13px;display:flex;justify-content:space-between;gap:10px';
  bar.innerHTML = '<div><b style="color:var(--light-gold)">@' + esc(sender.chat_username || sender.full_name || 'member') + '</b><br>' +
    esc(m.deleted_at ? 'This message was deleted' : (m.body || '📎 Media')) +
    '</div><a href="#" onclick="cancelReply();return false;" style="color:#ff8a8a">✕</a>';
  document.getElementById('chat-input').focus();
};

window.cancelReply = function(){
  window.replyingTo = null;
  const bar = document.getElementById('chat-reply-bar');
  if (bar) bar.remove();
};

window.startPress = function(id){
  endPress();
  window._pressTimer = setTimeout(function(){ reactToMessage(id); }, 500);
};
window.endPress = function(){
  if (window._pressTimer) clearTimeout(window._pressTimer);
};

window.reactToMessage = function(id){
  let bar = document.getElementById('chat-react-bar');
  if (bar) bar.remove();
  bar = document.createElement('div');
  bar.id = 'chat-react-bar';
  const input = document.getElementById('chat-input');
  input.parentNode.parentNode.insertBefore(bar, input.parentNode);
  bar.style.cssText = 'background:#172943;border-radius:16px;padding:10px;margin:6px 0;display:flex;flex-wrap:wrap;gap:10px;justify-content:center;font-size:26px';
  const choices = ['❤️','😂','😮','😢','🙏','🔥','👍🏾','👏🏾','🎉','💯','😍','🤔','😅','🥹','😭','🙌🏾','💪🏾','👀','✅','⭐','💙','🫡','🤝🏾','✨'];
  bar.innerHTML = choices.map(function(e){
    return '<a href="#" onclick="pickReaction(\'' + id + '\',\'' + e + '\');return false;" style="text-decoration:none">' + e + '</a>';
  }).join('');
};

window.pickReaction = async function(id, emoji){
  const bar = document.getElementById('chat-react-bar');
  if (bar) bar.remove();
  const mine = window._myReactions && window._myReactions[id];
  if (emoji === mine){
    await supabaseClient.from('message_reactions').delete()
      .eq('message_id', id).eq('member_id', currentMember.id);
  } else {
    const { error } = await supabaseClient.from('message_reactions').upsert(
      { message_id: id, member_id: currentMember.id, emoji: emoji },
      { onConflict: 'message_id,member_id' }
    );
    if (error){ alert('Reaction failed: ' + error.message); return; }
  }
  loadChatMessages();
};

async function sendChat(){
  const input = document.getElementById('chat-input');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  const replyTo = window.replyingTo ? window.replyingTo.id : null;
  const { error } = await supabaseClient.from('messages').insert({
    sender_id: currentMember.id, recipient_id: chatWith, body: text, reply_to_id: replyTo
  });
  if (error){ alert('Failed: ' + error.message); input.value = text; return; }
  cancelReply();
  loadChatMessages();
}

async function uploadChatMedia(file, mediaType){
  const msg = document.getElementById('chat-message');
  msg.textContent = 'Sending...';
  msg.className = 'message';
  const ext = (file.name || 'voice.webm').split('.').pop();
  const path = currentMember.id + '-' + Date.now() + '.' + ext;
  const { error: uploadError } = await supabaseClient.storage
    .from('chat-media').upload(path, file);
  if (uploadError){
    msg.textContent = 'Upload failed: ' + uploadError.message;
    msg.className = 'message error';
    return;
  }
  const url = supabaseClient.storage.from('chat-media')
    .getPublicUrl(path).data.publicUrl;
  const { error } = await supabaseClient.from('messages').insert({
    sender_id: currentMember.id,
    recipient_id: chatWith,
    body: null,
    media_url: url,
    media_type: mediaType
  });
  if (error){
    msg.textContent = 'Failed: ' + error.message;
    msg.className = 'message error';
    return;
  }
  msg.textContent = '';
  loadChatMessages();
}

async function sendChatFile(){
  const input = document.getElementById('chat-file');
  const file = input.files[0];
  if (!file) return;
  const type = file.type.startsWith('image') ? 'image'
    : file.type.startsWith('audio') ? 'audio' : 'video';
  await uploadChatMedia(file, type);
  input.value = '';
}

async function toggleVoice(){
  const button = document.getElementById('voice-button');
  if (voiceRecorder && voiceRecorder.state === 'recording'){
    voiceRecorder.stop();
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({audio:true});
    voiceChunks = [];
    voiceRecorder = new MediaRecorder(stream);
    voiceRecorder.ondataavailable = function(e){
      if (e.data.size > 0) voiceChunks.push(e.data);
    };
    voiceRecorder.onstop = async function(){
      stream.getTracks().forEach(function(t){ t.stop(); });
      button.style.background = 'var(--mid)';
      const blob = new Blob(voiceChunks, {type:'audio/webm'});
      const file = new File([blob], 'voice-' + Date.now() + '.webm',
        {type:'audio/webm'});
      await uploadChatMedia(file, 'audio');
    };
    voiceRecorder.start();
    button.style.background = 'var(--red)';
    const msg = document.getElementById('chat-message');
    msg.textContent = 'Recording... tap the microphone again to send.';
    msg.className = 'message';
  } catch (e) {
    alert('Microphone access was denied.');
  }
}
/* ---------- Dashboard rings ---------- */
function ringCard(percent, label, sub){
  const r = 52;
  const c = 2 * Math.PI * r;
  const filled = c * Math.min(percent, 100) / 100;
  return '<div class="ring-card"><div class="ring-wrap">' +
    '<svg width="120" height="120" viewBox="0 0 120 120">' +
    '<circle class="ring-bg" cx="60" cy="60" r="' + r + '"></circle>' +
    '<circle class="ring-fg" cx="60" cy="60" r="' + r + '" ' +
    'stroke-dasharray="' + filled + ' ' + c + '"></circle></svg>' +
    '<div class="ring-num">' + percent + '%</div></div>' +
    '<div class="ring-lbl">' + label + '</div>' +
    '<div class="ring-sub">' + sub + '</div></div>';
}
async function loadRings(){
  const box = document.getElementById('rings');
  if (!box || !currentMember) return;
  const today = new Date(); today.setHours(0,0,0,0);
  let totalSessions = 0;
  for (let d = new Date(YEAR_START); d <= today; d.setDate(d.getDate() + 1)){
    totalSessions += sessionsOn(d).length;
  }
  const { count } = await supabaseClient.from('attendance')
    .select('id', {count:'exact', head:true})
    .eq('member_id', currentMember.id)
    .eq('approval_status','approved');
  const attended = count || 0;
  const percent = totalSessions
    ? Math.round(attended / totalSessions * 100) : 0;
  const sub = totalSessions
    ? attended + ' of ' + totalSessions + ' meetings'
    : 'Meetings begin 10 January 2027';
     const { data: subs } = await supabaseClient
    .from('assignment_submissions')
    .select('score, assignments(total_score)')
    .eq('member_id', currentMember.id)
    .not('score', 'is', null);
  let bestPercent = 0;
  let bestSub = 'No scores yet';
  (subs || []).forEach(s => {
    const total = s.assignments && s.assignments.total_score;
    if (!total) return;
    const p = Math.round((s.score / total) * 100);
    if (p >= bestPercent) {
      bestPercent = p;
      bestSub = s.score + ' of ' + total;
    }
  });
  box.innerHTML =
    ringCard(percent, 'My Attendance', sub) +
        ringCard(bestPercent, 'Best Classroom Score', bestSub);
}
/* Rich text editor for Constitution */
(function(){
  function setupEditor(textarea){
    if (textarea.dataset.richDone) return;
    textarea.dataset.richDone = '1';

    const toolbar = document.createElement('div');
    toolbar.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin:6px 0';
    toolbar.innerHTML =
      '<button type="button" data-cmd="bold"><b>B</b></button>' +
      '<button type="button" data-cmd="italic"><i>I</i></button>' +
      '<button type="button" data-cmd="underline"><u>U</u></button>' +
      '<button type="button" data-cmd="formatBlock" data-val="h3">Heading</button>' +
      '<button type="button" data-cmd="formatBlock" data-val="p">Normal</button>' +
      '<button type="button" data-cmd="insertUnorderedList">• List</button>' +
      '<button type="button" data-cmd="insertOrderedList">1. List</button>' +
      '<button type="button" data-cmd="formatBlock" data-val="blockquote">Quote</button>';
    toolbar.querySelectorAll('button').forEach(function(btn){
      btn.style.cssText = 'background:#172943;color:#fff;border:1px solid #2a3f6b;border-radius:8px;padding:8px 12px;font-size:15px';
      btn.onmousedown = function(e){ e.preventDefault(); };
      btn.onclick = function(){
        document.execCommand(btn.dataset.cmd, false, btn.dataset.val || null);
        editor.focus();
        sync();
      };
    });

    const editor = document.createElement('div');
    editor.contentEditable = 'true';
    editor.innerHTML = textarea.value || '';
    editor.style.cssText = 'background:#13233f;border:1px solid #2a3f6b;border-radius:12px;padding:14px;min-height:140px;color:#fff;line-height:1.6';

    function sync(){ textarea.value = editor.innerHTML; }
    editor.oninput = sync;
    editor.onblur = sync;

    textarea.parentNode.insertBefore(toolbar, textarea);
    textarea.parentNode.insertBefore(editor, textarea);
    textarea.style.display = 'none';
  }

  function showFormatted(){
    document.querySelectorAll('div,p').forEach(function(el){
      if (el.dataset.richShown || el.children.length) return;
      const text = el.textContent || '';
      if (/<(b|i|u|strong|em|h3|ul|ol|li|blockquote|br|p)[ >]/.test(text)){
        el.dataset.richShown = '1';
        el.innerHTML = text;
      }
    });
  }

  function scan(){
    document.querySelectorAll('textarea[placeholder="Write here..."]').forEach(setupEditor);
    showFormatted();
  }
  scan();
  new MutationObserver(scan).observe(document.body, {childList:true, subtree:true});
})();
/* Markdown shortcuts, slash menu, inline image */
(function(){
  function addExtras(editor){
    if (editor.dataset.extrasDone) return;
    editor.dataset.extrasDone = '1';

    const imgBtn = document.createElement('button');
    imgBtn.type = 'button';
    imgBtn.textContent = '🖼 Image';
    imgBtn.style.cssText = 'background:#172943;color:#fff;border:1px solid #2a3f6b;border-radius:8px;padding:8px 12px;font-size:15px;margin:6px 0';
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.style.display = 'none';
    imgBtn.onclick = function(){ fileInput.click(); };
    fileInput.onchange = function(){
      const file = fileInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function(){
        editor.focus();
        document.execCommand('insertImage', false, reader.result);
        editor.dispatchEvent(new Event('input'));
      };
      reader.readAsDataURL(file);
    };
    editor.parentNode.insertBefore(imgBtn, editor);
    editor.parentNode.insertBefore(fileInput, editor);

    const menu = document.createElement('div');
    menu.style.cssText = 'display:none;background:#172943;border-radius:12px;padding:8px;margin:6px 0';
    menu.innerHTML =
      '<div data-f="h3" style="padding:10px">Heading</div>' +
      '<div data-f="p" style="padding:10px">Normal text</div>' +
      '<div data-f="blockquote" style="padding:10px">Quote</div>' +
      '<div data-c="insertUnorderedList" style="padding:10px">• Bullet list</div>' +
      '<div data-c="insertOrderedList" style="padding:10px">1. Number list</div>';
    editor.parentNode.insertBefore(menu, editor);
    menu.querySelectorAll('div').forEach(function(item){
      item.onclick = function(){
        editor.innerHTML = editor.innerHTML.replace(/\/$/, '');
        editor.focus();
        if (item.dataset.f) document.execCommand('formatBlock', false, item.dataset.f);
        if (item.dataset.c) document.execCommand(item.dataset.c, false, null);
        menu.style.display = 'none';
        editor.dispatchEvent(new Event('input'));
      };
    });

    editor.addEventListener('input', function(){
      const text = editor.innerText || '';
      menu.style.display = text.endsWith('/') ? 'block' : 'none';

      let html = editor.innerHTML;
      const bold = html.match(/\*\*([^*]+)\*\*$/);
      const italic = html.match(/(^|[^*])\*([^*]+)\*$/);
      if (bold){
        editor.innerHTML = html.replace(/\*\*([^*]+)\*\*$/, '<b>$1</b>&nbsp;');
        placeCursorEnd(editor);
      } else if (italic){
        editor.innerHTML = html.replace(/\*([^*]+)\*$/, '<i>$1</i>&nbsp;');
        placeCursorEnd(editor);
      }
    });
  }

  function placeCursorEnd(el){
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    el.dispatchEvent(new Event('input'));
  }

  function scan(){
    document.querySelectorAll('div[contenteditable="true"]').forEach(addExtras);
  }
  scan();
  new MutationObserver(scan).observe(document.body, {childList:true, subtree:true});
})();
/* Fix quote + edit prompt */
(function(){
  const style = document.createElement('style');
  style.textContent =
    'blockquote{border-left:4px solid var(--light-gold,#d4af37);margin:10px 0;padding:6px 12px;font-style:italic;color:#c9d6f2;background:rgba(255,255,255,.04);border-radius:0 8px 8px 0}' +
    'div[contenteditable="true"] img{max-width:100%;border-radius:12px}';
  document.head.appendChild(style);

  document.addEventListener('click', function(e){
    const btn = e.target.closest('[data-val="blockquote"],[data-f="blockquote"]');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    const editor = document.querySelector('div[contenteditable="true"]');
    if (!editor) return;
    editor.focus();
    const selected = window.getSelection().toString();
    document.execCommand('insertHTML', false,
      '<blockquote>' + (selected || 'Quote here') + '</blockquote><p><br></p>');
    editor.dispatchEvent(new Event('input'));
  }, true);

  const oldPrompt = window.prompt;
  window.prompt = function(message, defaultValue){
    if (typeof defaultValue === 'string' && /<(b|i|u|div|br|p|h3|blockquote|img)[ >]/.test(defaultValue)){
      const temp = document.createElement('div');
      temp.innerHTML = defaultValue
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/div>/gi, '\n')
        .replace(/<\/p>/gi, '\n');
      const plain = temp.innerText.trim();
      const result = oldPrompt.call(window, message, plain);
      if (result === null) return null;
      if (result.trim() === plain) return defaultValue;
      return result.replace(/&/g,'&amp;').replace(/</g,'&lt;')
        .replace(/\n/g, '<br>');
    }
    return oldPrompt.call(window, message, defaultValue);
  };
})();
/* Edit opens in the editor */
(function(){
  let editBtn = null;
  let answers = null;

  const oldPrompt = window.prompt;
  window.prompt = function(message, defaultValue){
    if (answers && answers.length) return answers.shift();
    return oldPrompt.call(window, message, defaultValue);
  };

  document.addEventListener('click', function(e){
    const btn = e.target.closest('button');
    if (!btn) return;
    const label = btn.textContent.trim().toUpperCase();

    if (label === 'EDIT' && !answers){
      e.preventDefault();
      e.stopPropagation();
      editBtn = btn;

      let card = btn;
      for (let i = 0; i < 6 && card.parentElement; i++){
        card = card.parentElement;
        if ((card.innerText || '').length > 80) break;
      }
      const titleEl = card.querySelector('h1,h2,h3,h4,strong,b');
      const title = titleEl ? titleEl.innerText.trim() : '';
      let body = card.innerHTML
        .replace(/<button[\s\S]*?<\/button>/gi, '');
      if (titleEl) body = body.replace(titleEl.outerHTML, '');

      const titleInput = document.querySelector('input[placeholder="Title"]');
      const editor = document.querySelector('div[contenteditable="true"]');
      const postBtn = Array.from(document.querySelectorAll('button'))
        .find(b => b.textContent.trim().toUpperCase() === 'POST');

      if (titleInput) titleInput.value = title;
      if (editor){
        editor.innerHTML = body;
        editor.dispatchEvent(new Event('input'));
      }
      if (postBtn) postBtn.textContent = 'SAVE EDIT';
      window.scrollTo({top:0, behavior:'smooth'});
      return;
    }

    if (label === 'SAVE EDIT' && editBtn){
      e.preventDefault();
      e.stopPropagation();
      const titleInput = document.querySelector('input[placeholder="Title"]');
      const editor = document.querySelector('div[contenteditable="true"]');
      answers = [
        titleInput ? titleInput.value : '',
        editor ? editor.innerHTML : ''
      ];
      btn.textContent = 'POST';
      const target = editBtn;
      editBtn = null;
      target.click();
      setTimeout(function(){ answers = null; }, 500);
    }
  }, true);
})();
/* Fix shortcuts inside edited posts */
(function(){
  document.addEventListener('input', function(e){
    const editor = e.target.closest('div[contenteditable="true"]');
    if (!editor) return;
    const sel = window.getSelection();
    if (!sel.rangeCount) return;
    const node = sel.anchorNode;
    if (!node || node.nodeType !== 3) return;

    const text = node.textContent.slice(0, sel.anchorOffset);
    let match = text.match(/\*\*([^*]+)\*\*$/);
    let tag = 'b';
    if (!match){
      match = text.match(/(^|[^*])\*([^*]+)\*$/);
      tag = 'i';
      if (match) match = [match[0].slice(match[1].length), match[2]];
    }
    if (!match) return;

    const start = sel.anchorOffset - match[0].length;
    const range = document.createRange();
    range.setStart(node, start);
    range.setEnd(node, sel.anchorOffset);
    range.deleteContents();

    const el = document.createElement(tag);
    el.textContent = match[1];
    range.insertNode(el);

    const space = document.createTextNode('\u00A0');
    el.after(space);
    const newRange = document.createRange();
    newRange.setStartAfter(space);
    newRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(newRange);
    editor.dispatchEvent(new Event('input'));
  }, true);
})();
