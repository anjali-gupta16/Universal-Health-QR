// ============================================================
// Universal Health QR — Pages Part 2
// Doctor, Scanner, Emergency, Clinical, Admin
// ============================================================

// ============================================================
// DOCTOR AUTH
// ============================================================
function renderDoctorAuth(app) {
  app.innerHTML = `${navbar()}
  <div class="page-enter container" style="padding:2rem 0">
    <div class="tabs" style="max-width:480px;margin:0 auto 0">
      <button class="tab-btn active" data-tab="login">Login</button>
      <button class="tab-btn" data-tab="register">Register</button>
    </div>
    <div id="doc-login" class="login-card" style="margin-top:0">
      <h2>${icon('stethoscope')} Doctor Login</h2><p>Access your clinical dashboard</p>
      <div class="form-group"><label class="form-label">Email</label><input class="form-input" id="doc-email" type="email" placeholder="doctor@hospital.com"></div>
      <div class="form-group"><label class="form-label">Password</label><input class="form-input" id="doc-pass" type="password" placeholder="••••••••"></div>
      <button class="btn btn-primary btn-block" id="doc-login-btn">${icon('login')} Login</button>
    </div>
    <div id="doc-register" class="login-card hidden" style="margin-top:0;max-width:600px">
      <h2>${icon('person_add')} Doctor Registration</h2><p>Create your clinical account</p>
      <form id="doc-reg-form">
        <div class="form-row"><div class="form-group"><label class="form-label">Full Name *</label><input class="form-input" name="name" required></div>
        <div class="form-group"><label class="form-label">Specialization</label>
          <select class="form-select" name="specialization"><option value="">Select</option>
          <option>Orthopedic</option><option>Cardiology</option><option>Neurology</option><option>Dermatology</option>
          <option>Pediatrics</option><option>Ophthalmology</option><option>ENT</option><option>Psychiatry</option>
          <option>General Medicine</option><option>Gynecology</option><option>Dentistry</option><option>Radiology</option></select></div></div>
        <div class="form-row"><div class="form-group"><label class="form-label">Hospital / Clinic</label><input class="form-input" name="hospital" placeholder="City General Hospital"></div>
        <div class="form-group"><label class="form-label">License Number</label><input class="form-input" name="license_number"></div></div>
        <div class="form-row"><div class="form-group"><label class="form-label">Phone</label><input class="form-input" name="phone" type="tel"></div>
        <div class="form-group"><label class="form-label">Email *</label><input class="form-input" name="email" type="email" required></div></div>
        <div class="form-row"><div class="form-group"><label class="form-label">Consultation Fee (₹)</label><input class="form-input" name="consultation_fee" type="number" value="500" min="0"></div>
        <div class="form-group"><label class="form-label">Experience (years)</label><input class="form-input" name="experience_years" type="number" value="0" min="0"></div></div>
        <div class="form-group"><label class="form-label">Password *</label><input class="form-input" name="password" type="password" required></div>
        <input type="hidden" name="latitude" id="doc-lat">
        <input type="hidden" name="longitude" id="doc-lng">
        <p class="text-muted mb-2" style="font-size:0.8125rem">${icon('my_location')} Your location will be auto-detected for nearby patient search.</p>
        <button type="submit" class="btn btn-primary btn-block">${icon('person_add')} Register</button>
      </form>
    </div>
  </div>`;

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('doc-login').classList.toggle('hidden', btn.dataset.tab !== 'login');
      document.getElementById('doc-register').classList.toggle('hidden', btn.dataset.tab !== 'register');
      // Auto-detect location when switching to register tab
      if (btn.dataset.tab === 'register' && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(pos => {
          const latEl = document.getElementById('doc-lat');
          const lngEl = document.getElementById('doc-lng');
          if (latEl) latEl.value = pos.coords.latitude;
          if (lngEl) lngEl.value = pos.coords.longitude;
        }, () => {});
      }
    };
  });

  document.getElementById('doc-login-btn').onclick = async () => {
    const email = document.getElementById('doc-email').value;
    const password = document.getElementById('doc-pass').value;
    if (!email || !password) { showToast('Enter email and password', 'error'); return; }
    try {
      const data = await api('/api/doctors/login', { method: 'POST', body: { email, password } });
      APP.state.doctor = data.doctor;
      APP.state.recentPatients = data.recent_patients;
      showToast('Welcome, Dr. ' + data.doctor.name, 'success');
      navigate('/doctor-dashboard');
    } catch(e) {}
  };

  document.getElementById('doc-reg-form').onsubmit = async e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    try {
      const data = await api('/api/doctors/register', { method: 'POST', body: fd });
      showToast('Registration successful! Please login.', 'success');
      document.querySelector('[data-tab="login"]').click();
    } catch(e) {}
  };
}

// ============================================================
// DOCTOR DASHBOARD — Redesigned with Appointments + Profile tabs
// ============================================================
function renderDoctorDashboard(app) {
  const doc = APP.state.doctor;
  if (!doc) { navigate('/doctor-login'); return; }

  app.innerHTML = `${navbar()}
  <div class="page-enter container" style="padding:2rem 0 3rem">
    <!-- Header -->
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1.5rem;flex-wrap:wrap;gap:1rem">
      <div><h1 style="font-size:1.75rem">Doctor Dashboard</h1><p class="text-muted">Manage your appointments and availability</p></div>
      <div style="display:flex;gap:0.75rem">
        <a href="#/scan" class="btn btn-secondary btn-sm">${icon('qr_code_scanner')} Scan QR</a>
        <a href="#/add-prescription" class="btn btn-secondary btn-sm">${icon('edit_note')} Prescription</a>
        <button class="btn btn-outline btn-sm" onclick="APP.state.doctor=null;clearSession('uhqr_doctor');navigate('/')">${icon('logout')} Logout</button>
      </div>
    </div>

    <!-- Stats Grid -->
    <div class="doc-stats-grid" id="doc-stats">
      <div class="doc-stat-card"><span class="doc-stat-label">Total Appointments</span><span class="doc-stat-value" id="stat-total">—</span></div>
      <div class="doc-stat-card"><span class="doc-stat-label">Upcoming</span><span class="doc-stat-value" id="stat-upcoming" style="color:var(--success)">—</span></div>
      <div class="doc-stat-card"><span class="doc-stat-label">Pending</span><span class="doc-stat-value" id="stat-pending" style="color:#E65100">—</span></div>
      <div class="doc-stat-card"><span class="doc-stat-label">Consultation Fee</span><span class="doc-stat-value" id="stat-fee" style="color:var(--primary)">₹${doc.consultation_fee||500}</span></div>
    </div>

    <!-- Tabs -->
    <div class="doc-dash-tabs" id="doc-tabs">
      <button class="doc-dash-tab active" data-tab="appointments">${icon('calendar_month')} Appointments</button>
      <button class="doc-dash-tab" data-tab="profile">${icon('settings')} Profile & Availability</button>
    </div>

    <!-- Tab Content -->
    <div id="doc-tab-content"></div>
  </div>`;

  // Load appointments data
  loadDocDashboard(doc);

  // Tab switching
  document.querySelectorAll('.doc-dash-tab').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('.doc-dash-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === btn.dataset.tab));
      if (btn.dataset.tab === 'appointments') loadDocAppointments(doc);
      else showDocProfile(doc);
    };
  });
}

async function loadDocDashboard(doc) {
  try {
    const data = await api(`/api/doctors/${doc.id}/appointments`);
    APP.state.docAppointments = data.appointments || [];
    APP.state.docStats = data.stats || {};
    document.getElementById('stat-total').textContent = data.stats.total || 0;
    document.getElementById('stat-upcoming').textContent = data.stats.upcoming || 0;
    document.getElementById('stat-pending').textContent = data.stats.pending || 0;
  } catch(e) {}
  loadDocAppointments(doc);
}

function loadDocAppointments(doc) {
  const apts = APP.state.docAppointments || [];
  const c = document.getElementById('doc-tab-content');
  if (!apts.length) {
    c.innerHTML = `<div class="card" style="padding:2rem">
      <h3 style="margin-bottom:1.5rem;display:flex;align-items:center;gap:0.5rem">${icon('calendar_month')} My Appointments</h3>
      <div class="text-center" style="padding:3rem"><p class="text-muted">${icon('event_busy')} No appointments yet. Patients can book you from their dashboard.</p></div>
    </div>`;
    return;
  }

  c.innerHTML = `<div class="card" style="padding:2rem">
    <h3 style="margin-bottom:1.5rem;display:flex;align-items:center;gap:0.5rem">${icon('calendar_month')} My Appointments</h3>
    ${apts.map(a => {
      const isCancelled = a.status === 'cancelled';
      const borderColor = isCancelled ? '#E53935' : 'var(--primary)';
      const statusBadge = isCancelled
        ? '<span class="apt-status-badge cancelled">Cancelled</span>'
        : '<span class="apt-status-badge confirmed">Confirmed</span>';
      return `<div class="apt-card" style="border-left:3px solid ${borderColor}">
        <div class="apt-card-header">
          <div style="display:flex;align-items:center;gap:0.5rem">
            ${icon('person')} <strong>${a.patient_name || 'Patient'}</strong>
          </div>
          ${!isCancelled ? `<button class="btn btn-outline btn-sm cancel-apt-btn" data-id="${a.id}" style="color:var(--tertiary);border-color:var(--tertiary-light)">
            ${icon('close')} Cancel</button>` : ''}
        </div>
        ${statusBadge}
        <div class="apt-card-details">
          <span>${icon('calendar_month')} ${fmtDate(a.date)}</span>
          <span>${icon('schedule')} ${a.time_slot || '—'}</span>
        </div>
        <p style="font-size:0.8125rem;color:var(--on-surface-variant);margin:0.25rem 0">${icon('location_on')} In Person</p>
        ${a.notes ? `<div class="apt-reason"><span class="text-muted" style="font-size:0.75rem">Reason for Visit</span><p style="margin:0.25rem 0 0">${a.notes}</p></div>` : ''}
        ${a.patient_phone ? `<p style="font-size:0.8125rem;margin-top:0.5rem;display:flex;align-items:center;gap:0.375rem">${icon('call')} ${a.patient_phone}</p>` : ''}
      </div>`;
    }).join('')}
  </div>`;

  // Bind cancel buttons
  document.querySelectorAll('.cancel-apt-btn').forEach(btn => {
    btn.onclick = async () => {
      if (!confirm('Cancel this appointment?')) return;
      try {
        await api(`/api/appointments/${btn.dataset.id}/cancel`, { method: 'PATCH' });
        showToast('Appointment cancelled', 'success');
        loadDocDashboard(doc);
      } catch(e) {}
    };
  });
}

function showDocProfile(doc) {
  const days = (doc.available_days || 'Mon,Tue,Wed,Thu,Fri').split(',').map(d => d.trim());
  const allDays = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const specs = ['Orthopedic','Cardiology','Neurology','Dermatology','Pediatrics','Ophthalmology','ENT','Psychiatry','General Medicine','Gynecology','Dentistry','Radiology'];

  const c = document.getElementById('doc-tab-content');
  c.innerHTML = `<div class="card" style="padding:2rem">
    <h3 style="margin-bottom:1.5rem;display:flex;align-items:center;gap:0.5rem">${icon('person')} Doctor Profile</h3>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Full Name</label><input class="form-input" id="dp-name" value="${doc.name||''}"></div>
      <div class="form-group"><label class="form-label">Specialization</label>
        <select class="form-select" id="dp-spec">${specs.map(s=>`<option ${doc.specialization===s?'selected':''}>${s}</option>`).join('')}</select></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Hospital / Clinic</label><input class="form-input" id="dp-hospital" value="${doc.hospital||''}"></div>
      <div class="form-group"><label class="form-label">License Number</label><input class="form-input" value="${doc.license_number||''}" disabled style="opacity:0.6"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Phone</label><input class="form-input" id="dp-phone" value="${doc.phone||''}"></div>
      <div class="form-group"><label class="form-label">Email</label><input class="form-input" id="dp-email" value="${doc.email||''}"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Experience (years)</label><input class="form-input" id="dp-exp" type="number" value="${doc.experience_years||0}" min="0"></div>
      <div class="form-group"><label class="form-label">Consultation Fee (₹)</label><input class="form-input" id="dp-fee" type="number" value="${doc.consultation_fee||500}" min="0"></div>
    </div>
    <div class="form-group"><label class="form-label">Bio</label><textarea class="form-input" id="dp-bio" rows="3" placeholder="Brief introduction about yourself...">${doc.bio||''}</textarea></div>

    <h4 style="margin:1.5rem 0 0.75rem;font-weight:600">Available Days</h4>
    <div class="day-toggle-grid" id="day-toggles">
      ${allDays.map(d => `<button class="day-toggle ${days.includes(d)?'active':''}" data-day="${d}">${d}</button>`).join('')}
    </div>

    <h4 style="margin:1.5rem 0 0.75rem;font-weight:600">Available Time Slots</h4>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Start Time</label><input class="form-input" id="dp-start" type="time" value="${doc.available_start||'09:00'}"></div>
      <div class="form-group"><label class="form-label">End Time</label><input class="form-input" id="dp-end" type="time" value="${doc.available_end||'17:00'}"></div>
    </div>
    <p style="display:flex;align-items:center;gap:0.375rem;font-size:0.875rem;color:var(--on-surface-variant);margin-bottom:1.5rem">${icon('schedule')} ${doc.available_start||'09:00'} - ${doc.available_end||'17:00'}</p>

    <button class="btn btn-primary" id="save-doc-profile">${icon('save')} Save Profile & Availability</button>
  </div>`;

  // Day toggles
  document.querySelectorAll('.day-toggle').forEach(btn => {
    btn.onclick = () => btn.classList.toggle('active');
  });

  // Save handler
  document.getElementById('save-doc-profile').onclick = async () => {
    const selectedDays = [...document.querySelectorAll('.day-toggle.active')].map(b => b.dataset.day).join(',');
    const body = {
      name: document.getElementById('dp-name').value,
      specialization: document.getElementById('dp-spec').value,
      hospital: document.getElementById('dp-hospital').value,
      phone: document.getElementById('dp-phone').value,
      email: document.getElementById('dp-email').value,
      experience_years: document.getElementById('dp-exp').value,
      consultation_fee: document.getElementById('dp-fee').value,
      bio: document.getElementById('dp-bio').value,
      available_days: selectedDays,
      available_start: document.getElementById('dp-start').value,
      available_end: document.getElementById('dp-end').value
    };
    try {
      const data = await api(`/api/doctors/${doc.id}`, { method: 'PUT', body });
      Object.assign(APP.state.doctor, data.doctor);
      saveSession('uhqr_doctor', APP.state.doctor);
      document.getElementById('stat-fee').textContent = '₹' + (data.doctor.consultation_fee||500);
      showToast('Profile updated!', 'success');
    } catch(e) {}
  };
}

// ============================================================
// QR SCANNER
// ============================================================
function renderScanner(app) {
  app.innerHTML = `${navbar()}
  <div class="page-enter container" style="padding:2rem 0">
    <div class="scanner-container">
      <h1 class="text-center mb-2">${icon('qr_code_scanner')} Scan Patient QR</h1>
      <p class="text-center text-muted mb-3">Point camera at patient's QR code or enter ID manually</p>
      <div class="scanner-box">
        <div id="qr-reader" style="width:100%"></div>
        <p class="text-muted mb-2" style="font-size:0.875rem">Or enter patient ID manually:</p>
        <div class="manual-input">
          <input class="form-input" id="manual-id" placeholder="Enter Patient ID">
          <button class="btn btn-primary" id="manual-go">${icon('search')} Look Up</button>
        </div>
      </div>
    </div>
  </div>`;

  document.getElementById('manual-go').onclick = () => {
    const id = document.getElementById('manual-id').value.trim();
    if (id) navigate(`/patient/${id}`);
    else showToast('Enter a patient ID', 'error');
  };

  // Try camera scanner
  try {
    const scanner = new Html5Qrcode('qr-reader');
    scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 250, height: 250 } },
      decodedText => {
        scanner.stop();
        const match = decodedText.match(/#\/patient\/([a-f0-9]+)/);
        if (match) navigate(`/patient/${match[1]}`);
        else { const parts = decodedText.split('/'); navigate(`/patient/${parts[parts.length-1]}`); }
      }, () => {}
    ).catch(() => {
      document.getElementById('qr-reader').innerHTML = `<div class="card text-center" style="padding:3rem">
        <div style="font-size:3rem;color:var(--outline);margin-bottom:1rem">${icon('videocam_off')}</div>
        <p class="text-muted">Camera not available. Please enter the patient ID manually below.</p></div>`;
    });
  } catch(e) {
    document.getElementById('qr-reader').innerHTML = `<div class="card text-center" style="padding:3rem">
      <p class="text-muted">Camera not available. Enter patient ID manually.</p></div>`;
  }
}

// ============================================================
// PATIENT ACCESS (Emergency + OTP + Clinical)
// ============================================================
function renderPatientAccess(app, patientId) {
  app.innerHTML = `${navbar()}<div class="page-enter"><div class="spinner"></div><p class="text-center text-muted">Loading patient data...</p></div>`;

  fetch(`/api/patients/${patientId}/emergency`).then(r => r.json()).then(data => {
    if (data.error) { app.innerHTML = `${navbar()}<div class="container" style="padding:4rem 0;text-align:center"><h2>Patient Not Found</h2><p class="text-muted">${data.error}</p><a href="#/scan" class="btn btn-primary mt-3">${icon('qr_code_scanner')} Try Again</a></div>`; return; }
    APP.state.viewingPatient = data;
    APP.state.viewingPatientId = patientId;
    showEmergencyView(app, data, patientId);
  }).catch(() => {
    app.innerHTML = `${navbar()}<div class="container text-center" style="padding:4rem 0"><h2>Error</h2><p>Failed to load patient data</p></div>`;
  });
}

function showEmergencyView(app, data, patientId) {
  const age = data.dob ? Math.floor((Date.now() - new Date(data.dob)) / 31557600000) : '';

  app.innerHTML = `${navbar()}
  <div class="page-enter emergency-view">
    <div class="emergency-header">
      <div class="patient-photo">${data.photo ? `<img src="${data.photo}">` : icon('person','',{style:'font-size:2rem'})}</div>
      <h1>${data.name}</h1>
      <p class="dob">${data.dob ? `DOB: ${fmtDate(data.dob)}${age ? ` (${age} yrs)` : ''}` : ''}</p>
      <div style="margin-top:1rem"><span class="emergency-badge-blood">${data.blood_group}</span></div>
    </div>

    <div class="emergency-section">
      <div class="emergency-section-title" style="color:var(--tertiary)">${icon('emergency')} Major Allergies</div>
      <div class="emergency-badges">
        ${(data.allergies||[]).length ? data.allergies.map(a => `<span class="emergency-badge-allergy">${icon('warning')} ${a}</span>`).join('') : '<span class="text-muted">No known allergies</span>'}
      </div>
    </div>

    <div class="emergency-section">
      <div class="emergency-section-title" style="color:var(--warning)">${icon('monitor_heart')} Chronic Conditions</div>
      <div class="emergency-badges">
        ${(data.chronic_conditions||[]).length ? data.chronic_conditions.map(c => `<span class="emergency-badge-condition">${icon('clinical_notes')} ${c}</span>`).join('') : '<span class="text-muted">No chronic conditions</span>'}
      </div>
    </div>

    <div class="emergency-section">
      <div class="emergency-section-title" style="color:var(--success)">${icon('contact_phone')} Emergency Contacts (ICE)</div>
      ${(data.emergency_contacts||[]).map(c => `<div class="ice-contact">
        <div class="ice-info"><h4>${c.name}</h4><p>${c.relationship} · ${c.phone}</p></div>
        <a href="tel:${c.phone}" class="ice-call">${icon('call')}</a>
      </div>`).join('') || '<p class="text-muted">No emergency contacts</p>'}
    </div>

    <div class="emergency-footer">This information is for emergency first-response use only.</div>

    <div class="otp-section" style="max-width:100%">
      <h2>${icon('lock')} Unlock Clinical Records</h2>
      <p>Request OTP from patient to view full medical data</p>
      <button class="btn btn-primary btn-block mb-2" id="req-otp-btn">${icon('sms')} Request OTP from Patient</button>
      <div id="doctor-otp-area" class="hidden"></div>
    </div>
  </div>`;

  document.getElementById('req-otp-btn').onclick = async () => {
    const doc = APP.state.doctor || {};
    try {
      const data = await api(`/api/patients/${patientId}/request-otp`, {
        method: 'POST', body: { doctor_id: doc.id || 'anonymous', doctor_name: doc.name || 'Anonymous Doctor' }
      });
      document.getElementById('doctor-otp-area').classList.remove('hidden');
      document.getElementById('doctor-otp-area').innerHTML = `
        <div class="mock-otp-banner">${icon('science')} Demo OTP: <span class="mock-otp-value">${data.mock_otp}</span></div>
        <p class="text-muted mb-2" style="font-size:0.875rem">OTP sent to ${data.patient_phone}</p>
        <div class="otp-inputs">${[0,1,2,3,4,5].map(i=>`<input type="text" maxlength="1" id="doc-otp-${i}">`).join('')}</div>
        <button class="btn btn-primary btn-block" id="verify-doc-otp">${icon('verified')} Verify & Access Clinical Data</button>`;
      
      for (let i = 0; i < 6; i++) {
        const inp = document.getElementById(`doc-otp-${i}`);
        inp.oninput = () => { if (inp.value && i < 5) document.getElementById(`doc-otp-${i+1}`).focus(); };
        inp.onkeydown = e => { if (e.key === 'Backspace' && !inp.value && i > 0) document.getElementById(`doc-otp-${i-1}`).focus(); };
      }
      document.getElementById('doc-otp-0').focus();

      document.getElementById('verify-doc-otp').onclick = async () => {
        const otp = [0,1,2,3,4,5].map(i=>document.getElementById(`doc-otp-${i}`).value).join('');
        if (otp.length < 6) { showToast('Enter complete OTP', 'error'); return; }
        try {
          await api(`/api/patients/${patientId}/verify-doctor-otp`, {
            method: 'POST', body: { otp, doctor_id: doc.id, doctor_name: doc.name }
          });
          showToast('Access granted!', 'success');
          showClinicalView(app, patientId);
        } catch(e) {}
      };
    } catch(e) {}
  };
}

async function showClinicalView(app, patientId) {
  const doc = APP.state.doctor || {};
  try {
    const data = await api(`/api/patients/${patientId}/clinical?accessor_id=${doc.id||''}&accessor_name=${doc.name||''}&accessor_type=doctor`);
    const rxs = data.prescriptions || [];
    const allergies = data.allergies || [];

    app.innerHTML = `${navbar()}
    <div class="page-enter container" style="padding:2rem 0">
      <div class="clinical-view">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:2rem;flex-wrap:wrap;gap:1rem">
          <div><h1>${icon('medical_information')} Clinical Records</h1><p class="text-muted">${data.name} · ${data.blood_group}</p></div>
          <a href="#/patient/${patientId}" class="btn btn-outline btn-sm">${icon('arrow_back')} Back to Emergency</a>
        </div>

        ${allergies.length ? `<div class="clinical-section" style="border-left:4px solid var(--tertiary)">
          <h3 style="color:var(--tertiary)">${icon('warning')} Drug Allergy Warnings</h3>
          <div style="display:flex;flex-wrap:wrap;gap:0.5rem">${allergies.map(a=>`<span class="badge badge-allergy">${icon('report')} ${a}</span>`).join('')}</div>
        </div>` : ''}

        <div class="clinical-section"><h3>${icon('vaccines')} Immunization Status</h3>
          <span class="badge badge-success">${data.immunization_status || 'Not Updated'}</span></div>

        <div class="clinical-section"><h3>${icon('medication')} Recent Prescriptions</h3>
          ${rxs.length ? rxs.map(rx => `<div class="prescription-card">
            <div class="prescription-header"><div><h4>${rx.doctor_name||'Doctor'}</h4><p class="text-muted" style="font-size:0.8125rem">${rx.hospital||''}</p></div>
            <span class="badge badge-info">${fmtDate(rx.date)}</span></div>
            <ul class="medication-list">${(rx.medications||[]).map(m=>`<li>${m.name||m} ${m.dosage?'— '+m.dosage:''}</li>`).join('')}</ul>
            ${rx.notes?`<p class="text-muted mt-2" style="font-size:0.875rem">${rx.notes}</p>`:''}
            ${rx.lab_report?`<a href="${rx.lab_report}" download class="btn btn-outline btn-sm mt-2">${icon('lab_profile')} Lab Report</a>`:''}
          </div>`).join('') : '<p class="text-muted">No prescriptions</p>'}
        </div>

        <a href="#/add-prescription" class="btn btn-primary" onclick="APP.state.prescriptionPatientId='${patientId}'">${icon('edit_note')} Add New Prescription</a>
      </div>
    </div>`;
  } catch(e) { showToast('Failed to load clinical data', 'error'); }
}

// ============================================================
// ADD PRESCRIPTION
// ============================================================
function renderAddPrescription(app) {
  const doc = APP.state.doctor;
  const prefillId = APP.state.prescriptionPatientId || '';

  app.innerHTML = `${navbar()}
  <div class="page-enter container" style="padding:2rem 0">
    <div class="form-container">
      <h1 class="mb-2">${icon('edit_note')} Add Prescription</h1>
      <p class="text-muted mb-3">${doc ? `Dr. ${doc.name} · ${doc.hospital||''}` : 'Please login as doctor first'}</p>
      <form id="rx-form">
        <div class="form-section">
          <div class="form-section-title"><div class="icon">${icon('person_search')}</div> Patient</div>
          <div class="form-group"><label class="form-label">Patient ID</label>
            <div style="display:flex;gap:0.75rem"><input class="form-input" id="rx-patient-id" value="${prefillId}" placeholder="Enter patient ID or scan QR">
            <button type="button" class="btn btn-secondary btn-sm" id="rx-search-btn">${icon('search')}</button></div>
          </div>
          <div id="rx-patient-info" class="hidden"></div>
        </div>

        <div class="form-section">
          <div class="form-section-title"><div class="icon">${icon('medication')}</div> Medications</div>
          <div id="med-list"></div>
          <button type="button" class="btn btn-outline btn-sm mt-2" id="add-med-btn">${icon('add')} Add Medication</button>
        </div>

        <div class="form-section">
          <div class="form-section-title"><div class="icon">${icon('notes')}</div> Notes & Reports</div>
          <div class="form-group"><label class="form-label">Notes</label><textarea class="form-input" id="rx-notes" placeholder="Additional notes..."></textarea></div>
          <div class="form-group"><label class="form-label">Lab Report (PDF/Image)</label><input type="file" class="form-input" id="rx-lab-report" accept=".pdf,image/*"></div>
        </div>

        <button type="submit" class="btn btn-primary btn-lg btn-block">${icon('save')} Submit Prescription</button>
      </form>
    </div>
  </div>`;

  let medCount = 0;
  const addMed = () => {
    medCount++;
    const div = document.createElement('div');
    div.className = 'medication-entry';
    div.innerHTML = `<button type="button" class="remove-med" onclick="this.parentElement.remove()">×</button>
      <div class="form-row"><div class="form-group"><label class="form-label">Medicine Name</label><input class="form-input med-name" placeholder="Amoxicillin"></div>
      <div class="form-group"><label class="form-label">Dosage</label><input class="form-input med-dosage" placeholder="500mg"></div></div>
      <div class="form-row"><div class="form-group"><label class="form-label">Frequency</label><input class="form-input med-freq" placeholder="Twice daily"></div>
      <div class="form-group"><label class="form-label">Duration</label><input class="form-input med-dur" placeholder="7 days"></div></div>`;
    document.getElementById('med-list').appendChild(div);
  };
  addMed();
  document.getElementById('add-med-btn').onclick = addMed;

  document.getElementById('rx-search-btn').onclick = async () => {
    const id = document.getElementById('rx-patient-id').value.trim();
    if (!id) return;
    try {
      const r = await fetch(`/api/patients/${id}/emergency`);
      const d = await r.json();
      if (d.error) { showToast('Patient not found', 'error'); return; }
      document.getElementById('rx-patient-info').classList.remove('hidden');
      document.getElementById('rx-patient-info').innerHTML = `<div class="card" style="display:flex;align-items:center;gap:1rem">
        <div class="avatar" style="width:3rem;height:3rem;border-radius:50%;background:var(--primary-gradient);color:#fff;display:flex;align-items:center;justify-content:center">${d.name.charAt(0)}</div>
        <div><strong>${d.name}</strong><p class="text-muted" style="font-size:0.8125rem">${d.blood_group}</p></div></div>`;
    } catch(e) {}
  };

  document.getElementById('rx-form').onsubmit = async e => {
    e.preventDefault();
    const patientId = document.getElementById('rx-patient-id').value.trim();
    if (!patientId) { showToast('Enter patient ID', 'error'); return; }

    const meds = [...document.querySelectorAll('.medication-entry')].map(el => ({
      name: el.querySelector('.med-name').value,
      dosage: el.querySelector('.med-dosage').value,
      frequency: el.querySelector('.med-freq').value,
      duration: el.querySelector('.med-dur').value
    })).filter(m => m.name);

    const fd = new FormData();
    fd.set('patient_id', patientId);
    fd.set('doctor_id', doc?.id || '');
    fd.set('doctor_name', doc?.name || 'Doctor');
    fd.set('hospital', doc?.hospital || '');
    fd.set('medications', JSON.stringify(meds));
    fd.set('notes', document.getElementById('rx-notes').value);
    const labFile = document.getElementById('rx-lab-report').files[0];
    if (labFile) fd.set('lab_report', labFile);

    try {
      await fetch('/api/prescriptions', { method: 'POST', body: fd }).then(r => r.json());
      showToast('Prescription added!', 'success');
      APP.state.prescriptionPatientId = '';
      if (doc) navigate('/doctor-dashboard'); else navigate('/');
    } catch(e) {}
  };
}

// ============================================================
// ADMIN AUTH & PANEL
// ============================================================
function renderAdminAuth(app) {
  app.innerHTML = `${navbar()}
  <div class="page-enter">
    <div class="tabs" style="max-width:480px;margin:2rem auto 0">
      <button class="tab-btn active" data-tab="login">Login</button>
      <button class="tab-btn" data-tab="register">Register</button>
    </div>
    <div id="adm-login" class="login-card" style="margin-top:0">
      <h2>${icon('admin_panel_settings')} Admin Login</h2><p>Hospital / Lab administration</p>
      <div class="form-group"><label class="form-label">Email</label><input class="form-input" id="adm-email" type="email"></div>
      <div class="form-group"><label class="form-label">Password</label><input class="form-input" id="adm-pass" type="password"></div>
      <button class="btn btn-primary btn-block" id="adm-login-btn">${icon('login')} Login</button>
    </div>
    <div id="adm-register" class="login-card hidden" style="margin-top:0;max-width:600px">
      <h2>${icon('domain_add')} Register Organization</h2>
      <form id="adm-reg-form">
        <div class="form-group"><label class="form-label">Admin Name *</label><input class="form-input" name="name" required></div>
        <div class="form-row"><div class="form-group"><label class="form-label">Organization *</label><input class="form-input" name="organization" required></div>
        <div class="form-group"><label class="form-label">Type</label><select class="form-select" name="org_type"><option>Hospital</option><option>Laboratory</option><option>Clinic</option></select></div></div>
        <div class="form-group"><label class="form-label">Email *</label><input class="form-input" name="email" type="email" required></div>
        <div class="form-group"><label class="form-label">Password *</label><input class="form-input" name="password" type="password" required></div>
        <button type="submit" class="btn btn-primary btn-block">${icon('domain_add')} Register</button>
      </form>
    </div>
  </div>`;

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('adm-login').classList.toggle('hidden', btn.dataset.tab !== 'login');
      document.getElementById('adm-register').classList.toggle('hidden', btn.dataset.tab !== 'register');
    };
  });

  document.getElementById('adm-login-btn').onclick = async () => {
    try {
      const data = await api('/api/admins/login', { method: 'POST', body: {
        email: document.getElementById('adm-email').value,
        password: document.getElementById('adm-pass').value
      }});
      APP.state.admin = data.admin;
      APP.state.adminData = data;
      showToast('Welcome, ' + data.admin.name, 'success');
      navigate('/admin');
    } catch(e) {}
  };

  document.getElementById('adm-reg-form').onsubmit = async e => {
    e.preventDefault();
    try {
      await api('/api/admins/register', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
      showToast('Organization registered! Please login.', 'success');
      document.querySelector('[data-tab="login"]').click();
    } catch(e) {}
  };
}

function renderAdminPanel(app) {
  const adm = APP.state.admin;
  if (!adm) { navigate('/admin-login'); return; }
  const d = APP.state.adminData || {};
  const tabs = ['Overview','Patients','Doctors','Audit Trail'];

  app.innerHTML = `${navbar()}
  <div class="dashboard page-enter">
    <aside class="sidebar">
      <div class="sidebar-header"><div class="user-info">
        <div class="avatar" style="background:linear-gradient(135deg,var(--warning),#ef6c00)">${adm.name.charAt(0)}</div>
        <div><strong>${adm.name}</strong><p class="text-muted" style="font-size:0.8125rem">${adm.organization}</p></div>
      </div></div>
      <ul class="sidebar-nav" id="adm-nav">
        ${tabs.map((t,i)=>`<li class="${i===0?'active':''}"><button data-tab="${i}">${icon(['dashboard','group','stethoscope','shield_person'][i])} ${t}</button></li>`).join('')}
        <li><button onclick="APP.state.admin=null;navigate('/')" style="color:var(--tertiary)">${icon('logout')} Logout</button></li>
      </ul>
    </aside>
    <main class="main-content" id="adm-content"></main>
  </div>`;

  const showTab = idx => {
    document.querySelectorAll('#adm-nav li').forEach((li,i)=>li.classList.toggle('active',i===idx));
    const c = document.getElementById('adm-content');
    if (idx===0) c.innerHTML = adminOverview(d);
    else if (idx===1) c.innerHTML = adminPatients(d.patients||[]);
    else if (idx===2) c.innerHTML = adminDoctors(d.doctors||[]);
    else c.innerHTML = adminLogs(d.recentLogs||[]);
  };
  document.querySelectorAll('#adm-nav button[data-tab]').forEach(b => b.onclick = () => showTab(parseInt(b.dataset.tab)));
  showTab(0);
}

function adminOverview(d) {
  const s = d.stats||{};
  return `<div class="main-content-header"><h1>Admin Overview</h1><p>System health at a glance</p></div>
    <div class="dash-grid">
      <div class="dash-stat" style="border-left:4px solid var(--primary)"><div class="stat-label">Total Patients</div><div class="stat-value">${s.patientCount||0}</div></div>
      <div class="dash-stat" style="border-left:4px solid var(--success)"><div class="stat-label">Registered Doctors</div><div class="stat-value">${s.doctorCount||0}</div></div>
      <div class="dash-stat" style="border-left:4px solid var(--warning)"><div class="stat-label">Prescriptions</div><div class="stat-value">${s.prescriptionCount||0}</div></div>
    </div>`;
}

function adminPatients(pts) {
  return `<div class="main-content-header"><h1>Patient Records</h1></div>
    <div style="overflow-x:auto"><table class="admin-table"><thead><tr><th>Name</th><th>Phone</th><th>Blood Group</th><th>Registered</th><th>Action</th></tr></thead>
    <tbody>${pts.map(p=>`<tr><td>${p.name}</td><td>${p.phone}</td><td><span class="badge badge-info">${p.blood_group}</span></td><td>${fmtDate(p.created_at)}</td><td><a href="#/patient/${p.id}" class="btn btn-outline btn-sm">View</a></td></tr>`).join('')}
    </tbody></table></div>`;
}

function adminDoctors(docs) {
  return `<div class="main-content-header"><h1>Doctor Accounts</h1></div>
    <div style="overflow-x:auto"><table class="admin-table"><thead><tr><th>Name</th><th>Specialization</th><th>Hospital</th><th>Email</th></tr></thead>
    <tbody>${docs.map(d=>`<tr><td>Dr. ${d.name}</td><td>${d.specialization||'General'}</td><td>${d.hospital||''}</td><td>${d.email}</td></tr>`).join('')}
    </tbody></table></div>`;
}

function adminLogs(logs) {
  return `<div class="main-content-header"><h1>Audit Trail</h1></div>
    <div class="card">${logs.map(l=>`<div class="log-entry">
      <div class="log-icon ${l.accessor_type||'doctor'}">${icon(l.accessor_type==='admin'?'admin_panel_settings':'stethoscope')}</div>
      <div class="log-details"><h4>${l.accessor_name||'Unknown'} → ${l.patient_name||'Patient'}</h4><p>${l.layer_accessed||''} · ${l.purpose||''}</p></div>
      <span class="log-time">${fmtDate(l.timestamp)}</span>
    </div>`).join('')}</div>`;
}
