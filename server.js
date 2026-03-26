const express = require('express');
const initSqlJs = require('sql.js');
const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const cors = require('cors');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const storage = multer.memoryStorage();
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

let db;
const DB_PATH = path.join(__dirname, 'healthqr.db');

// DB helpers for sql.js
function run(sql, params = []) { db.run(sql, params); saveDB(); }
function get(sql, params = []) { const stmt = db.prepare(sql); stmt.bind(params); if (stmt.step()) { const r = stmt.getAsObject(); stmt.free(); return r; } stmt.free(); return null; }
function all(sql, params = []) { const results = []; const stmt = db.prepare(sql); stmt.bind(params); while (stmt.step()) results.push(stmt.getAsObject()); stmt.free(); return results; }
function saveDB() { const data = db.export(); fs.writeFileSync(DB_PATH, Buffer.from(data)); }

function generatePatientId(name, phone) {
  return crypto.createHash('sha256').update(`${name}-${phone}-${Date.now()}-${uuidv4()}`).digest('hex').substring(0, 16);
}
function generateOTP() { return Math.floor(100000 + Math.random() * 900000).toString(); }

async function initDB() {
  const SQL = await initSqlJs();
  if (fs.existsSync(DB_PATH)) {
    db = new SQL.Database(fs.readFileSync(DB_PATH));
  } else {
    db = new SQL.Database();
  }

  db.run(`CREATE TABLE IF NOT EXISTS patients (id TEXT PRIMARY KEY, name TEXT NOT NULL, dob TEXT NOT NULL, phone TEXT NOT NULL, blood_group TEXT NOT NULL, email TEXT UNIQUE, password_hash TEXT, gender TEXT, address TEXT, photo TEXT, abha_id TEXT, qr_code_url TEXT, created_at TEXT DEFAULT (datetime('now')))`);
  db.run(`CREATE TABLE IF NOT EXISTS medical_history (id INTEGER PRIMARY KEY AUTOINCREMENT, patient_id TEXT NOT NULL, allergies TEXT DEFAULT '[]', chronic_conditions TEXT DEFAULT '[]', immunization_status TEXT DEFAULT 'Not Updated', organ_donor_status TEXT DEFAULT 'No')`);
  db.run(`CREATE TABLE IF NOT EXISTS prescriptions (id INTEGER PRIMARY KEY AUTOINCREMENT, patient_id TEXT NOT NULL, doctor_id TEXT, doctor_name TEXT, hospital TEXT, date TEXT DEFAULT (datetime('now')), medications TEXT DEFAULT '[]', notes TEXT, lab_report TEXT, lab_report_name TEXT)`);
  db.run(`CREATE TABLE IF NOT EXISTS emergency_contacts (id INTEGER PRIMARY KEY AUTOINCREMENT, patient_id TEXT NOT NULL, name TEXT NOT NULL, relationship TEXT NOT NULL, phone TEXT NOT NULL)`);
  db.run(`CREATE TABLE IF NOT EXISTS insurance (id INTEGER PRIMARY KEY AUTOINCREMENT, patient_id TEXT NOT NULL, provider TEXT, policy_number TEXT, abha_id TEXT, scheme_name TEXT)`);
  db.run(`CREATE TABLE IF NOT EXISTS otp_sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, phone TEXT NOT NULL, otp_hash TEXT NOT NULL, expires_at TEXT NOT NULL, purpose TEXT DEFAULT 'doctor_access', used INTEGER DEFAULT 0)`);
  db.run(`CREATE TABLE IF NOT EXISTS doctors (id TEXT PRIMARY KEY, name TEXT NOT NULL, specialization TEXT, hospital TEXT, license_number TEXT, phone TEXT, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, latitude REAL, longitude REAL, consultation_fee INTEGER DEFAULT 500, experience_years INTEGER DEFAULT 0, available_days TEXT DEFAULT 'Mon,Tue,Wed,Thu,Fri', available_start TEXT DEFAULT '09:00', available_end TEXT DEFAULT '17:00', profile_photo TEXT, created_at TEXT DEFAULT (datetime('now')))`);
  db.run(`CREATE TABLE IF NOT EXISTS admins (id TEXT PRIMARY KEY, name TEXT NOT NULL, organization TEXT NOT NULL, org_type TEXT DEFAULT 'Hospital', email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now')))`);
  db.run(`CREATE TABLE IF NOT EXISTS appointments (id INTEGER PRIMARY KEY AUTOINCREMENT, patient_id TEXT NOT NULL, doctor_id TEXT NOT NULL, patient_name TEXT, doctor_name TEXT, date TEXT NOT NULL, time_slot TEXT, status TEXT DEFAULT 'booked', notes TEXT, created_at TEXT DEFAULT (datetime('now')))`);
  db.run(`CREATE TABLE IF NOT EXISTS access_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, patient_id TEXT NOT NULL, accessor_id TEXT, accessor_name TEXT, accessor_type TEXT DEFAULT 'doctor', layer_accessed TEXT, purpose TEXT, timestamp TEXT DEFAULT (datetime('now')))`);
  saveDB();
}

// === PATIENT ROUTES ===
app.post('/api/patients/register', upload.single('photo'), async (req, res) => {
  try {
    const { name, dob, phone, blood_group, email, password, gender, address,
      immunization_status, organ_donor_status,
      emergency_contact_name, emergency_contact_relationship, emergency_contact_phone,
      insurance_provider, policy_number, abha_id, scheme_name } = req.body;
    if (!name || !dob || !phone || !blood_group || !email || !password) return res.status(400).json({ error: 'Name, DOB, Phone, Blood Group, Email, and Password are required' });

    const existingEmail = get('SELECT id FROM patients WHERE email = ?', [email]);
    if (existingEmail) return res.status(409).json({ error: 'Email already registered' });

    const patientId = generatePatientId(name, phone);
    const photo = req.file ? `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}` : null;
    const qrUrl = `${req.protocol}://${req.get('host')}/#/patient/${patientId}`;
    const qrCodeDataUrl = await QRCode.toDataURL(qrUrl, { width: 400, margin: 2, color: { dark: '#005d90', light: '#ffffff' } });
    const passwordHash = bcrypt.hashSync(password, 10);

    run('INSERT INTO patients (id,name,dob,phone,blood_group,email,password_hash,gender,address,photo,abha_id,qr_code_url) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      [patientId, name, dob, phone, blood_group, email, passwordHash, gender||null, address||null, photo, abha_id||null, qrCodeDataUrl]);

    let allergies = req.body.allergies || [];
    let conditions = req.body.chronic_conditions || [];
    if (typeof allergies === 'string') allergies = [allergies];
    if (typeof conditions === 'string') conditions = [conditions];

    run('INSERT INTO medical_history (patient_id,allergies,chronic_conditions,immunization_status,organ_donor_status) VALUES (?,?,?,?,?)',
      [patientId, JSON.stringify(allergies), JSON.stringify(conditions), immunization_status || 'Not Updated', organ_donor_status || 'No']);

    if (emergency_contact_name && emergency_contact_phone)
      run('INSERT INTO emergency_contacts (patient_id,name,relationship,phone) VALUES (?,?,?,?)',
        [patientId, emergency_contact_name, emergency_contact_relationship || 'Other', emergency_contact_phone]);

    if (insurance_provider || policy_number)
      run('INSERT INTO insurance (patient_id,provider,policy_number,abha_id,scheme_name) VALUES (?,?,?,?,?)',
        [patientId, insurance_provider||null, policy_number||null, abha_id||null, scheme_name||null]);

    console.log(`✅ Patient registered: ${name} (ID: ${patientId})`);
    res.json({ success: true, patient: { id: patientId, name, phone, email, blood_group, qr_code_url: qrCodeDataUrl } });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Registration failed' }); }
});

app.get('/api/patients/:id/emergency', (req, res) => {
  try {
    const p = get('SELECT p.id,p.name,p.dob,p.blood_group,p.photo,mh.allergies,mh.chronic_conditions FROM patients p LEFT JOIN medical_history mh ON p.id=mh.patient_id WHERE p.id=?', [req.params.id]);
    if (!p) return res.status(404).json({ error: 'Patient not found' });
    const contacts = all('SELECT name,relationship,phone FROM emergency_contacts WHERE patient_id=?', [req.params.id]);
    res.json({ ...p, allergies: JSON.parse(p.allergies||'[]'), chronic_conditions: JSON.parse(p.chronic_conditions||'[]'), emergency_contacts: contacts });
  } catch (err) { res.status(500).json({ error: 'Failed' }); }
});

app.get('/api/patients/:id/clinical', (req, res) => {
  try {
    const p = get('SELECT p.*,mh.allergies,mh.chronic_conditions,mh.immunization_status,mh.organ_donor_status FROM patients p LEFT JOIN medical_history mh ON p.id=mh.patient_id WHERE p.id=?', [req.params.id]);
    if (!p) return res.status(404).json({ error: 'Patient not found' });
    const rxs = all('SELECT * FROM prescriptions WHERE patient_id=? ORDER BY date DESC LIMIT 5', [req.params.id]);
    const contacts = all('SELECT * FROM emergency_contacts WHERE patient_id=?', [req.params.id]);
    const { accessor_id, accessor_name, accessor_type } = req.query;
    if (accessor_id) run("INSERT INTO access_logs (patient_id,accessor_id,accessor_name,accessor_type,layer_accessed,purpose) VALUES (?,?,?,?,'Layer 2 - Clinical','OTP Verified Access')",
      [req.params.id, accessor_id, accessor_name||'Unknown', accessor_type||'doctor']);
    res.json({ ...p, allergies: JSON.parse(p.allergies||'[]'), chronic_conditions: JSON.parse(p.chronic_conditions||'[]'),
      prescriptions: rxs.map(r=>({...r, medications: JSON.parse(r.medications||'[]')})), emergency_contacts: contacts });
  } catch (err) { res.status(500).json({ error: 'Failed' }); }
});

app.get('/api/patients/:id/admin', (req, res) => {
  try {
    const p = get('SELECT p.*,mh.allergies,mh.chronic_conditions,mh.immunization_status,mh.organ_donor_status FROM patients p LEFT JOIN medical_history mh ON p.id=mh.patient_id WHERE p.id=?', [req.params.id]);
    if (!p) return res.status(404).json({ error: 'Patient not found' });
    const rxs = all('SELECT * FROM prescriptions WHERE patient_id=? ORDER BY date DESC LIMIT 5', [req.params.id]);
    const contacts = all('SELECT * FROM emergency_contacts WHERE patient_id=?', [req.params.id]);
    const ins = get('SELECT * FROM insurance WHERE patient_id=?', [req.params.id]);
    const logs = all('SELECT * FROM access_logs WHERE patient_id=? ORDER BY timestamp DESC LIMIT 20', [req.params.id]);
    const { accessor_id, accessor_name } = req.query;
    if (accessor_id) run("INSERT INTO access_logs (patient_id,accessor_id,accessor_name,accessor_type,layer_accessed,purpose) VALUES (?,?,?,'admin','Layer 3 - Admin','Admin Panel Access')",
      [req.params.id, accessor_id, accessor_name||'Admin']);
    res.json({ ...p, allergies: JSON.parse(p.allergies||'[]'), chronic_conditions: JSON.parse(p.chronic_conditions||'[]'),
      prescriptions: rxs.map(r=>({...r, medications: JSON.parse(r.medications||'[]')})), emergency_contacts: contacts, insurance: ins||{}, access_logs: logs });
  } catch (err) { res.status(500).json({ error: 'Failed' }); }
});

app.post('/api/patients/login', (req, res) => {
  try {
    const { phone } = req.body;
    const p = get('SELECT id,name FROM patients WHERE phone=?', [phone]);
    if (!p) return res.status(404).json({ error: 'No patient found with this phone' });
    const otp = generateOTP();
    const otpHash = bcrypt.hashSync(otp, 10);
    const expiresAt = new Date(Date.now()+5*60*1000).toISOString();
    run('INSERT INTO otp_sessions (phone,otp_hash,expires_at,purpose) VALUES (?,?,?,?)', [phone, otpHash, expiresAt, 'patient_login']);
    console.log(`📱 OTP for ${phone}: ${otp}`);
    res.json({ success: true, mock_otp: otp, patient_name: p.name });
  } catch (err) { res.status(500).json({ error: 'Failed' }); }
});

// Patient login via email/password
app.post('/api/patients/login-password', (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
    const patient = get('SELECT * FROM patients WHERE email=?', [email]);
    if (!patient) return res.status(404).json({ error: 'No patient with this email' });
    if (!bcrypt.compareSync(password, patient.password_hash)) return res.status(401).json({ error: 'Invalid password' });
    delete patient.password_hash;
    const history = get('SELECT * FROM medical_history WHERE patient_id=?', [patient.id]);
    const rxs = all('SELECT * FROM prescriptions WHERE patient_id=? ORDER BY date DESC', [patient.id]);
    const contacts = all('SELECT * FROM emergency_contacts WHERE patient_id=?', [patient.id]);
    const logs = all('SELECT * FROM access_logs WHERE patient_id=? ORDER BY timestamp DESC LIMIT 20', [patient.id]);
    const ins = get('SELECT * FROM insurance WHERE patient_id=?', [patient.id]);
    res.json({ success: true, patient: { ...patient,
      medical_history: history ? { ...history, allergies: JSON.parse(history.allergies||'[]'), chronic_conditions: JSON.parse(history.chronic_conditions||'[]') } : null,
      prescriptions: rxs.map(r=>({...r, medications: JSON.parse(r.medications||'[]')})),
      emergency_contacts: contacts, access_logs: logs, insurance: ins||{} } });
  } catch (err) { res.status(500).json({ error: 'Login failed' }); }
});

app.post('/api/patients/verify-otp', (req, res) => {
  try {
    const { phone, otp } = req.body;
    const sessions = all("SELECT * FROM otp_sessions WHERE phone=? AND used=0 AND expires_at>datetime('now') ORDER BY id DESC LIMIT 1", [phone]);
    const session = sessions[0];
    if (!session) return res.status(400).json({ error: 'OTP expired or not found' });
    if (!bcrypt.compareSync(otp, session.otp_hash)) return res.status(400).json({ error: 'Invalid OTP' });
    run('UPDATE otp_sessions SET used=1 WHERE id=?', [session.id]);
    const patient = get('SELECT * FROM patients WHERE phone=?', [phone]);
    const history = get('SELECT * FROM medical_history WHERE patient_id=?', [patient.id]);
    const rxs = all('SELECT * FROM prescriptions WHERE patient_id=? ORDER BY date DESC', [patient.id]);
    const contacts = all('SELECT * FROM emergency_contacts WHERE patient_id=?', [patient.id]);
    const logs = all('SELECT * FROM access_logs WHERE patient_id=? ORDER BY timestamp DESC LIMIT 20', [patient.id]);
    const ins = get('SELECT * FROM insurance WHERE patient_id=?', [patient.id]);
    res.json({ success: true, patient: { ...patient,
      medical_history: history ? { ...history, allergies: JSON.parse(history.allergies||'[]'), chronic_conditions: JSON.parse(history.chronic_conditions||'[]') } : null,
      prescriptions: rxs.map(r=>({...r, medications: JSON.parse(r.medications||'[]')})),
      emergency_contacts: contacts, access_logs: logs, insurance: ins||{} } });
  } catch (err) { res.status(500).json({ error: 'Verification failed' }); }
});

app.put('/api/patients/:id', (req, res) => {
  try {
    const { name, dob, phone, blood_group, gender, address, email, allergies, chronic_conditions, immunization_status, organ_donor_status } = req.body;
    run('UPDATE patients SET name=?,dob=?,phone=?,blood_group=?,gender=?,address=?,email=? WHERE id=?', [name, dob, phone, blood_group, gender||null, address||null, email||null, req.params.id]);
    run('UPDATE medical_history SET allergies=?,chronic_conditions=?,immunization_status=?,organ_donor_status=? WHERE patient_id=?',
      [JSON.stringify(allergies||[]), JSON.stringify(chronic_conditions||[]), immunization_status||'Not Updated', organ_donor_status||'No', req.params.id]);
    // Update emergency contacts
    if (req.body.emergency_contact_name) {
      run('DELETE FROM emergency_contacts WHERE patient_id=?', [req.params.id]);
      run('INSERT INTO emergency_contacts (patient_id,name,relationship,phone) VALUES (?,?,?,?)',
        [req.params.id, req.body.emergency_contact_name, req.body.emergency_contact_relationship||'Other', req.body.emergency_contact_phone||'']);
    }
    // Update insurance
    if (req.body.insurance_provider || req.body.policy_number || req.body.abha_id) {
      const existIns = get('SELECT id FROM insurance WHERE patient_id=?', [req.params.id]);
      if (existIns) run('UPDATE insurance SET provider=?,policy_number=?,abha_id=?,scheme_name=? WHERE patient_id=?',
        [req.body.insurance_provider||null, req.body.policy_number||null, req.body.abha_id||null, req.body.scheme_name||null, req.params.id]);
      else run('INSERT INTO insurance (patient_id,provider,policy_number,abha_id,scheme_name) VALUES (?,?,?,?,?)',
        [req.params.id, req.body.insurance_provider||null, req.body.policy_number||null, req.body.abha_id||null, req.body.scheme_name||null]);
    }
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: 'Update failed' }); }
});

app.post('/api/patients/:id/request-otp', (req, res) => {
  try {
    const p = get('SELECT phone,name FROM patients WHERE id=?', [req.params.id]);
    if (!p) return res.status(404).json({ error: 'Patient not found' });
    const otp = generateOTP();
    run('INSERT INTO otp_sessions (phone,otp_hash,expires_at,purpose) VALUES (?,?,?,?)',
      [p.phone, bcrypt.hashSync(otp, 10), new Date(Date.now()+5*60*1000).toISOString(), 'doctor_access']);
    const { doctor_id, doctor_name } = req.body;
    run("INSERT INTO access_logs (patient_id,accessor_id,accessor_name,accessor_type,layer_accessed,purpose) VALUES (?,?,?,'doctor','Layer 1 - Emergency','QR Scan')",
      [req.params.id, doctor_id||'anonymous', doctor_name||'Unknown']);
    console.log(`📱 Doctor OTP for ${p.name}: ${otp}`);
    res.json({ success: true, mock_otp: otp, patient_phone: p.phone });
  } catch (err) { res.status(500).json({ error: 'Failed' }); }
});

app.post('/api/patients/:id/verify-doctor-otp', (req, res) => {
  try {
    const p = get('SELECT phone FROM patients WHERE id=?', [req.params.id]);
    if (!p) return res.status(404).json({ error: 'Patient not found' });
    const { otp } = req.body;
    const sessions = all("SELECT * FROM otp_sessions WHERE phone=? AND purpose='doctor_access' AND used=0 AND expires_at>datetime('now') ORDER BY id DESC LIMIT 1", [p.phone]);
    const session = sessions[0];
    if (!session) return res.status(400).json({ error: 'OTP expired' });
    if (!bcrypt.compareSync(otp, session.otp_hash)) return res.status(400).json({ error: 'Invalid OTP' });
    run('UPDATE otp_sessions SET used=1 WHERE id=?', [session.id]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: 'Failed' }); }
});

// === DOCTOR ROUTES ===
app.post('/api/doctors/register', (req, res) => {
  try {
    const { name, specialization, hospital, license_number, phone, email, password,
      latitude, longitude, consultation_fee, experience_years, available_days, available_start, available_end } = req.body;
    if (!name||!email||!password) return res.status(400).json({ error: 'Name, email, password required' });
    if (get('SELECT id FROM doctors WHERE email=?', [email])) return res.status(409).json({ error: 'Email exists' });
    const id = uuidv4();
    run(`INSERT INTO doctors (id,name,specialization,hospital,license_number,phone,email,password_hash,latitude,longitude,consultation_fee,experience_years,available_days,available_start,available_end) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, name, specialization, hospital, license_number, phone, email, bcrypt.hashSync(password,10),
       latitude?parseFloat(latitude):null, longitude?parseFloat(longitude):null,
       consultation_fee?parseInt(consultation_fee):500, experience_years?parseInt(experience_years):0,
       available_days||'Mon,Tue,Wed,Thu,Fri', available_start||'09:00', available_end||'17:00']);
    console.log(`👨‍⚕️ Doctor registered: Dr. ${name} (${specialization||'General'})`);
    res.json({ success: true, doctor: { id, name, email, specialization, hospital, latitude, longitude } });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Registration failed' }); }
});

// List doctors (optionally filter nearby)
app.get('/api/doctors/nearby', (req, res) => {
  try {
    const { lat, lng, radius, search } = req.query;
    let docs = all('SELECT id,name,specialization,hospital,phone,email,latitude,longitude,consultation_fee,experience_years,available_days,available_start,available_end,profile_photo,created_at FROM doctors ORDER BY created_at DESC');
    // Haversine distance filter
    if (lat && lng) {
      const userLat = parseFloat(lat), userLng = parseFloat(lng);
      const maxKm = parseFloat(radius) || 10;
      docs = docs.filter(d => {
        if (!d.latitude || !d.longitude) return true; // show anyway if no location
        const R = 6371;
        const dLat = (d.latitude - userLat) * Math.PI / 180;
        const dLng = (d.longitude - userLng) * Math.PI / 180;
        const a = Math.sin(dLat/2)**2 + Math.cos(userLat*Math.PI/180)*Math.cos(d.latitude*Math.PI/180)*Math.sin(dLng/2)**2;
        d.distance_km = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        return d.distance_km <= maxKm;
      }).sort((a,b) => (a.distance_km||0) - (b.distance_km||0));
    }
    // Text search filter
    if (search) {
      const q = search.toLowerCase();
      docs = docs.filter(d => (d.name||'').toLowerCase().includes(q) || (d.specialization||'').toLowerCase().includes(q) || (d.hospital||'').toLowerCase().includes(q));
    }
    res.json({ success: true, doctors: docs });
  } catch (err) { res.status(500).json({ error: 'Failed' }); }
});

app.post('/api/doctors/login', (req, res) => {
  try {
    const { email, password } = req.body;
    const doc = get('SELECT * FROM doctors WHERE email=?', [email]);
    if (!doc) return res.status(404).json({ error: 'Doctor not found' });
    if (!bcrypt.compareSync(password, doc.password_hash)) return res.status(401).json({ error: 'Invalid password' });
    const recent = all('SELECT DISTINCT al.patient_id,p.name as patient_name,al.timestamp,al.layer_accessed FROM access_logs al JOIN patients p ON al.patient_id=p.id WHERE al.accessor_id=? ORDER BY al.timestamp DESC LIMIT 10', [doc.id]);
    delete doc.password_hash;
    res.json({ success: true, doctor: doc, recent_patients: recent });
  } catch (err) { res.status(500).json({ error: 'Failed' }); }
});

app.post('/api/prescriptions', upload.single('lab_report'), (req, res) => {
  try {
    const { patient_id, doctor_id, doctor_name, hospital, medications, notes } = req.body;
    if (!patient_id) return res.status(400).json({ error: 'Patient ID required' });
    if (!get('SELECT id FROM patients WHERE id=?', [patient_id])) return res.status(404).json({ error: 'Patient not found' });
    const lab = req.file ? `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}` : null;
    const labName = req.file ? req.file.originalname : null;
    run('INSERT INTO prescriptions (patient_id,doctor_id,doctor_name,hospital,medications,notes,lab_report,lab_report_name) VALUES (?,?,?,?,?,?,?,?)',
      [patient_id, doctor_id, doctor_name, hospital, typeof medications==='string'?medications:JSON.stringify(medications||[]), notes, lab, labName]);
    run("INSERT INTO access_logs (patient_id,accessor_id,accessor_name,accessor_type,layer_accessed,purpose) VALUES (?,?,?,'doctor','Layer 2','Added Prescription')",
      [patient_id, doctor_id, doctor_name||'Doctor']);
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Failed' }); }
});

// === ADMIN ROUTES ===
app.post('/api/admins/register', (req, res) => {
  try {
    const { name, organization, org_type, email, password } = req.body;
    if (!name||!organization||!email||!password) return res.status(400).json({ error: 'All fields required' });
    if (get('SELECT id FROM admins WHERE email=?', [email])) return res.status(409).json({ error: 'Email exists' });
    const id = uuidv4();
    run('INSERT INTO admins (id,name,organization,org_type,email,password_hash) VALUES (?,?,?,?,?,?)',
      [id, name, organization, org_type||'Hospital', email, bcrypt.hashSync(password, 10)]);
    res.json({ success: true, admin: { id, name, organization, org_type } });
  } catch (err) { res.status(500).json({ error: 'Failed' }); }
});

app.post('/api/admins/login', (req, res) => {
  try {
    const { email, password } = req.body;
    const admin = get('SELECT * FROM admins WHERE email=?', [email]);
    if (!admin) return res.status(404).json({ error: 'Admin not found' });
    if (!bcrypt.compareSync(password, admin.password_hash)) return res.status(401).json({ error: 'Invalid password' });
    const stats = {
      patientCount: get('SELECT COUNT(*) as count FROM patients').count,
      doctorCount: get('SELECT COUNT(*) as count FROM doctors').count,
      prescriptionCount: get('SELECT COUNT(*) as count FROM prescriptions').count
    };
    const patients = all('SELECT id,name,phone,blood_group,created_at FROM patients ORDER BY created_at DESC LIMIT 20');
    const doctors = all('SELECT id,name,specialization,hospital,email FROM doctors ORDER BY created_at DESC');
    const recentLogs = all('SELECT al.*,p.name as patient_name FROM access_logs al LEFT JOIN patients p ON al.patient_id=p.id ORDER BY al.timestamp DESC LIMIT 20');
    delete admin.password_hash;
    res.json({ success: true, admin, stats, patients, doctors, recentLogs });
  } catch (err) { res.status(500).json({ error: 'Failed' }); }
});

// === APPOINTMENT ROUTES ===
app.post('/api/appointments', (req, res) => {
  try {
    const { patient_id, doctor_id, patient_name, doctor_name, date, time_slot, notes } = req.body;
    if (!patient_id || !doctor_id || !date) return res.status(400).json({ error: 'Patient, doctor, and date required' });
    run('INSERT INTO appointments (patient_id,doctor_id,patient_name,doctor_name,date,time_slot,notes) VALUES (?,?,?,?,?,?,?)',
      [patient_id, doctor_id, patient_name, doctor_name, date, time_slot||null, notes||null]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: 'Booking failed' }); }
});

app.get('/api/appointments/:patientId', (req, res) => {
  try {
    const appointments = all('SELECT a.*,d.specialization,d.hospital,d.phone as doctor_phone FROM appointments a LEFT JOIN doctors d ON a.doctor_id=d.id WHERE a.patient_id=? ORDER BY a.date DESC', [req.params.patientId]);
    res.json({ success: true, appointments });
  } catch (err) { res.status(500).json({ error: 'Failed' }); }
});

// Doctor appointments with stats
app.get('/api/doctors/:id/appointments', (req, res) => {
  try {
    const apts = all('SELECT a.*,p.phone as patient_phone FROM appointments a LEFT JOIN patients p ON a.patient_id=p.id WHERE a.doctor_id=? ORDER BY a.date DESC', [req.params.id]);
    const today = new Date().toISOString().split('T')[0];
    const total = apts.length;
    const upcoming = apts.filter(a => a.date >= today && a.status === 'booked').length;
    const pending = apts.filter(a => a.status === 'pending').length;
    res.json({ success: true, appointments: apts, stats: { total, upcoming, pending } });
  } catch (err) { res.status(500).json({ error: 'Failed' }); }
});

// Cancel appointment
app.patch('/api/appointments/:id/cancel', (req, res) => {
  try {
    run('UPDATE appointments SET status=? WHERE id=?', ['cancelled', req.params.id]);
    saveDB();
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: 'Failed' }); }
});

// Update doctor profile & availability
app.put('/api/doctors/:id', (req, res) => {
  try {
    const { name, specialization, hospital, phone, email, consultation_fee, experience_years,
      available_days, available_start, available_end, bio } = req.body;
    run(`UPDATE doctors SET name=?,specialization=?,hospital=?,phone=?,email=?,consultation_fee=?,experience_years=?,available_days=?,available_start=?,available_end=? WHERE id=?`,
      [name, specialization, hospital, phone, email,
       consultation_fee?parseInt(consultation_fee):500, experience_years?parseInt(experience_years):0,
       available_days||'Mon,Tue,Wed,Thu,Fri', available_start||'09:00', available_end||'17:00', req.params.id]);
    saveDB();
    const updated = get('SELECT * FROM doctors WHERE id=?', [req.params.id]);
    delete updated.password_hash;
    res.json({ success: true, doctor: updated });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Update failed' }); }
});

app.get('*', (req, res) => { res.sendFile(path.join(__dirname, 'public', 'index.html')); });

// Start
initDB().then(() => {
  app.listen(PORT, () => console.log(`\n🏥 Universal Health QR running at http://localhost:${PORT}\n`));
}).catch(err => { console.error('DB init failed:', err); process.exit(1); });
