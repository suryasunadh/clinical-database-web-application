const express = require('express');
const { Pool } = require('pg');
const bodyParser = require('body-parser');
const cors = require('cors');
const nodemailer = require('nodemailer');
const bcrypt = require('bcryptjs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const app = express();
const port = 3000;

// Email setup (hardcoded SMTP configuration)
const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false, // Use TLS
    auth: {
        user: 'suryasunadh89@gmail.com',
        pass: 'zokt itnp kshp scmg'
    },
    tls: {
        ciphers: 'SSLv3'
    }
});

// Verify transporter configuration
transporter.verify((error, success) => {
    if (error) {
        console.error('[Server] Transporter verification failed:', error.stack);
    } else {
        console.log('[Server] Transporter is ready to send emails');
    }
});

// Middleware
app.use(bodyParser.json());
app.use(cors());
app.use(express.static('public'));

// Serve index.html
app.get('/', (req, res) => {
    console.log('[Server] Serving index.html');
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Database configuration (hardcoded)
const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'sriher_clinical_trials',
    password: 'Minny#89',
    port: 5432
});

// Test database connection
pool.connect((err) => {
    if (err) {
        console.error('[Server] Database connection error:', err.stack);
        process.exit(1);
    } else {
        console.log('[Server] Connected to PostgreSQL database');
    }
});

// Database initialization and schema check
async function initializeDatabase() {
    try {
        // Create tables if they don't exist
        await pool.query(`
            -- Users table
            CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('Clinician', 'Research Team')),
    department VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    otp VARCHAR(6),
    otp_expiry TIMESTAMP,
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
            CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

            -- Studies table
            CREATE TABLE IF NOT EXISTS studies (
                study_id VARCHAR(50) PRIMARY KEY,
                study_category VARCHAR(50),
                sponsor_details TEXT,
                pi_name VARCHAR(100) NOT NULL,
                pi_mobile VARCHAR(15) NOT NULL,
                pi_email VARCHAR(100) NOT NULL,
                co_investigators JSONB,
                study_title VARCHAR(255) NOT NULL,
                type_of_trial VARCHAR(50) NOT NULL,
                study_design TEXT NOT NULL,
                contact_name VARCHAR(100),
                contact_phone VARCHAR(15),
                disease_condition TEXT DEFAULT 'Not specified',
                intervention TEXT DEFAULT 'Not specified',
                study_population TEXT DEFAULT 'Not specified',
                inclusion_criteria TEXT DEFAULT 'Not specified',
                exclusion_criteria TEXT DEFAULT 'Not specified',
                sample_size INTEGER DEFAULT 0,
                start_date DATE DEFAULT CURRENT_DATE,
                end_date DATE DEFAULT (CURRENT_DATE + INTERVAL '1 year'),
                user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            CREATE INDEX IF NOT EXISTS idx_studies_user_id ON studies(user_id);

            -- Patients table
            CREATE TABLE IF NOT EXISTS patients (
                patient_id VARCHAR(50) PRIMARY KEY,
                first_name VARCHAR(50) NOT NULL,
                last_name VARCHAR(50) NOT NULL,
                middle_name VARCHAR(50),
                date_of_birth DATE,
                gender VARCHAR(20),
                phone_number VARCHAR(15),
                email VARCHAR(100),
                address TEXT,
                emergency_contact_name VARCHAR(100),
                emergency_contact_relation VARCHAR(50),
                emergency_contact_phone VARCHAR(15),
                study_id VARCHAR(50) REFERENCES studies(study_id) ON DELETE CASCADE,
                has_given_birth BOOLEAN,
                months_since_last_birth INTEGER,
                is_pregnant BOOLEAN,
                pregnancy_months INTEGER,
                surgical_history JSONB,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT check_months_since_last_birth CHECK (months_since_last_birth IS NULL OR months_since_last_birth >= 0),
                CONSTRAINT check_pregnancy_months CHECK (pregnancy_months IS NULL OR pregnancy_months BETWEEN 1 AND 9)
            );
            CREATE INDEX IF NOT EXISTS idx_patients_study_id ON patients(study_id);
            CREATE INDEX IF NOT EXISTS idx_patients_email ON patients(email);

            -- Medical Records table
            CREATE TABLE IF NOT EXISTS medical_records (
                record_id SERIAL PRIMARY KEY,
                patient_id VARCHAR(50) UNIQUE REFERENCES patients(patient_id) ON DELETE CASCADE,
                medical_history JSONB,
                current_health_status JSONB,
                lab_records JSONB,
                medications JSONB,
                visit_details JSONB,
                doctor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            CREATE INDEX IF NOT EXISTS idx_medical_records_patient_id ON medical_records(patient_id);
            CREATE INDEX IF NOT EXISTS idx_medical_records_doctor_id ON medical_records(doctor_id);

            -- Appointments table
            CREATE TABLE IF NOT EXISTS appointments (
                appointment_id VARCHAR(50) PRIMARY KEY,
                patient_id VARCHAR(50) REFERENCES patients(patient_id) ON DELETE CASCADE,
                visit_date_time TIMESTAMP NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            CREATE INDEX IF NOT EXISTS idx_appointments_patient_id ON appointments(patient_id);

            -- Billing table
            CREATE TABLE IF NOT EXISTS billing (
                billing_id VARCHAR(50) PRIMARY KEY,
                patient_id VARCHAR(50) REFERENCES patients(patient_id) ON DELETE CASCADE,
                appointment_id VARCHAR(50) REFERENCES appointments(appointment_id) ON DELETE CASCADE,
                amount DECIMAL(10, 2) NOT NULL,
                insurance_provider VARCHAR(100),
                insurance_policy_number VARCHAR(50),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            CREATE INDEX IF NOT EXISTS idx_billing_patient_id ON billing(patient_id);
            CREATE INDEX IF NOT EXISTS idx_billing_appointment_id ON billing(appointment_id);
        `);
        console.log('[Server] Database tables verified/created');

        // Add missing columns to users table
        await pool.query(`
            ALTER TABLE users
                ADD COLUMN IF NOT EXISTS otp VARCHAR(6),
                ADD COLUMN IF NOT EXISTS otp_expiry TIMESTAMP,
                ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT FALSE;
        `);
        console.log('[Server] Users table schema updated');

        // Add missing surgical_history column to patients table
        await pool.query(`
            ALTER TABLE patients
                ADD COLUMN IF NOT EXISTS surgical_history JSONB;
        `);
        console.log('[Server] Patients table schema updated');

        // Verify columns exist in users table
        const userColumnCheck = await pool.query(`
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name = 'users' 
            AND column_name IN ('otp', 'otp_expiry', 'is_verified')
        `);
        const userColumns = userColumnCheck.rows.map(row => row.column_name);
        if (!userColumns.includes('otp') || !userColumns.includes('is_verified')) {
            console.error('[Server] Schema error: users table missing required columns:', {
                has_otp: userColumns.includes('otp'),
                has_otp_expiry: userColumns.includes('otp_expiry'),
                has_is_verified: userColumns.includes('is_verified')
            });
            process.exit(1);
        }
        console.log('[Server] Users table schema verified');

        // Verify surgical_history column exists in patients table
        const patientColumnCheck = await pool.query(`
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name = 'patients' 
            AND column_name = 'surgical_history'
        `);
        if (patientColumnCheck.rows.length === 0) {
            console.error('[Server] Schema error: patients table missing surgical_history column');
            process.exit(1);
        }
        console.log('[Server] Patients table schema verified');
    } catch (err) {
        console.error('[Server] Database initialization error:', err.stack);
        process.exit(1);
    }
}

initializeDatabase();

// Generate 6-digit OTP
const generateOTP = () => {
    return Math.floor(100000 + Math.random() * 900000).toString();
};

// Password validation function
const validatePassword = (password) => {
    const minLength = 8;
    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);

    if (password.length < minLength) {
        return 'Password must be at least 8 characters long';
    }
    if (!hasUpperCase) {
        return 'Password must contain at least one uppercase letter';
    }
    if (!hasLowerCase) {
        return 'Password must contain at least one lowercase letter';
    }
    if (!hasNumber) {
        return 'Password must contain at least one number';
    }
    if (!hasSpecialChar) {
        return 'Password must contain at least one special character';
    }
    return null; // Password is valid
};

// Validation function for Family Medical History
const validateFamilyMedicalHistory = (familyMedicalHistory) => {
    if (!familyMedicalHistory || typeof familyMedicalHistory !== 'object') {
        return 'Family medical history is required';
    }
    const { is_unknown, no_premature_coronary_disease, no_sudden_death, conditions } = familyMedicalHistory;
    
    if (typeof is_unknown !== 'boolean') {
        return 'is_unknown must be a boolean';
    }
    if (typeof no_premature_coronary_disease !== 'boolean') {
        return 'no_premature_coronary_disease must be a boolean';
    }
    if (typeof no_sudden_death !== 'boolean') {
        return 'no_sudden_death must be a boolean';
    }
    
    if (!is_unknown) {
        if (!Array.isArray(conditions) || conditions.length === 0) {
            return 'Conditions array is required when family medical history is not unknown';
        }
        const validConditions = [
            'Abnormal Heart Rhythm', 'Cardiomyopathy', 'Congestive Heart Failure',
            'Coronary Artery Disease', 'Diabetes', 'Heart Attack',
            'Peripheral Vascular Disease', 'Sudden Death', 'Valvular Heart Disease'
        ];
        for (const condition of conditions) {
            if (!condition.condition || !validConditions.includes(condition.condition)) {
                return `Invalid condition: ${condition.condition}`;
            }
            if (typeof condition.father !== 'boolean' ||
                typeof condition.mother !== 'boolean' ||
                typeof condition.sibling !== 'boolean') {
                return `Family member flags for ${condition.condition} must be booleans`;
            }
        }
    } else {
        if (conditions && Array.isArray(conditions) && conditions.length > 0) {
            return 'Conditions should be empty when is_unknown is true';
        }
    }
    return null; // Valid
};

// Validation function for Significant Medical History
const validateSignificantMedicalHistory = (significantMedicalHistory, conditions) => {
    if (!significantMedicalHistory) {
        return 'Significant medical history status is required';
    }
    if (significantMedicalHistory !== 'yes' && significantMedicalHistory !== 'no') {
        return 'Significant medical history must be "yes" or "no"';
    }
    if (significantMedicalHistory === 'yes') {
        if (!Array.isArray(conditions) || conditions.length === 0) {
            return 'At least one condition is required when significant medical history is "yes"';
        }
        const fiveYearsAgo = new Date();
        fiveYearsAgo.setFullYear(fiveYearsAgo.getFullYear() - 5);

        for (const condition of conditions) {
            if (!condition.icd10Code || !condition.condition || !condition.onsetDate) {
                return 'Each condition must have an ICD-10 code, condition, and onset date';
            }
            if (!/^[1-9][0-9]?$/.test(condition.icd10Code) || parseInt(condition.icd10Code) > 22) {
                return `Invalid ICD-10 code: ${condition.icd10Code}`;
            }
            if (typeof condition.condition !== 'string' || condition.condition.trim() === '') {
                return 'Condition must be a non-empty string';
            }
            const onsetDate = new Date(condition.onsetDate);
            if (isNaN(onsetDate.getTime()) || onsetDate > new Date() || onsetDate < fiveYearsAgo) {
                return `Onset date must be within the past 5 years and not in the future: ${condition.onsetDate}`;
            }
            if (condition.stopDate) {
                const stopDate = new Date(condition.stopDate);
                if (isNaN(stopDate.getTime()) || stopDate > new Date() || stopDate < onsetDate) {
                    return `Stop date must be after onset date and not in the future: ${condition.stopDate}`;
                }
            }
            if (condition.unknown && condition.ongoing) {
                return 'Condition cannot be both "unknown" and "ongoing"';
            }
        }
    }
    return null; // Valid
};

// Validation function for Surgical History
const validateSurgicalHistory = (surgicalHistory) => {
    if (!surgicalHistory || typeof surgicalHistory !== 'object') {
        return 'Surgical history is required';
    }

    const validProcedures = [
        'aneurysm-repair', 'angiogram', 'blood-vessel-surgery', 'carotid-surgery-stent',
        'coronary-bypass', 'defibrillator-implant', 'vascular-stent', 'heart-angioplasty-stent',
        'heart-valve-surgery', 'pacemaker-implant'
    ];

    for (const [procedure, data] of Object.entries(surgicalHistory)) {
        // Allow custom procedures with keys like 'custom-procedure-1'
        if (!validProcedures.includes(procedure) && !procedure.startsWith('custom-procedure-')) {
            return `Invalid procedure: ${procedure}`;
        }
        if (!data || typeof data !== 'object') {
            return `Invalid data for procedure: ${procedure}`;
        }
        if (typeof data.hasProcedure !== 'boolean') {
            return `hasProcedure must be a boolean for procedure: ${procedure}`;
        }
        if (data.hasProcedure) {
            if (data.duration == null || typeof data.duration !== 'number' || data.duration < 0) {
                return `Duration must be a non-negative number for procedure: ${procedure}`;
            }
        } else {
            if (data.duration != null) {
                return `Duration must be null when hasProcedure is false for procedure: ${procedure}`;
            }
        }
    }

    return null; // Valid
};

// Test endpoint
app.get('/api/test', (req, res) => {
    console.log('[Server] Test endpoint accessed');
    res.json({ message: 'Server is running' });
});

// Registration endpoint
app.post('/api/register', async (req, res) => {
    const { name, role, department, email, password } = req.body;
    //const ro = role;
    console.log('[Server] Register request for:', email, 'with data:', { name, role, department });
    try {
        if (!name || !role || !department || !email || !password) {
            console.log('[Server] Missing fields:', { name, role, department, email, password });
            return res.status(400).json({ error: 'All fields are required' });
        }

        // Validate role
        if (!['Clinician', 'Research Team'].includes(role)) {
            console.log('[Server] Invalid role:', role);
            return res.status(400).json({ error: 'role must be Clinician or Research Team' });
        }

        // Validate password strength
        const passwordError = validatePassword(password);
        if (passwordError) {
            console.log('[Server] Password validation failed:', passwordError);
            return res.status(400).json({ error: passwordError });
        }

        const otp = generateOTP();
        console.log('[Server] Generated OTP:', otp);
        const hashedPassword = await bcrypt.hash(password, 10);
        console.log('[Server] Password hashed');
        const expiryTime = new Date(Date.now() + 10 * 60 * 1000); // OTP valid for 10 minutes
        const result = await pool.query(
            'INSERT INTO users (name, role, department, email, password, otp, otp_expiry, is_verified) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id',
            [name, role, department, email, hashedPassword, otp, expiryTime, false]
        );
        const userId = result.rows[0].id;
        console.log('[Server] User inserted, ID:', userId);

        const mailOptions = {
            from: '"SRIHER Clinical Trials" <suryasunadh89@gmail.com>',
            to: email,
            subject: 'SRIHER Clinical Trials - Verify Your Email',
            text: `Hello ${name},\n\nPlease verify your email by entering the following OTP: ${otp}\n\nThis OTP is valid for 10 minutes.\n\nBest regards,\nSRIHER Clinical Trials Team`,
            html: `
                <h2>SRIHER Clinical Trials</h2>
                <p>Hello ${name},</p>
                <p>Please verify your email by entering the following OTP:</p>
                <h3>${otp}</h3>
                <p>This OTP is valid for 10 minutes.</p>
                <p>Best regards,<br>SRIHER Clinical Trials Team</p>
            `
        };
        try {
            await transporter.sendMail(mailOptions);
            console.log('[Server] OTP email sent successfully to:', email);
            res.json({ message: 'Registration successful. Please check your email for OTP.', userId, email });
        } catch (emailErr) {
            console.error('[Server] Email sending error for:', email, 'Error:', emailErr.message, 'Code:', emailErr.code, 'Response:', emailErr.response);
            res.status(200).json({ 
                message: `Registration successful, but failed to send OTP email to ${email}. Use this OTP for verification: ${otp}`,
                userId, 
                email,
                otp 
            });
        }
    } catch (err) {
        console.error('[Server] Registration error:', err.stack);
        if (err.code === '23505') {
            console.log('[Server] Duplicate email detected:', email);
            return res.status(400).json({ error: 'Email already exists' });
        } else {
            return res.status(500).json({ error: `Server error: ${err.message}` });
        }
    }
});

// OTP verification endpoint
app.post('/api/verify-otp', async (req, res) => {
    const { email, otp } = req.body;
    console.log('[Server] OTP verification request for:', email);
    try {
        if (!email || !otp) {
            return res.status(400).json({ error: 'Email and OTP are required' });
        }
        const result = await pool.query(
            'SELECT id, otp, otp_expiry, is_verified FROM users WHERE email = $1',
            [email]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }
        const user = result.rows[0];
        if (user.is_verified) {
            return res.status(400).json({ error: 'Email already verified' });
        }
        if (user.otp !== otp) {
            return res.status(400).json({ error: 'Invalid OTP' });
        }
        if (user.otp_expiry < new Date()) {
            return res.status(400).json({ error: 'OTP has expired' });
        }
        await pool.query(
            'UPDATE users SET is_verified = TRUE, otp = NULL, otp_expiry = NULL WHERE id = $1',
            [user.id]
        );
        const mailOptions = {
            from: '"SRIHER Clinical Trials" <suryasunadh89@gmail.com>',
            to: email,
            subject: 'SRIHER Clinical Trials - Email Verification Successful',
            text: `Hello,\n\nYour email has been successfully verified. You can now use the SRIHER Clinical Trials platform at http://localhost:${port}.\n\nBest regards,\nSRIHER Clinical Trials Team`,
            html: `
                <h2>SRIHER Clinical Trials</h2>
                <p>Hello,</p>
                <p>Your email has been successfully verified. You can now use the SRIHER Clinical Trials platform at <a href="http://localhost:${port}">http://localhost:${port}</a>.</p>
                <p>Best regards,<br>SRIHER Clinical Trials Team</p>
            `
        };
        try {
            await transporter.sendMail(mailOptions);
            console.log('[Server] Verification successful email sent to:', email);
        } catch (emailErr) {
            console.error('[Server] Email sending error for verification:', emailErr.message);
        }
        res.json({ message: 'Email verified successfully' });
    } catch (err) {
        console.error('[Server] OTP verification error:', err.stack);
        return res.status(500).json({ error: 'Server error' });
    }
});

app.post('/api/login', async (req, res) => {
    const { email, password, role } = req.body;
    console.log('[Server] Login request for:', email, 'with role:', role);
    try {
        if (!email || !password || !role) {
            console.log('[Server] Missing fields:', { email, password, role });
            return res.status(400).json({ error: 'Email, password, and role are required' });
        }

        if (!['Clinician', 'Research Team'].includes(role)) {
            console.log('[Server] Invalid role:', role);
            return res.status(400).json({ error: 'role must be Clinician or Research Team' });
        }

        const result = await pool.query(
            'SELECT id, role, password, is_verified FROM users WHERE email = $1',
            [email]
        );
        if (result.rows.length === 0) {
            console.log('[Server] User not found:', email);
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        const user = result.rows[0];
        if (!user.is_verified) {
            console.log('[Server] Email not verified for:', email);
            return res.status(401).json({ error: 'Email not verified. Please verify your email first.' });
        }
        if (user.role !== role) {
            console.log('[Server] role mismatch for:', email, 'Stored role:', user.role, 'Provided role:', role);
            return res.status(403).json({ error: `This account is registered as ${user.role}, not ${role}` });
        }
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            console.log('[Server] Invalid password for:', email);
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        console.log('[Server] Login successful for:', email, 'role:', user.role);
        res.json({ userId: user.id, role: user.role });
    } catch (err) {
        console.error('[Server] Login error:', err.stack);
        return res.status(500).json({ error: `Server error: ${err.message}` });
    }
});
// Change password endpoint
app.post('/api/change-password', async (req, res) => {
    const { userId, currentPassword, newPassword } = req.body;
    console.log('[Server] Change password request for user:', userId);
    try {
        if (!userId || !currentPassword || !newPassword) {
            return res.status(400).json({ error: 'All fields are required' });
        }

        // Validate new password strength
        const passwordError = validatePassword(newPassword);
        if (passwordError) {
            console.log('[Server] Password validation failed:', passwordError);
            return res.status(400).json({ error: passwordError });
        }

        const result = await pool.query(
            'SELECT password FROM users WHERE id = $1',
            [userId]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }
        const validPassword = await bcrypt.compare(currentPassword, result.rows[0].password);
        if (!validPassword) {
            return res.status(401).json({ error: 'Current password is incorrect' });
        }
        const hashedNewPassword = await bcrypt.hash(newPassword, 10);
        await pool.query(
            'UPDATE users SET password = $1 WHERE id = $2',
            [hashedNewPassword, userId]
        );
        const userEmail = (await pool.query('SELECT email FROM users WHERE id = $1', [userId])).rows[0].email;
        const mailOptions = {
            from: '"SRIHER Clinical Trials" <suryasunadh89@gmail.com>',
            to: userEmail,
            subject: 'SRIHER Clinical Trials - Password Changed',
            text: `Hello,\n\nYour password has been successfully changed.\n\nIf you did not initiate this change, please contact support immediately.\n\nBest regards,\nSRIHER Clinical Trials Team`,
            html: `
                <h2>SRIHER Clinical Trials</h2>
                <p>Hello,</p>
                <p>Your password has been successfully changed.</p>
                <p>If you did not initiate this change, please contact support immediately.</p>
                <p>Best regards,<br>SRIHER Clinical Trials Team</p>
            `
        };
        try {
            await transporter.sendMail(mailOptions);
            console.log('[Server] Password change email sent for user:', userId);
        } catch (emailErr) {
            console.error('[Server] Email sending error for password change:', emailErr.message);
        }
        res.json({ message: 'Password changed successfully' });
    } catch (err) {
        console.error('[Server] Change password error:', err.stack);
        return res.status(500).json({ error: 'Server error' });
    }
});

// Logout endpoint
app.post('/api/logout', (req, res) => {
    const { userId } = req.body;
    console.log('[Server] Logout request for user:', userId);
    res.json({ message: 'Logged out successfully' });
});

// Create study endpoint
app.post('/api/studies', async (req, res) => {
    const {
        studycategory, sponsorDetails, piName, piMobile, piEmail, coInvestigators,
        studyTitle, typeOfTrial, studyDesign, contactName, contactPhone,
        diseaseCondition, intervention, studyPopulation, inclusionCriteria,
        exclusionCriteria, sampleSize, startDate, endDate, userId
    } = req.body;

    console.log('[Server] Create study request by user:', userId, 'with data:', req.body);
    try {
        // Required fields
        const requiredFields = { piName, piMobile, piEmail, studyTitle, typeOfTrial, studyDesign, userId };
        const missingFields = Object.keys(requiredFields).filter(key => !requiredFields[key] || requiredFields[key] === '');
        if (missingFields.length > 0) {
            console.log('[Server] Missing required fields:', missingFields);
            return res.status(400).json({ error: `Missing required fields: ${missingFields.join(', ')}` });
        }

        // Validate userId and role
        const userCheck = await pool.query('SELECT id, role FROM users WHERE id = $1', [parseInt(userId)]);
        if (userCheck.rows.length === 0) {
            console.log('[Server] Invalid userId:', userId);
            return res.status(400).json({ error: 'Invalid userId: User does not exist' });
        }
        const userrole = userCheck.rows[0].role;
        if (userrole !== 'Research Team') {
            console.log('[Server] role-based access denied for user:', userId, 'role:', userrole);
            return res.status(403).json({ error: 'Study creation is restricted to Research Team' });
        }

        // Normalize and validate coInvestigators
        let normalizedCoInvestigators = null;
        if (coInvestigators && Array.isArray(coInvestigators)) {
            normalizedCoInvestigators = coInvestigators.map(coi => {
                if (typeof coi !== 'object' || coi === null) {
                    console.warn('[Server] Invalid co-investigator entry:', coi);
                    return null;
                }
                return {
                    name: typeof coi.name === 'string' ? coi.name.trim() : '',
                    mobile: typeof coi.mobile === 'string' ? coi.mobile.trim() : '',
                    email: typeof coi.email === 'string' ? coi.email.trim() : ''
                };
            }).filter(coi => coi && coi.name);
        }
        const coInvestigatorsJson = normalizedCoInvestigators && normalizedCoInvestigators.length > 0 ? JSON.stringify(normalizedCoInvestigators) : null;
        console.log('[Server] Co-investigators JSON:', coInvestigatorsJson);

        // Generate studyId
        const year = new Date().getFullYear();
        const roleCode = { 'Observational study': 'OBS', 'Interventional study': 'INT', 'Registry': 'REG' }[typeOfTrial] || 'UNK';
        const countResult = await pool.query(
            'SELECT COUNT(*) FROM studies WHERE type_of_trial = $1 AND EXTRACT(YEAR FROM created_at) = $2',
            [typeOfTrial, year]
        );
        const studyNumber = (parseInt(countResult.rows[0].count) + 1).toString().padStart(3, '0');
        const studyId = `SRIHER${year}/${roleCode}/${studyNumber}`;

        // Insert study
        console.log('[Server] Inserting study:', studyId);
        await pool.query(
            `INSERT INTO studies (
                study_id, study_category, sponsor_details, pi_name, pi_mobile, pi_email, co_investigators,
                study_title, type_of_trial, study_design, contact_name, contact_phone, disease_condition,
                intervention, study_population, inclusion_criteria, exclusion_criteria, sample_size,
                start_date, end_date, user_id
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)`,
            [
                studyId,
                studycategory || null,
                sponsorDetails || null,
                piName,
                piMobile,
                piEmail,
                coInvestigatorsJson,
                studyTitle,
                typeOfTrial,
                studyDesign,
                contactName || piName,
                contactPhone || piMobile,
                diseaseCondition || 'Not specified',
                intervention || 'Not specified',
                studyPopulation || 'Not specified',
                inclusionCriteria || 'Not specified',
                exclusionCriteria || 'Not specified',
                parseInt(sampleSize) || 0,
                startDate || new Date().toISOString().split('T')[0],
                endDate || new Date(new Date().setFullYear(new Date().getFullYear() + 1)).toISOString().split('T')[0],
                parseInt(userId)
            ]
        );
        console.log('[Server] Study created:', studyId);
        res.json({ studyId, message: 'Study created successfully' });
    } catch (err) {
        console.error('[Server] Study creation error:', err.stack);
        return res.status(400).json({ error: `Error creating study: ${err.message}` });
    }
});

// Get studies by userId
app.get('/api/studies/:userId', async (req, res) => {
    const { userId } = req.params;
    console.log('[Server] Fetching studies for user:', userId);
    try {
        const result = await pool.query(
            'SELECT study_id, study_title FROM studies WHERE user_id = $1',
            [userId]
        );
        res.json(result.rows);
    } catch (err) {
        console.error('[Server] Error fetching studies:', err.stack);
        return res.status(500).json({ error: 'Error fetching studies' });
    }
});

// Create patient endpoint
app.post('/api/patients', async (req, res) => {
    const {
        studyId, firstName, lastName, middleName, dateOfBirth, gender, phoneNumber, email, address,
        emergencyContactName, emergencyContactRelation, emergencyContactPhone,
        pastDiagnoses, surgicalHistory, familyMedicalHistory, allergies, previousMedications,
        significantMedicalHistory, conditions,
        currentDiagnoses, symptoms, vitalSigns, ongoingTreatments,
        bloodTests, imagingReports, geneticScreening, biopsyResults,
        currentMedications, prescriptionHistory, drugInteractions,
        consultingDoctor, previousAppointments, scheduledFollowups, referralInfo, userId,
        hasGivenBirth, monthsSinceLastBirth, isPregnant, pregnancyMonths
    } = req.body;

    console.log('[Server] Create patient request for study:', studyId, 'by user:', userId);
    try {
        const requiredFields = { studyId, firstName, lastName, userId, surgicalHistory, familyMedicalHistory };
        const missingFields = Object.keys(requiredFields).filter(key => !requiredFields[key]);
        if (missingFields.length > 0) {
            return res.status(400).json({ error: `Missing required fields: ${missingFields.join(', ')}` });
        }

        const studyCheck = await pool.query('SELECT study_id FROM studies WHERE study_id = $1', [studyId]);
        if (studyCheck.rows.length === 0) {
            return res.status(400).json({ error: 'Invalid studyId' });
        }
        const userCheck = await pool.query('SELECT id, role FROM users WHERE id = $1', [parseInt(userId)]);
        if (userCheck.rows.length === 0) {
            return res.status(400).json({ error: 'Invalid userId' });
        }
        const userrole = userCheck.rows[0].role;
        if (userrole !== 'Clinician') {
            console.log('[Server] role-based access denied for user:', userId, 'role:', userrole);
            return res.status(403).json({ error: 'Patient creation is restricted to Clinicians' });
        }

        // Validate surgical history
        const surgicalHistoryError = validateSurgicalHistory(surgicalHistory);
        if (surgicalHistoryError) {
            console.log('[Server] Surgical history validation failed:', surgicalHistoryError);
            return res.status(400).json({ error: surgicalHistoryError });
        }

        // Validate family medical history
        const familyMedHistoryError = validateFamilyMedicalHistory(familyMedicalHistory);
        if (familyMedHistoryError) {
            console.log('[Server] Family medical history validation failed:', familyMedHistoryError);
            return res.status(400).json({ error: familyMedHistoryError });
        }

        // Validate significant medical history
        const sigMedHistoryError = validateSignificantMedicalHistory(significantMedicalHistory, conditions);
        if (sigMedHistoryError) {
            console.log('[Server] Significant medical history validation failed:', sigMedHistoryError);
            return res.status(400).json({ error: sigMedHistoryError });
        }

        // Validate obstetric history for female patients
        let obstetricData = {
            has_given_birth: null,
            months_since_last_birth: null,
            is_pregnant: null,
            pregnancy_months: null
        };
        if (gender === 'Female') {
            obstetricData.has_given_birth = hasGivenBirth || false;
            obstetricData.is_pregnant = isPregnant || false;
            if (hasGivenBirth) {
                const months = parseInt(monthsSinceLastBirth);
                if (isNaN(months) || months < 0) {
                    return res.status(400).json({ error: 'Months since last birth must be a non-negative number' });
                }
                obstetricData.months_since_last_birth = months;
            }
            if (isPregnant) {
                const months = parseInt(pregnancyMonths);
                if (isNaN(months) || months < 1 || months > 9) {
                    return res.status(400).json({ error: 'Pregnancy months must be between 1 and 9' });
                }
                obstetricData.pregnancy_months = months;
            }
        }

        // Validate symptoms
        let validatedSymptoms = {};
        if (symptoms && typeof symptoms === 'object') {
            for (const [symptom, data] of Object.entries(symptoms)) {
                if (typeof data !== 'object' || data === null ||
                    typeof data.present !== 'boolean' ||
                    typeof data.duration !== 'number' || data.duration < 0) {
                    return res.status(400).json({ error: `Invalid data for symptom: ${symptom}` });
                }
                validatedSymptoms[symptom] = data;
            }
        }

        // Insert patient
        const patientId = `PAT${new Date().getFullYear()}/${uuidv4().slice(0, 3).toUpperCase()}`;
        await pool.query(
            `INSERT INTO patients (
                patient_id, first_name, last_name, middle_name, date_of_birth, gender, phone_number, email, address,
                emergency_contact_name, emergency_contact_relation, emergency_contact_phone, study_id,
                has_given_birth, months_since_last_birth, is_pregnant, pregnancy_months, surgical_history
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)`,
            [
                patientId, firstName, lastName, middleName || null, dateOfBirth || null, gender || null,
                phoneNumber || null, email || null, address || null, emergencyContactName || null,
                emergencyContactRelation || null, emergencyContactPhone || null, studyId,
                obstetricData.has_given_birth, obstetricData.months_since_last_birth,
                obstetricData.is_pregnant, obstetricData.pregnancy_months,
                JSON.stringify(surgicalHistory)
            ]
        );

        // Sanitize inputs for JSONB fields
        const sanitizeInput = (value) => {
            if (value === null || value === undefined) return '';
            if (typeof value === 'string') return value.trim();
            if (typeof value === 'object') return value;
            try {
                return JSON.stringify(value);
            } catch (e) {
                console.error('[Server] Error sanitizing input:', value, e);
                return '';
            }
        };

        // Prepare medical history
        const medicalHistory = {
            past_diagnoses: sanitizeInput(pastDiagnoses),
            surgical_history: surgicalHistory,
            family_medical_history: familyMedicalHistory,
            allergies: sanitizeInput(allergies),
            previous_medications: sanitizeInput(previousMedications),
            significant_medical_history: significantMedicalHistory || 'no',
            conditions: significantMedicalHistory === 'yes' ? (conditions || []) : []
        };
        const currentHealthStatus = {
            current_diagnoses: sanitizeInput(currentDiagnoses),
            symptoms: validatedSymptoms,
            vital_signs: sanitizeInput(vitalSigns),
            ongoing_treatments: sanitizeInput(ongoingTreatments)
        };
        const labRecords = {
            blood_tests: sanitizeInput(bloodTests),
            imaging_reports: sanitizeInput(imagingReports),
            genetic_screening: sanitizeInput(geneticScreening),
            biopsy_results: sanitizeInput(biopsyResults)
        };
        const medications = {
            current_medications: sanitizeInput(currentMedications),
            prescription_history: sanitizeInput(prescriptionHistory),
            drug_interactions: sanitizeInput(drugInteractions)
        };
        const visitDetails = {
            consulting_doctor: sanitizeInput(consultingDoctor),
            previous_appointments: sanitizeInput(previousAppointments),
            scheduled_followups: sanitizeInput(scheduledFollowups),
            referral_info: sanitizeInput(referralInfo)
        };

        // Insert medical record
        await pool.query(
            `INSERT INTO medical_records (
                patient_id, medical_history, current_health_status, lab_records, medications, visit_details, doctor_id
            ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
                patientId,
                JSON.stringify(medicalHistory),
                JSON.stringify(currentHealthStatus),
                JSON.stringify(labRecords),
                JSON.stringify(medications),
                JSON.stringify(visitDetails),
                parseInt(userId)
            ]
        );

        console.log('[Server] Patient created:', patientId);
        res.json({ patientId, message: 'Patient created successfully' });
    } catch (err) {
        console.error('[Server] Patient creation error:', err.stack);
        return res.status(400).json({ error: `Error creating patient: ${err.message}` });
    }
});

// Get study details endpoint
app.get('/api/study/:studyId', async (req, res) => {
    const { studyId } = req.params;
    console.log('[Server] Fetching study:', studyId);
    try {
        // Fetch study
        const studyResult = await pool.query(
            'SELECT * FROM studies WHERE study_id = $1',
            [studyId]
        );
        if (studyResult.rows.length === 0) {
            console.log('[Server] Study not found:', studyId);
            return res.status(404).json({ error: `Study not found: ${studyId}` });
        }
        let study = studyResult.rows[0];
        console.log('[Server] Study fetched:', study.study_id, 'Title:', study.study_title);

        // Parse co_investigators
        try {
            study.co_investigators = study.co_investigators ? JSON.parse(study.co_investigators) : [];
            console.log('[Server] Co-investigators parsed:', study.co_investigators.length, 'items');
        } catch (parseErr) {
            console.error('[Server] Error parsing co_investigators for study:', studyId, 'Value:', study.co_investigators, 'Error:', parseErr.stack);
            study.co_investigators = [];
        }

        // Fetch patients
        const patientResult = await pool.query(`
            SELECT p.*, mr.medical_history, mr.current_health_status, mr.lab_records, mr.medications, mr.visit_details
            FROM patients p
            LEFT JOIN medical_records mr ON p.patient_id = mr.patient_id
            WHERE p.study_id = $1
        `, [studyId]);
        console.log('[Server] Patients fetched:', patientResult.rows.length, 'patients');

        // Process patients
        const patients = patientResult.rows.map(row => {
            const parseJsonField = (field, fieldName) => {
                if (!field) return {};
                try {
                    return typeof field === 'object' ? field : JSON.parse(field);
                } catch (e) {
                    console.error(`[Server] Error parsing ${fieldName} for patient ${row.patient_id}:`, e.message);
                    return {};
                }
            };
            const patient = {
                ...row,
                medical_history: parseJsonField(row.medical_history, 'medical_history'),
                current_health_status: parseJsonField(row.current_health_status, 'current_health_status'),
                lab_records: parseJsonField(row.lab_records, 'lab_records'),
                medications: parseJsonField(row.medications, 'medications'),
                visit_details: parseJsonField(row.visit_details, 'visit_details'),
                surgical_history: parseJsonField(row.surgical_history, 'surgical_history')
            };
            if (row.gender === 'Female') {
                patient.obstetric_history = {
                    has_given_birth: row.has_given_birth,
                    months_since_last_birth: row.months_since_last_birth,
                    is_pregnant: row.is_pregnant,
                    pregnancy_months: row.pregnancy_months
                };
            }
            return patient;
        });
        console.log('[Server] Patients processed:', patients.length, 'patients');

        // Return response
        res.json({ ...study, patients });
    } catch (err) {
        console.error('[Server] Error fetching study:', studyId, 'Error:', err.stack);
        return res.status(500).json({ error: `Error fetching study details: ${err.message}` });
    }
});

app.listen(port, () => {
    console.log(`[Server] Server running at http://localhost:${port}`);
}).on('error', (err) => {
    console.error('[Server] Server error:', err.stack);
    if (err.code === 'EADDRINUSE') {
        console.error(`[Server] Port ${port} is in use.`);
    }
});
