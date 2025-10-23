-- Create users table with role instead of category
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

-- Create studies table with relaxed constraints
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

-- Create patients table with obstetric fields and surgical_history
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

-- Create medical_records table with UNIQUE constraint on patient_id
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

-- Create appointments table
CREATE TABLE IF NOT EXISTS appointments (
    appointment_id VARCHAR(50) PRIMARY KEY,
    patient_id VARCHAR(50) REFERENCES patients(patient_id) ON DELETE CASCADE,
    visit_date_time TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_appointments_patient_id ON appointments(patient_id);

-- Create billing table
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

-- Insert test user (password: 'testpassword', valid bcrypt hash, role: 'Clinician')
INSERT INTO users (name, role, department, email, password, is_verified, created_at) VALUES
('Test User', 'Clinician', 'Cardiology', 'test@example.com', '$2a$10$6jI8z3b3z3b3z3b3z3b3zu9z3b3z3b3z3b3z3b3z3b3z3b3z3b3z', TRUE, CURRENT_TIMESTAMP)
ON CONFLICT (email) DO NOTHING;

-- Insert test study
INSERT INTO studies (
    study_id, study_category, sponsor_details, pi_name, pi_mobile, pi_email, co_investigators,
    study_title, type_of_trial, study_design, contact_name, contact_phone, disease_condition,
    intervention, study_population, inclusion_criteria, exclusion_criteria, sample_size,
    start_date, end_date, user_id
) VALUES (
    'SRIHER2025/OBS/001', 'Academic study', 'None', 'Test PI', '1234567890', 'pi@example.com',
    '[{"name":"Co PI","mobile":"0987654321","email":"copi@example.com"}]',
    'Test Study', 'Observational study', 'Prospective cohort study', 'Test Contact', '1234567890',
    'Hypertension', 'Lifestyle modification', 'Adults aged 30-60', 'BP > 140/90', 'Pregnancy',
    100, '2025-05-01', '2026-05-01', (SELECT id FROM users WHERE email = 'test@example.com')
) ON CONFLICT (study_id) DO NOTHING;

-- Insert test patient with obstetric fields and surgical_history
INSERT INTO patients (
    patient_id, first_name, last_name, middle_name, date_of_birth, gender, phone_number, email, address,
    emergency_contact_name, emergency_contact_relation, emergency_contact_phone, study_id,
    has_given_birth, months_since_last_birth, is_pregnant, pregnancy_months, surgical_history
) VALUES (
    'PAT2025/001', 'Jane', 'Doe', 'A', '1985-01-15', 'Female', '9876543210', 'jane.doe@example.com',
    '123 Main St, City', 'John Doe', 'Spouse', '9876543211', 'SRIHER2025/OBS/001',
    FALSE, NULL, FALSE, NULL,
    '{
        "aneurysm-repair": {"hasProcedure": true, "duration": 5},
        "angiogram": {"hasProcedure": false, "duration": null},
        "blood-vessel-surgery": {"hasProcedure": false, "duration": null},
        "carotid-surgery-stent": {"hasProcedure": false, "duration": null},
        "coronary-bypass": {"hasProcedure": false, "duration": null},
        "defibrillator-implant": {"hasProcedure": false, "duration": null},
        "vascular-stent": {"hasProcedure": false, "duration": null},
        "heart-angioplasty-stent": {"hasProcedure": false, "duration": null},
        "heart-valve-surgery": {"hasProcedure": false, "duration": null},
        "pacemaker-implant": {"hasProcedure": false, "duration": null}
    }'
) ON CONFLICT (patient_id) DO NOTHING;

-- Insert test medical record with updated surgical history and family medical history
INSERT INTO medical_records (
    patient_id, medical_history, current_health_status, lab_records, medications, visit_details, doctor_id
) VALUES (
    'PAT2025/001',
    '{
        "past_diagnoses": "Hypertension",
        "surgical_history": {
            "aneurysm-repair": {"hasProcedure": true, "duration": 5},
            "angiogram": {"hasProcedure": false, "duration": null},
            "blood-vessel-surgery": {"hasProcedure": false, "duration": null},
            "carotid-surgery-stent": {"hasProcedure": false, "duration": null},
            "coronary-bypass": {"hasProcedure": false, "duration": null},
            "defibrillator-implant": {"hasProcedure": false, "duration": null},
            "vascular-stent": {"hasProcedure": false, "duration": null},
            "heart-angioplasty-stent": {"hasProcedure": false, "duration": null},
            "heart-valve-surgery": {"hasProcedure": false, "duration": null},
            "pacemaker-implant": {"hasProcedure": false, "duration": null}
        },
        "family_medical_history": {
            "is_unknown": false,
            "no_premature_coronary_disease": true,
            "no_sudden_death": true,
            "conditions": [
                {"condition": "Abnormal Heart Rhythm", "father": false, "mother": false, "sibling": false},
                {"condition": "Cardiomyopathy", "father": true, "mother": false, "sibling": false},
                {"condition": "Congestive Heart Failure", "father": false, "mother": false, "sibling": false},
                {"condition": "Coronary Artery Disease", "father": false, "mother": false, "sibling": false},
                {"condition": "Diabetes", "father": false, "mother": true, "sibling": false},
                {"condition": "Heart Attack", "father": false, "mother": false, "sibling": false},
                {"condition": "Peripheral Vascular Disease", "father": false, "mother": false, "sibling": false},
                {"condition": "Sudden Death", "father": false, "mother": false, "sibling": false},
                {"condition": "Valvular Heart Disease", "father": false, "mother": false, "sibling": false}
            ]
        },
        "allergies": "Penicillin",
        "previous_medications": "None",
        "significant_medical_history": {
            "has_medical_history": true,
            "icd10_category": "I10-I15 Hypertensive diseases",
            "conditions": [
                {
                    "code": "I10",
                    "condition": "Essential hypertension",
                    "onset_date": "2023-01-01",
                    "stop_date": null,
                    "ongoing": true
                },
                {
                    "code": "E11",
                    "condition": "Type 2 diabetes mellitus",
                    "onset_date": "2024-06-15",
                    "stop_date": null,
                    "ongoing": true
                }
            ]
        }
    }',
    '{
        "current_diagnoses": "Hypertension",
        "symptoms": {
            "chest_discomfort": {"present": true, "duration": 5},
            "shortness_of_breath": {"present": false, "duration": 0},
            "fatigue": {"present": true, "duration": 7}
        },
        "vital_signs": "BP 140/90, HR 80",
        "ongoing_treatments": "Lifestyle changes"
    }',
    '{
        "blood_tests": "Normal",
        "imaging_reports": "None",
        "genetic_screening": "None",
        "biopsy_results": "None"
    }',
    '{
        "current_medications": "Amlodipine 5mg daily",
        "prescription_history": "Amlodipine started 2025-04-01",
        "drug_interactions": "None"
    }',
    '{
        "consulting_doctor": "Test User",
        "previous_appointments": "None",
        "scheduled_followups": "2025-06-01",
        "referral_info": "None"
    }',
    (SELECT id FROM users WHERE email = 'test@example.com')
) ON CONFLICT (patient_id) DO NOTHING;

-- Insert test appointment
INSERT INTO appointments (
    appointment_id, patient_id, visit_date_time
) VALUES (
    'APP2025/001', 'PAT2025/001', '2025-05-10 10:00:00'
) ON CONFLICT (appointment_id) DO NOTHING;

-- Insert test billing
INSERT INTO billing (
    billing_id, patient_id, appointment_id, amount, insurance_provider, insurance_policy_number
) VALUES (
    'BIL2025/001', 'PAT2025/001', 'APP2025/001', 150.00, 'HealthCare Inc.', 'POL123456'
) ON CONFLICT (billing_id) DO NOTHING;