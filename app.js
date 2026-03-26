// ============================================================
// Universal Health QR — Main Application
// ============================================================
const APP = { state: {} };

// Restore session from localStorage
(function restoreSession() {
  try {
    const saved = localStorage.getItem('uhqr_patient');
    if (saved) APP.state.patient = JSON.parse(saved);
    const doc = localStorage.getItem('uhqr_doctor');
    if (doc) APP.state.doctor = JSON.parse(doc);
    const adm = localStorage.getItem('uhqr_admin');
    if (adm) APP.state.admin = JSON.parse(adm);
  } catch(e) {}
})();

function saveSession(key, data) {
  try { localStorage.setItem(key, JSON.stringify(data)); } catch(e) {}
}
function clearSession(key) {
  try { localStorage.removeItem(key); } catch(e) {}
}

// Toast
function showToast(msg, type = 'info') {
  const c = document.getElementById('toast-container');
  const t = document.createElement('div');
  t.className = `toast ${type}`;  t.textContent = msg;
  c.appendChild(t);  setTimeout(() => t.remove(), 4000);
}

// API helper
async function api(url, opts = {}) {
  try {
    const r = await fetch(url, {
      headers: opts.body instanceof FormData ? {} : { 'Content-Type': 'application/json' },
      ...opts,
      body: opts.body instanceof FormData ? opts.body : (opts.body ? JSON.stringify(opts.body) : undefined)
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || 'Request failed');
    return data;
  } catch (e) { showToast(e.message, 'error'); throw e; }
}

// Router
function navigate(hash) { window.location.hash = hash; }
function getRoute() {
  const h = window.location.hash.slice(1) || '/';
  return { path: h, parts: h.split('/').filter(Boolean) };
}

window.addEventListener('hashchange', render);
window.addEventListener('DOMContentLoaded', render);

function render() {
  const { path, parts } = getRoute();
  const app = document.getElementById('app');
  app.innerHTML = '';
  if (path === '/' || path === '') renderLanding(app);
  else if (path === '/register') renderRegistration(app);
  else if (path === '/patient-login') renderPatientLogin(app);
  else if (path === '/patient-dashboard') renderPatientDashboard(app);
  else if (path === '/doctor-login') renderDoctorAuth(app);
  else if (path === '/doctor-dashboard') renderDoctorDashboard(app);
  else if (path === '/scan') renderScanner(app);
  else if (parts[0] === 'patient' && parts[1]) renderPatientAccess(app, parts[1]);
  else if (path === '/admin-login') renderAdminAuth(app);
  else if (path === '/admin') renderAdminPanel(app);
  else if (path === '/add-prescription') renderAddPrescription(app);
  else renderLanding(app);
  window.scrollTo(0, 0);
}

function icon(name, cls='') { return `<span class="material-symbols-outlined ${cls}">${name}</span>`; }

function navbar(activeLinks = []) {
  return `<nav class="navbar"><div class="navbar-inner">
    <a href="#/" class="navbar-brand"><div class="brand-icon">${icon('qr_code_2')}</div>Universal Health QR</a>
    <div class="navbar-links">
      <a href="#/">${icon('home')} Home</a>
      <a href="#/register">${icon('person_add')} Register</a>
      <a href="#/scan">${icon('qr_code_scanner')} Scan QR</a>
    </div>
  </div></nav>`;
}

function fmtDate(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

// ============================================================
// LANDING PAGE
// ============================================================
function renderLanding(app) {
  app.innerHTML = `${navbar()}
  <div class="page-enter">
    <section class="hero"><div class="container">
      <div class="hero-content">
        <h1>Your Health Identity, Always With You</h1>
        <p>A secure, digital QR identity for your medical history. Access emergency data instantly and clinical records with a single OTP.</p>
        <div class="hero-buttons">
          <button class="btn btn-primary btn-lg" onclick="handlePatientClick()">${icon('person')} I'm a Patient</button>
          <a href="#/doctor-login" class="btn btn-outline btn-lg">${icon('stethoscope')} I'm a Doctor</a>
        </div>
      </div>
    </div></section>
    <section class="section" style="background:var(--surface-container-low)"><div class="container">
      <h2 class="section-title text-center">How it Works</h2>
      <p class="section-subtitle text-center">Three simple steps to bridge emergency care and your medical history.</p>
      <div class="steps-grid">
        <div class="step-card"><span class="step-number">1</span><div class="step-icon">${icon('app_registration')}</div><h3>Register</h3><p>Fill out your medical profile to get your unique QR card.</p></div>
        <div class="step-card"><span class="step-number">2</span><div class="step-icon">${icon('qr_code_2')}</div><h3>Carry</h3><p>Keep your digital QR on your phone or carry a printed card.</p></div>
        <div class="step-card"><span class="step-number">3</span><div class="step-icon">${icon('verified_user')}</div><h3>Access</h3><p>Doctors scan for instant emergency info. Full history requires OTP.</p></div>
      </div>
    </div></section>
    <section class="section"><div class="container">
      <h2 class="section-title text-center">Built for Safety</h2>
      <p class="section-subtitle text-center">Security and speed when it matters most.</p>
      <div class="features-grid">
        <div class="feature-card"><div class="feature-icon emergency">${icon('emergency')}</div><h3>Emergency Data at Speed</h3><p>Blood group, conditions, and allergies instantly accessible to first responders.</p></div>
        <div class="feature-card"><div class="feature-icon security">${icon('encrypted')}</div><h3>OTP-Protected Records</h3><p>Clinical data locked behind patient-approved OTP verification.</p></div>
        <div class="feature-card"><div class="feature-icon universal">${icon('language')}</div><h3>Universal Access</h3><p>Works across hospitals, clinics, and emergency services.</p></div>
      </div>
    </div></section>
    <section class="section" style="background:var(--surface-container-low)"><div class="container text-center">
      <h2 class="section-title">Ready to Get Started?</h2>
      <p class="section-subtitle">Create your Health QR in under 2 minutes.</p>
      <div style="display:flex;gap:1rem;justify-content:center;flex-wrap:wrap">
        <a href="#/register" class="btn btn-primary btn-lg">${icon('person_add')} Register as Patient</a>
        <a href="#/doctor-login" class="btn btn-secondary btn-lg">${icon('stethoscope')} Doctor Portal</a>
        <a href="#/admin-login" class="btn btn-outline btn-lg">${icon('admin_panel_settings')} Admin Panel</a>
      </div>
    </div></section>
    <footer class="footer"><div class="container">
      <div class="footer-content">
        <div class="footer-brand"><h3>${icon('qr_code_2')} Universal Health QR</h3><p>Secure. Clinical. Universal.</p></div>
        <div class="footer-links"><a href="#">Privacy Policy</a><a href="#">Terms of Service</a><a href="#">HIPAA Compliance</a></div>
      </div>
      <div class="footer-bottom">© 2026 Universal Health QR. All rights reserved.</div>
    </div></footer>
  </div>`;
}

// Session-aware patient redirect
function handlePatientClick() {
  if (APP.state.patient) {
    navigate('/patient-dashboard');
  } else {
    navigate('/patient-login');
  }
}

// ============================================================
// PATIENT REGISTRATION (with email + password)
// ============================================================
const ALLERGIES = ['NSAIDs','Penicillin','Latex','Sulfa Drugs','Aspirin','Ibuprofen','Codeine','Morphine'];
const CONDITIONS = ['Asthma','Diabetes','Epilepsy','Hypertension','Heart Disease','Thyroid','Arthritis','COPD'];

function renderRegistration(app) {
  app.innerHTML = `${navbar()}
  <div class="page-enter container" style="padding-top:2rem;padding-bottom:3rem">
    <div class="form-container" id="reg-form-wrap">
      <h1 style="font-size:1.75rem;margin-bottom:0.25rem">${icon('person_add')} Patient Registration</h1>
      <p class="text-muted mb-4">Create your Universal Health QR profile.</p>
      <form id="reg-form">
        <div class="form-section">
          <div class="form-section-title"><div class="icon">${icon('badge')}</div> Personal Identity</div>
          <div class="photo-upload">
            <div class="photo-preview" id="photo-preview">${icon('photo_camera')}</div>
            <div><label class="btn btn-outline btn-sm" for="photo-input">${icon('upload')} Upload Photo</label>
            <input type="file" id="photo-input" accept="image/*" hidden><p class="text-muted" style="font-size:0.8rem;margin-top:0.5rem">JPG or PNG. Max 5MB.</p></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label class="form-label">Full Name *</label><input class="form-input" name="name" required placeholder="John Doe"></div>
            <div class="form-group"><label class="form-label">Date of Birth *</label><input class="form-input" name="dob" type="date" required></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label class="form-label">Gender</label>
              <select class="form-select" name="gender"><option value="">Select</option><option>Male</option><option>Female</option><option>Other</option></select></div>
            <div class="form-group"><label class="form-label">Phone Number *</label><input class="form-input" name="phone" type="tel" required placeholder="+91 98765 43210"></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label class="form-label">Email *</label><input class="form-input" name="email" type="email" required placeholder="patient@example.com"></div>
            <div class="form-group"><label class="form-label">Blood Group *</label>
              <select class="form-select" name="blood_group" required><option value="">Select</option>
              ${['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(b=>`<option>${b}</option>`).join('')}</select></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label class="form-label">Password *</label><input class="form-input" name="password" type="password" required placeholder="Min 6 characters" minlength="6"></div>
            <div class="form-group"><label class="form-label">Address</label><input class="form-input" name="address" placeholder="Your address"></div>
          </div>
        </div>
        <div class="form-section">
          <div class="form-section-title"><div class="icon" style="background:var(--tertiary-light);color:var(--tertiary)">${icon('contact_phone')}</div> Emergency Contact</div>
          <div class="form-row">
            <div class="form-group"><label class="form-label">Contact Name</label><input class="form-input" name="emergency_contact_name" placeholder="Jane Doe"></div>
            <div class="form-group"><label class="form-label">Relationship</label>
              <select class="form-select" name="emergency_contact_relationship"><option>Spouse</option><option>Parent</option><option>Sibling</option><option>Child</option><option>Friend</option><option>Other</option></select></div>
          </div>
          <div class="form-group"><label class="form-label">Contact Phone</label><input class="form-input" name="emergency_contact_phone" type="tel" placeholder="+91 98765 43210"></div>
        </div>
        <div class="form-section">
          <div class="form-section-title"><div class="icon" style="background:var(--tertiary-light);color:var(--tertiary)">${icon('medical_information')}</div> Medical Record</div>
          <label class="form-label">Allergies</label>
          <div class="checkbox-grid mb-3">${ALLERGIES.map(a=>`<label class="checkbox-item"><input type="checkbox" name="allergies" value="${a}"><span>${a}</span></label>`).join('')}</div>
          <label class="form-label">Chronic Conditions</label>
          <div class="checkbox-grid mb-3">${CONDITIONS.map(c=>`<label class="checkbox-item"><input type="checkbox" name="chronic_conditions" value="${c}"><span>${c}</span></label>`).join('')}</div>
          <div class="form-row">
            <div class="form-group"><label class="form-label">Immunization Status</label>
              <select class="form-select" name="immunization_status"><option>Up to Date</option><option>Partially Vaccinated</option><option>Not Updated</option></select></div>
            <div class="form-group"><label class="form-label">Organ Donor</label>
              <select class="form-select" name="organ_donor_status"><option>No</option><option>Yes</option></select></div>
          </div>
        </div>
        <button type="submit" class="btn btn-primary btn-lg btn-block">${icon('qr_code_2')} Generate Health QR Card</button>
      </form>
    </div>
    <div id="qr-result" class="hidden"></div>
  </div>`;

  document.getElementById('photo-input').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = ev => document.getElementById('photo-preview').innerHTML = `<img src="${ev.target.result}">`;
    r.readAsDataURL(f);
  };
  document.querySelectorAll('.checkbox-item input').forEach(cb => {
    cb.onchange = () => cb.closest('.checkbox-item').classList.toggle('checked', cb.checked);
  });

  document.getElementById('reg-form').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const photoFile = document.getElementById('photo-input').files[0];
    if (photoFile) fd.set('photo', photoFile);
    const allergies = [...document.querySelectorAll('input[name="allergies"]:checked')].map(c=>c.value);
    const conditions = [...document.querySelectorAll('input[name="chronic_conditions"]:checked')].map(c=>c.value);
    fd.delete('allergies'); fd.delete('chronic_conditions');
    allergies.forEach(a => fd.append('allergies', a));
    conditions.forEach(c => fd.append('chronic_conditions', c));
    try {
      const data = await fetch('/api/patients/register', { method: 'POST', body: fd }).then(r=>r.json());
      if (data.error) { showToast(data.error, 'error'); return; }
      showToast('Registration successful!', 'success');
      document.getElementById('reg-form-wrap').classList.add('hidden');
      document.getElementById('qr-result').classList.remove('hidden');
      document.getElementById('qr-result').innerHTML = `
        <div class="qr-result">
          <div style="width:4rem;height:4rem;border-radius:50%;background:var(--success-light);color:var(--success);display:flex;align-items:center;justify-content:center;margin:0 auto 1rem;font-size:2rem">${icon('check_circle')}</div>
          <h2>Registration Successful!</h2>
          <p class="text-muted mb-3">Your universal medical identity has been created.</p>
          <div class="qr-image"><img src="${data.patient.qr_code_url}" alt="QR Code" id="qr-img"></div>
          <div class="patient-hash">${icon('fingerprint')} ${data.patient.id}</div>
          <p style="margin-bottom:1.5rem"><strong>${data.patient.name}</strong> · ${data.patient.blood_group} · ${data.patient.phone}</p>
          <div class="qr-actions">
            <button class="btn btn-primary" onclick="downloadQR()">${icon('download')} Download QR</button>
            <button class="btn btn-secondary" onclick="window.print()">${icon('print')} Print Card</button>
            <a href="#/patient-login" class="btn btn-outline">${icon('login')} Go to Login</a>
          </div>
        </div>`;
    } catch(err) {}
  };
}

function downloadQR() {
  const img = document.getElementById('qr-img');
  if (!img) return;
  const a = document.createElement('a'); a.href = img.src; a.download = 'health-qr-card.png'; a.click();
}

// ============================================================
// PATIENT LOGIN (Email + Password)
// ============================================================
function renderPatientLogin(app) {
  app.innerHTML = `${navbar()}
  <div class="page-enter">
    <div class="login-card">
      <div style="text-align:center;margin-bottom:1.5rem">
        <div style="width:3.5rem;height:3.5rem;border-radius:50%;background:var(--primary-light);color:var(--primary);display:flex;align-items:center;justify-content:center;margin:0 auto 1rem;font-size:1.75rem">${icon('person')}</div>
        <h2>Patient Login</h2><p>Enter your registered email and password</p>
      </div>
      <div class="form-group"><label class="form-label">Email</label><input class="form-input" id="login-email" type="email" placeholder="patient@example.com"></div>
      <div class="form-group"><label class="form-label">Password</label><input class="form-input" id="login-pass" type="password" placeholder="Your password"></div>
      <button class="btn btn-primary btn-block mb-2" id="login-btn">${icon('login')} Login</button>
      <p class="text-center text-muted" style="font-size:0.875rem">New patient? <a href="#/register">Register here</a></p>
    </div>
  </div>`;

  document.getElementById('login-btn').onclick = async () => {
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-pass').value;
    if (!email || !password) { showToast('Enter email and password', 'error'); return; }
    try {
      const data = await api('/api/patients/login-password', { method: 'POST', body: { email, password } });
      APP.state.patient = data.patient;
      saveSession('uhqr_patient', data.patient);
      showToast('Login successful!', 'success');
      navigate('/patient-dashboard');
    } catch(e) {}
  };

  // Allow Enter key
  document.getElementById('login-pass').onkeydown = e => { if (e.key === 'Enter') document.getElementById('login-btn').click(); };
}

// ============================================================
// PATIENT DASHBOARD — Tab-based layout matching reference
// ============================================================
function renderPatientDashboard(app) {
  const p = APP.state.patient;
  if (!p) { navigate('/patient-login'); return; }
  const mh = p.medical_history || {};
  const ec = (p.emergency_contacts || [])[0] || {};
  const ins = p.insurance || {};

  app.innerHTML = `${navbar()}
  <div class="page-enter container" style="padding:2rem 0 3rem">
    <!-- Header -->
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1.5rem;flex-wrap:wrap;gap:1rem">
      <div><h1 style="font-size:1.75rem">Patient Dashboard</h1><p class="text-muted">Manage your health profile and QR card</p></div>
      <button class="btn btn-outline btn-sm" onclick="APP.state.patient=null;clearSession('uhqr_patient');navigate('/')">${icon('logout')} Logout</button>
    </div>

    <!-- Hero QR Card -->
    <div class="dash-hero-card">
      <div class="dash-hero-qr">
        <div class="qr-card-mini">
          <img src="${p.qr_code_url}" alt="QR" class="qr-mini-img">
          <p class="qr-mini-id">${p.id}</p>
          <p class="qr-mini-name">${p.name}</p>
          <div style="display:flex;gap:0.5rem;justify-content:center;margin-top:0.75rem">
            <button class="btn btn-outline btn-sm" onclick="downloadQRDash()">${icon('download')} Download</button>
            <button class="btn btn-outline btn-sm" onclick="shareQR()">${icon('share')} Share</button>
          </div>
        </div>
      </div>
      <div class="dash-hero-info">
        <p style="display:flex;align-items:center;gap:0.5rem;font-size:0.875rem;opacity:0.9">${icon('qr_code_2')} Health QR Card</p>
        <h2 style="font-size:1.75rem;margin:0.5rem 0">${p.name}</h2>
        <p style="font-size:0.95rem;opacity:0.85;margin-bottom:0.75rem">UHID-${p.id}</p>
        <span class="badge" style="background:rgba(255,255,255,0.2);color:#fff;font-size:0.95rem;padding:0.4rem 1rem">${icon('bloodtype')} ${p.blood_group}</span>
      </div>
    </div>

    <!-- Tab Navigation -->
    <div class="dash-tabs" id="dash-tabs">
      <button class="dash-tab active" data-tab="profile">${icon('person')} Profile</button>
      <button class="dash-tab" data-tab="appointments">${icon('calendar_month')} Appointments</button>
      <button class="dash-tab" data-tab="medical">${icon('vital_signs')} Medical</button>
      <button class="dash-tab" data-tab="emergency">${icon('contact_phone')} Emergency</button>
      <button class="dash-tab" data-tab="insurance">${icon('shield')} Insurance</button>
      <button class="dash-tab" data-tab="ai">${icon('smart_toy')} AI Assistant</button>
    </div>

    <!-- Tab Content -->
    <div id="dash-tab-content"></div>
  </div>`;

  const showTab = tabId => {
    document.querySelectorAll('.dash-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
    const c = document.getElementById('dash-tab-content');
    if (tabId === 'profile') c.innerHTML = tabProfile(p);
    else if (tabId === 'appointments') { c.innerHTML = tabAppointments(); loadNearbyDoctors(); }
    else if (tabId === 'medical') c.innerHTML = tabMedical(mh);
    else if (tabId === 'emergency') c.innerHTML = tabEmergency(ec);
    else if (tabId === 'insurance') c.innerHTML = tabInsurance(ins, p);
    else if (tabId === 'ai') c.innerHTML = tabAI();
    bindSaveHandlers();
  };

  document.querySelectorAll('.dash-tab').forEach(btn => { btn.onclick = () => showTab(btn.dataset.tab); });
  showTab('profile');
}

function downloadQRDash() {
  const p = APP.state.patient;
  if (!p || !p.qr_code_url) return;
  const a = document.createElement('a'); a.href = p.qr_code_url; a.download = 'health-qr-card.png'; a.click();
}
function shareQR() {
  const p = APP.state.patient;
  if (navigator.share) {
    navigator.share({ title: 'My Health QR', text: `UHID: ${p.id}`, url: window.location.origin + `/#/patient/${p.id}` });
  } else {
    navigator.clipboard.writeText(window.location.origin + `/#/patient/${p.id}`);
    showToast('Link copied to clipboard!', 'success');
  }
}

function tabProfile(p) {
  return `<div class="card" style="padding:2rem">
    <h3 style="margin-bottom:1.5rem;display:flex;align-items:center;gap:0.5rem">${icon('person')} Personal Information</h3>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Full Name *</label><input class="form-input" id="pf-name" value="${p.name||''}"></div>
      <div class="form-group"><label class="form-label">Date of Birth</label><input class="form-input" id="pf-dob" type="date" value="${p.dob||''}"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Gender</label>
        <select class="form-select" id="pf-gender"><option value="">Select</option>${['Male','Female','Other'].map(g=>`<option ${p.gender===g?'selected':''}>${g}</option>`).join('')}</select></div>
      <div class="form-group"><label class="form-label">Phone Number *</label><input class="form-input" id="pf-phone" value="${p.phone||''}"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Email</label><input class="form-input" id="pf-email" value="${p.email||''}"></div>
      <div class="form-group"><label class="form-label">Blood Group *</label>
        <select class="form-select" id="pf-blood">${['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(b=>`<option ${p.blood_group===b?'selected':''}>${b}</option>`).join('')}</select></div>
    </div>
    <div class="form-group"><label class="form-label">Address</label><input class="form-input" id="pf-address" value="${p.address||''}"></div>
    <button class="btn btn-primary mt-2" id="save-profile-btn">${icon('save')} Save Changes</button>
  </div>`;
}

function tabMedical(mh) {
  return `<div class="card mb-3" style="padding:2rem">
    <h3 style="margin-bottom:1rem;display:flex;align-items:center;gap:0.5rem">${icon('warning','text-tertiary')} Allergies</h3>
    <div style="display:flex;flex-wrap:wrap;gap:0.5rem">${(mh.allergies||[]).length ? mh.allergies.map(a=>`<span class="badge badge-allergy">${icon('report')} ${a}</span>`).join('') : '<p class="text-muted" style="font-style:italic">No allergies added</p>'}</div>
  </div>
  <div class="card mb-3" style="padding:2rem">
    <h3 style="margin-bottom:1rem;display:flex;align-items:center;gap:0.5rem">${icon('vital_signs')} Chronic Conditions</h3>
    <div style="display:flex;flex-wrap:wrap;gap:0.5rem">${(mh.chronic_conditions||[]).length ? mh.chronic_conditions.map(c=>`<span class="badge badge-condition">${c}</span>`).join('') : '<p class="text-muted" style="font-style:italic">No conditions added</p>'}</div>
  </div>
  <div class="card" style="padding:2rem">
    <h3 style="margin-bottom:1rem;display:flex;align-items:center;gap:0.5rem">${icon('vaccines')} Immunizations</h3>
    <span class="badge ${mh.immunization_status==='Up to Date'?'badge-success':'badge-info'}">${mh.immunization_status || 'No immunizations added'}</span>
    <p class="text-muted mt-2" style="font-size:0.875rem">Organ donor: ${mh.organ_donor_status||'No'}</p>
  </div>`;
}

function tabEmergency(ec) {
  return `<div class="card" style="padding:2rem">
    <h3 style="margin-bottom:1.5rem;display:flex;align-items:center;gap:0.5rem">${icon('contact_phone')} Emergency Contact</h3>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Contact Name</label><input class="form-input" id="ec-name" value="${ec.name||''}"></div>
      <div class="form-group"><label class="form-label">Relationship</label>
        <select class="form-select" id="ec-rel">${['Spouse','Parent','Sibling','Child','Friend','Other'].map(r=>`<option ${ec.relationship===r?'selected':''}>${r}</option>`).join('')}</select></div>
    </div>
    <div class="form-group"><label class="form-label">Phone</label><input class="form-input" id="ec-phone" value="${ec.phone||''}"></div>
    <button class="btn btn-primary mt-2" id="save-emergency-btn">${icon('save')} Save Emergency Contact</button>
  </div>`;
}

function tabPrescriptions(rxs) {
  return `<h3 style="margin-bottom:1rem">${icon('medication')} Prescription History</h3>
    ${rxs.length ? rxs.map(rx => `<div class="prescription-card">
      <div class="prescription-header"><div><h4>${rx.doctor_name||'Doctor'}</h4><p class="text-muted" style="font-size:0.8125rem">${rx.hospital||''}</p></div>
      <span class="badge badge-info">${fmtDate(rx.date)}</span></div>
      <ul class="medication-list">${(rx.medications||[]).map(m=>`<li>${m.name||m} ${m.dosage?'— '+m.dosage:''} ${m.frequency?'('+m.frequency+')':''}</li>`).join('')}</ul>
      ${rx.notes?`<p class="text-muted mt-2" style="font-size:0.875rem">${icon('notes')} ${rx.notes}</p>`:''}
      ${rx.lab_report?`<a href="${rx.lab_report}" download class="btn btn-outline btn-sm mt-2">${icon('lab_profile')} Lab Report</a>`:''}
    </div>`).join('') : '<div class="card text-center" style="padding:3rem"><p class="text-muted">No prescriptions yet</p></div>'}`;
}

function tabInsurance(ins, p) {
  return `<div class="card mb-3" style="padding:2rem">
    <h3 style="margin-bottom:1.5rem;display:flex;align-items:center;gap:0.5rem">${icon('shield')} Insurance & Government ID</h3>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Insurance Provider</label><input class="form-input" id="ins-provider" value="${ins.provider||''}" placeholder="e.g., Star Health"></div>
      <div class="form-group"><label class="form-label">Policy Number</label><input class="form-input" id="ins-policy" value="${ins.policy_number||''}" placeholder="Policy number"></div>
    </div>
  </div>
  <div class="card" style="padding:2rem;background:var(--warning-light);border-radius:var(--radius-xl)">
    <div style="display:flex;align-items:center;gap:0.75rem;margin-bottom:1rem">
      <div style="width:2.5rem;height:2.5rem;border-radius:var(--radius-md);background:var(--warning);color:#fff;display:flex;align-items:center;justify-content:center">${icon('shield')}</div>
      <div><strong>ABHA Integration</strong><p class="text-muted" style="font-size:0.8125rem">Ayushman Bharat Health Account</p></div>
    </div>
    <div class="form-group"><label class="form-label">ABHA ID</label><input class="form-input" id="ins-abha" value="${ins.abha_id||p.abha_id||''}" placeholder="XX-XXXX-XXXX-XXXX" style="background:#fff"></div>
    <button class="btn btn-primary mt-2" id="save-insurance-btn">${icon('save')} Save Insurance</button>
  </div>`;
}

function tabSecurity(logs) {
  return `<h3 style="margin-bottom:1rem">${icon('verified_user')} Access & Audit Log</h3>
    <div class="card">${logs.length ? logs.map(l => `<div class="log-entry">
      <div class="log-icon ${l.accessor_type||'doctor'}">${icon(l.accessor_type==='admin'?'admin_panel_settings':'stethoscope')}</div>
      <div class="log-details"><h4>${l.accessor_name||'Unknown'} accessed ${l.layer_accessed||'records'}</h4><p>${l.purpose||''}</p></div>
      <span class="log-time">${fmtDate(l.timestamp)}</span>
    </div>`).join('') : '<p class="text-muted text-center" style="padding:2rem">No access logs yet</p>'}</div>`;
}

function bindSaveHandlers() {
  const profileBtn = document.getElementById('save-profile-btn');
  if (profileBtn) profileBtn.onclick = async () => {
    const p = APP.state.patient;
    const body = { name: document.getElementById('pf-name').value, dob: document.getElementById('pf-dob').value,
      phone: document.getElementById('pf-phone').value, blood_group: document.getElementById('pf-blood').value,
      gender: document.getElementById('pf-gender').value, address: document.getElementById('pf-address').value,
      email: document.getElementById('pf-email').value,
      allergies: p.medical_history?.allergies||[], chronic_conditions: p.medical_history?.chronic_conditions||[],
      immunization_status: p.medical_history?.immunization_status, organ_donor_status: p.medical_history?.organ_donor_status };
    try {
      await api(`/api/patients/${p.id}`, { method: 'PUT', body });
      Object.assign(p, { name: body.name, dob: body.dob, phone: body.phone, blood_group: body.blood_group, gender: body.gender, address: body.address, email: body.email });
      saveSession('uhqr_patient', p);
      showToast('Profile updated!', 'success');
    } catch(e) {}
  };

  const emergencyBtn = document.getElementById('save-emergency-btn');
  if (emergencyBtn) emergencyBtn.onclick = async () => {
    const p = APP.state.patient;
    try {
      await api(`/api/patients/${p.id}`, { method: 'PUT', body: {
        name: p.name, dob: p.dob, phone: p.phone, blood_group: p.blood_group, gender: p.gender, address: p.address, email: p.email,
        allergies: p.medical_history?.allergies||[], chronic_conditions: p.medical_history?.chronic_conditions||[],
        emergency_contact_name: document.getElementById('ec-name').value,
        emergency_contact_relationship: document.getElementById('ec-rel').value,
        emergency_contact_phone: document.getElementById('ec-phone').value
      }});
      p.emergency_contacts = [{ name: document.getElementById('ec-name').value, relationship: document.getElementById('ec-rel').value, phone: document.getElementById('ec-phone').value }];
      saveSession('uhqr_patient', p);
      showToast('Emergency contact saved!', 'success');
    } catch(e) {}
  };

  const insuranceBtn = document.getElementById('save-insurance-btn');
  if (insuranceBtn) insuranceBtn.onclick = async () => {
    const p = APP.state.patient;
    try {
      await api(`/api/patients/${p.id}`, { method: 'PUT', body: {
        name: p.name, dob: p.dob, phone: p.phone, blood_group: p.blood_group, gender: p.gender, address: p.address, email: p.email,
        allergies: p.medical_history?.allergies||[], chronic_conditions: p.medical_history?.chronic_conditions||[],
        insurance_provider: document.getElementById('ins-provider').value,
        policy_number: document.getElementById('ins-policy').value,
        abha_id: document.getElementById('ins-abha').value
      }});
      p.insurance = { provider: document.getElementById('ins-provider').value, policy_number: document.getElementById('ins-policy').value, abha_id: document.getElementById('ins-abha').value };
      saveSession('uhqr_patient', p);
      showToast('Insurance saved!', 'success');
    } catch(e) {}
  };
}

// ============================================================
// APPOINTMENTS TAB — Find Hospitals & Book Appointment
// ============================================================
function tabAppointments() {
  return `<div class="card mb-3" style="padding:2rem">
    <h3 style="margin-bottom:1.5rem;display:flex;align-items:center;gap:0.5rem">${icon('local_hospital')} Find Hospitals & Book Appointment</h3>
    <div style="display:flex;gap:0.75rem;margin-bottom:1.5rem">
      <input class="form-input" id="doctor-search" placeholder="Search by hospital, doctor, or specialization..." style="flex:1">
      <button class="btn btn-outline" id="nearby-btn" style="white-space:nowrap">${icon('my_location')} Nearby</button>
    </div>
    <div id="doctors-list"><div class="spinner"></div></div>
  </div>
  <div id="booking-modal" class="hidden"></div>`;
}

let userLocation = null;

async function loadNearbyDoctors(searchQuery = '') {
  const listEl = document.getElementById('doctors-list');
  if (!listEl) return;
  listEl.innerHTML = '<div class="spinner"></div>';

  let url = '/api/doctors/nearby?';
  if (userLocation) url += `lat=${userLocation.lat}&lng=${userLocation.lng}&radius=10&`;
  if (searchQuery) url += `search=${encodeURIComponent(searchQuery)}&`;

  try {
    const data = await api(url);
    const docs = data.doctors || [];
    if (!docs.length) {
      listEl.innerHTML = '<div class="text-center" style="padding:3rem"><p class="text-muted">' + icon('search_off') + ' No doctors found</p></div>';
      return;
    }
    listEl.innerHTML = docs.map(d => renderDoctorCard(d)).join('');
    // Bind Book buttons
    document.querySelectorAll('.book-apt-btn').forEach(btn => {
      btn.onclick = () => openBookingModal(btn.dataset.docId, btn.dataset.docName, btn.dataset.docSpecialization, btn.dataset.docHospital, btn.dataset.docFee);
    });
  } catch(e) {
    listEl.innerHTML = '<p class="text-muted text-center" style="padding:2rem">Failed to load doctors</p>';
  }

  // Search handler
  const searchInput = document.getElementById('doctor-search');
  if (searchInput) {
    searchInput.onkeyup = debounce(() => loadNearbyDoctors(searchInput.value.trim()), 400);
  }
  // Nearby button
  const nearbyBtn = document.getElementById('nearby-btn');
  if (nearbyBtn) {
    nearbyBtn.onclick = () => {
      nearbyBtn.innerHTML = icon('hourglass_empty') + ' Locating...';
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(pos => {
          userLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          nearbyBtn.innerHTML = icon('my_location') + ' Nearby ✓';
          showToast('Location acquired! Showing nearby doctors.', 'success');
          loadNearbyDoctors(searchInput?.value?.trim() || '');
        }, () => {
          nearbyBtn.innerHTML = icon('my_location') + ' Nearby';
          showToast('Location access denied', 'error');
        });
      } else {
        nearbyBtn.innerHTML = icon('my_location') + ' Nearby';
        showToast('Geolocation not supported', 'error');
      }
    };
  }
}

function renderDoctorCard(d) {
  const initial = (d.name||'D')[0].toUpperCase();
  const days = d.available_days || 'Mon,Tue,Wed,Thu,Fri';
  const dayNames = days.split(',').map(d => {
    const map = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
    return map[d.trim()] || d.trim();
  });
  const shortDays = dayNames.length > 3 ? dayNames.slice(0, 3).join(', ') + '...' : dayNames.join(', ');
  const distanceTag = d.distance_km != null ? `<span class="badge badge-info" style="font-size:0.7rem">${icon('location_on')} ${d.distance_km.toFixed(1)} km</span>` : '';

  return `<div class="doctor-card">
    <div class="doctor-card-left">
      <div class="doctor-avatar" style="background:linear-gradient(135deg,#5C6BC0,#3949AB)">${initial}</div>
      <div class="doctor-info">
        <h4>${d.name}</h4>
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin:0.375rem 0">
          ${d.specialization ? `<span class="badge" style="background:#E3F2FD;color:#1565C0;font-size:0.75rem">${icon('stethoscope')} ${d.specialization}</span>` : ''}
          ${d.experience_years ? `<span class="badge" style="background:#F3E5F5;color:#7B1FA2;font-size:0.75rem">${icon('workspace_premium')} ${d.experience_years} yrs</span>` : ''}
          ${distanceTag}
        </div>
        <p class="text-muted" style="font-size:0.8125rem">${d.hospital || 'Independent Practice'}</p>
        <p class="text-muted" style="font-size:0.75rem;margin-top:0.25rem">${icon('calendar_month')} ${shortDays} &nbsp; ${icon('schedule')} ${d.available_start||'09:00'} - ${d.available_end||'17:00'}</p>
      </div>
    </div>
    <div class="doctor-card-right">
      <div class="doctor-fee"><span style="font-size:1.25rem;font-weight:800;color:var(--success)">₹ ${d.consultation_fee || 500}</span><span class="text-muted" style="font-size:0.75rem">Consultation</span></div>
      <button class="btn btn-primary btn-sm book-apt-btn" 
        data-doc-id="${d.id}" data-doc-name="${d.name}" 
        data-doc-specialization="${d.specialization||''}" data-doc-hospital="${d.hospital||''}"
        data-doc-fee="${d.consultation_fee||500}">
        ${icon('calendar_month')} Book Appointment</button>
    </div>
  </div>`;
}

function openBookingModal(docId, docName, spec, hospital, fee) {
  const modal = document.getElementById('booking-modal');
  if (!modal) return;
  modal.classList.remove('hidden');
  const today = new Date().toISOString().split('T')[0];
  modal.innerHTML = `<div class="booking-overlay" onclick="closeBookingModal()">
    <div class="booking-content" onclick="event.stopPropagation()">
      <button class="booking-close" onclick="closeBookingModal()">${icon('close')}</button>
      <h3 style="margin-bottom:1rem">${icon('calendar_month')} Book Appointment</h3>
      <div style="display:flex;align-items:center;gap:1rem;padding:1rem;background:var(--surface-container-low);border-radius:var(--radius-md);margin-bottom:1.25rem">
        <div class="doctor-avatar" style="background:linear-gradient(135deg,#5C6BC0,#3949AB);width:3rem;height:3rem;font-size:1.25rem">${(docName||'D')[0]}</div>
        <div><h4 style="font-size:1rem">${docName}</h4><p class="text-muted" style="font-size:0.8125rem">${spec ? spec + ' · ' : ''}${hospital}</p></div>
        <div style="margin-left:auto;text-align:right"><span style="font-weight:700;color:var(--success)">₹ ${fee}</span></div>
      </div>
      <div class="form-group"><label class="form-label">Preferred Date *</label><input class="form-input" type="date" id="apt-date" min="${today}" value="${today}"></div>
      <div class="form-group"><label class="form-label">Time Slot</label>
        <select class="form-select" id="apt-time">
          <option>09:00 AM</option><option>09:30 AM</option><option>10:00 AM</option><option>10:30 AM</option>
          <option>11:00 AM</option><option>11:30 AM</option><option>12:00 PM</option>
          <option>02:00 PM</option><option>02:30 PM</option><option>03:00 PM</option>
          <option>03:30 PM</option><option>04:00 PM</option><option>04:30 PM</option>
        </select></div>
      <div class="form-group"><label class="form-label">Notes (optional)</label><textarea class="form-input" id="apt-notes" rows="2" placeholder="Describe your symptoms..."></textarea></div>
      <button class="btn btn-primary btn-block" id="confirm-apt-btn">${icon('check_circle')} Confirm Booking</button>
    </div>
  </div>`;

  document.getElementById('confirm-apt-btn').onclick = async () => {
    const p = APP.state.patient;
    const date = document.getElementById('apt-date').value;
    const timeSlot = document.getElementById('apt-time').value;
    const notes = document.getElementById('apt-notes').value;
    if (!date) { showToast('Select a date', 'error'); return; }
    try {
      await api('/api/appointments', { method: 'POST', body: {
        patient_id: p.id, doctor_id: docId, patient_name: p.name, doctor_name: docName, date, time_slot: timeSlot, notes
      }});
      showToast('Appointment booked successfully!', 'success');
      closeBookingModal();
    } catch(e) {}
  };
}

function closeBookingModal() {
  const m = document.getElementById('booking-modal');
  if (m) { m.classList.add('hidden'); m.innerHTML = ''; }
}

function debounce(fn, ms) {
  let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

function tabAI() {
  return `<div class="card text-center" style="padding:3rem">
    <div style="width:4rem;height:4rem;border-radius:50%;background:var(--primary-light);color:var(--primary);display:flex;align-items:center;justify-content:center;margin:0 auto 1rem;font-size:2rem">${icon('smart_toy')}</div>
    <h3>AI Health Assistant</h3>
    <p class="text-muted">Coming soon — get AI-powered health insights and medication reminders.</p>
  </div>`;
}
