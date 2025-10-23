'use strict';

const BASE_URL = 'http://localhost:3000'; // Update for production (e.g., use env variable)
let userId = localStorage.getItem('userId');
let currentStudyId = null;

// Define ICD-10 code chapters with numbers and names
const icd10Codes = [
    { code: "1", name: "Certain infectious and parasitic diseases" },
    { code: "2", name: "Neoplasms" },
    { code: "3", name: "Diseases of the blood and blood-forming organs" },
    { code: "4", name: "Endocrine, nutritional and metabolic diseases" },
    { code: "5", name: "Mental, Behavioral and Neurodevelopmental disorders" },
    { code: "6", name: "Diseases of the nervous system" },
    { code: "7", name: "Diseases of the eye and adnexa" },
    { code: "8", name: "Diseases of the ear and mastoid process" },
    { code: "9", name: "Diseases of the circulatory system" },
    { code: "10", name: "Diseases of the respiratory system" },
    { code: "11", name: "Diseases of the digestive system" },
    { code: "12", name: "Diseases of the skin and subcutaneous tissue" },
    { code: "13", name: "Diseases of the musculoskeletal system and connective tissue" },
    { code: "14", name: "Diseases of the genitourinary system" },
    { code: "15", name: "Pregnancy, childbirth and the puerperium" },
    { code: "16", name: "Certain conditions originating in the perinatal period" },
    { code: "17", name: "Congenital malformations, deformations and chromosomal abnormalities" },
    { code: "18", name: "Symptoms, signs and abnormal clinical and laboratory findings" },
    { code: "19", name: "Injury, poisoning and certain other consequences of external causes" },
    { code: "20", name: "External causes of morbidity" },
    { code: "21", name: "Factors influencing health status and contact with health services" },
    { code: "22", name: "Codes for special purposes" }
];

// Define family medical history conditions
const familyMedicalConditions = [
    'Abnormal Heart Rhythm',
    'Cardiomyopathy',
    'Congestive Heart Failure',
    'Coronary Artery Disease',
    'Diabetes',
    'Heart Attack',
    'Peripheral Vascular Disease',
    'Sudden Death',
    'Valvular Heart Disease'
];

document.addEventListener('DOMContentLoaded', () => {
    console.log('[Client] Script loaded, userId:', userId);
    try {
        if (userId) {
            updateStudyList();
            populateStudyDropdown();
            toggleSection('dashboard-section');
        } else {
            toggleSection('login-section');
        }
        // Attach event listener for adding custom symptoms
        const addCustomSymptomBtn = document.getElementById('add-custom-symptom-btn');
        if (!addCustomSymptomBtn) {
            console.warn('[Client] Custom symptom button not found');
        } else {
            addCustomSymptomBtn.addEventListener('click', addCustomSymptom);
        }
        // Attach event listeners for symptom radio buttons to toggle duration inputs
        document.querySelectorAll('.symptom-yes, .symptom-no').forEach(radio => {
            radio.addEventListener('change', toggleSymptomDuration);
        });
        // Attach event listeners for Significant Medical History radio buttons
        const sigMedHistoryRadios = document.querySelectorAll('input[name="significant-medical-history"]');
        sigMedHistoryRadios.forEach(radio => {
            radio.addEventListener('change', toggleSignificantMedicalHistoryTable);
        });
        // Attach event listener for adding condition rows
        const addConditionBtn = document.getElementById('add-condition-btn');
        if (addConditionBtn) {
            addConditionBtn.addEventListener('click', addConditionRow);
        } else {
            console.warn('[Client] Add condition button not found');
        }
        // Attach event listener for family medical history unknown checkbox
        const familyMedHistoryUnknown = document.getElementById('family-medical-history-unknown');
        if (familyMedHistoryUnknown) {
            familyMedHistoryUnknown.addEventListener('change', toggleFamilyMedicalHistoryTable);
        } else {
            console.warn('[Client] Family medical history unknown checkbox not found');
        }
        // Ensure only one checkbox (Yes/No) is checked at a time for surgical history
        document.querySelectorAll('[id*="-yes"], [id*="-no"]').forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                const [prefix, procedure, type] = e.target.id.split('-');
                const otherType = type === 'yes' ? 'no' : 'yes';
                const otherCheckbox = document.getElementById(`surgical-${procedure}-${otherType}`);
                if (e.target.checked && otherCheckbox.checked) {
                    otherCheckbox.checked = false;
                }
            });
        });
    } catch (err) {
        console.error('[Client] Error initializing page:', err);
        alert('Failed to load page. Check console for details.');
    }
});

function toggleSection(sectionId) {
    console.log('[Client] Toggling section:', sectionId);
    try {
        document.querySelectorAll('.form-section').forEach(section => {
            section.classList.remove('active');
        });
        const section = document.getElementById(sectionId);
        if (!section) {
            console.error('[Client] Section not found:', sectionId);
            return;
        }
        section.classList.add('active');
    } catch (err) {
        console.error('[Client] Error toggling section:', err);
    }
}

function addCoInvestigator() {
    try {
        const container = document.getElementById('coi-container');
        if (!container) {
            console.warn('[Client] Co-investigator container not found');
            return;
        }
        const entry = document.createElement('div');
        entry.className = 'coi-entry space-y-2';
        entry.innerHTML = `
            <input type="text" name="coi-name[]" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500" placeholder="Name">
            <input type="tel" name="coi-mobile[]" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500" placeholder="Mobile No" pattern="[0-9]{10}" title="Enter a 10-digit phone number">
            <input type="email" name="coi-email[]" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500" placeholder="Email">
            <button type="button" onclick="this.parentElement.remove()" class="px-2 py-1 bg-red-500 text-white rounded hover:bg-red-600">Remove</button>
        `;
        const addButton = container.querySelector('button');
        if (!addButton) {
            console.warn('[Client] Add co-investigator button not found');
            return;
        }
        container.insertBefore(entry, addButton);
    } catch (err) {
        console.error('[Client] Error adding co-investigator:', err);
    }
}

function validateWordCount(textarea, maxWords) {
    try {
        const text = textarea.value.trim();
        const wordCount = text ? text.split(/\s+/).length : 0;
        const countDisplay = document.getElementById(`${textarea.id}-word-count`);
        if (!countDisplay) {
            console.warn('[Client] Word count display not found for:', textarea.id);
            return;
        }
        countDisplay.textContent = `${wordCount}/${maxWords} words`;
        if (wordCount > maxWords) {
            textarea.value = text.split(/\s+/).slice(0, maxWords).join(' ');
            countDisplay.textContent = `${maxWords}/${maxWords} words`;
        }
    } catch (err) {
        console.error('[Client] Error validating word count:', err);
    }
}

async function populateStudyDropdown() {
    if (!userId) return;
    try {
        console.log('[Client] Fetching studies for dropdown, user:', userId);
        const response = await fetch(`${BASE_URL}/api/studies/${userId}`);
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        let studies;
        try {
            studies = await response.json();
        } catch (jsonErr) {
            throw new Error('Failed to parse server response');
        }
        const select = document.getElementById('patient-study-id');
        if (!select) {
            console.warn('[Client] Study dropdown not found');
            return;
        }
        select.innerHTML = '<option value="">Select Study</option>';
        if (Array.isArray(studies) && studies.length > 0) {
            studies.forEach(study => {
                const option = document.createElement('option');
                option.value = study.study_id;
                option.textContent = `${study.study_id}: ${study.study_title}`;
                select.appendChild(option);
            });
        } else {
            console.log('[Client] No studies available for dropdown');
        }
    } catch (err) {
        console.error('[Client] Error fetching studies for dropdown:', err.message);
        alert('Failed to load studies for patient form: ' + err.message);
    }
}

function showCreatePatientForStudy() {
    console.log('[Client] Navigating to create patient for study:', currentStudyId);
    try {
        toggleSection('create-patient-section');
        const studySelect = document.getElementById('patient-study-id');
        if (currentStudyId && studySelect) {
            studySelect.value = currentStudyId;
        }
    } catch (err) {
        console.error('[Client] Error navigating to create patient:', err);
    }
}

function toggleSymptomDuration(event) {
    try {
        const radio = event.target;
        const row = radio.closest('tr');
        const durationInput = row.querySelector('.symptom-duration');
        if (!durationInput) {
            console.error('[Client] Duration input not found in row:', row);
            return;
        }
        if (radio.classList.contains('symptom-yes') && radio.checked) {
            durationInput.disabled = false;
            durationInput.classList.remove('bg-gray-100');
            durationInput.focus();
        } else if (radio.classList.contains('symptom-no') && radio.checked) {
            durationInput.disabled = true;
            durationInput.classList.add('bg-gray-100');
            durationInput.value = '';
        }
    } catch (err) {
        console.error('[Client] Error toggling symptom duration:', err);
    }
}

function toggleSignificantMedicalHistoryTable() {
    try {
        const yesRadio = document.querySelector('input[name="significant-medical-history"][value="yes"]');
        const tableContainer = document.getElementById('significant-medical-history-table-container');
        if (!tableContainer) {
            console.warn('[Client] Significant medical history table container not found');
            return;
        }
        if (yesRadio.checked) {
            tableContainer.classList.remove('hidden');
        } else {
            tableContainer.classList.add('hidden');
            // Clear condition rows when "No" is selected
            const tbody = document.getElementById('significant-medical-history-rows');
            if (tbody) {
                tbody.innerHTML = '';
            }
        }
    } catch (err) {
        console.error('[Client] Error toggling significant medical history table:', err);
    }
}

function toggleFamilyMedicalHistoryTable() {
    try {
        const unknownCheckbox = document.getElementById('family-medical-history-unknown');
        const tableContainer = document.getElementById('family-medical-history-table-container');
        const coronaryCheckbox = document.getElementById('no-premature-coronary-disease');
        const suddenDeathCheckbox = document.getElementById('no-sudden-death');
        if (!tableContainer || !coronaryCheckbox || !suddenDeathCheckbox) {
            console.warn('[Client] Family medical history elements not found');
            return;
        }
        if (unknownCheckbox.checked) {
            tableContainer.classList.add('hidden');
            coronaryCheckbox.disabled = true;
            suddenDeathCheckbox.disabled = true;
            // Clear table checkboxes
            document.querySelectorAll('#family-medical-history-table input[type="checkbox"]').forEach(cb => {
                cb.checked = false;
            });
        } else {
            tableContainer.classList.remove('hidden');
            coronaryCheckbox.disabled = false;
            suddenDeathCheckbox.disabled = false;
        }
    } catch (err) {
        console.error('[Client] Error toggling family medical history table:', err);
    }
}

function addConditionRow() {
    try {
        const tbody = document.getElementById('significant-medical-history-rows');
        if (!tbody) {
            throw new Error('Significant medical history table body not found');
        }
        const row = document.createElement('tr');
        row.innerHTML = `
            <td class="border px-4 py-2">
                <select name="icd10-code[]" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500" required>
                    <option value="">Select ICD-10 Code</option>
                    ${icd10Codes.map(code => `<option value="${code.code}">${code.code} - ${code.name}</option>`).join('')}
                </select>
            </td>
            <td class="border px-4 py-2">
                <input type="text" name="condition[]" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500" placeholder="Condition" required>
            </td>
            <td class="border px-4 py-2">
                <input type="date" name="onset-date[]" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500" required>
            </td>
            <td class="border px-4 py-2">
                <input type="date" name="stop-date[]" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500">
            </td>
            <td class="border px-4 py-2 text-center">
                <input type="checkbox" name="unknown-stop-date[]" class="mt-1">
            </td>
            <td class="border px-4 py-2 text-center">
                <input type="checkbox" name="ongoing-stop-date[]" class="mt-1">
            </td>
            <td class="border px-4 py-2">
                <button type="button" class="px-2 py-1 bg-red-500 text-white rounded hover:bg-red-600 remove-condition-btn">Remove</button>
            </td>
        `;
        tbody.appendChild(row);
        const removeBtn = row.querySelector('.remove-condition-btn');
        if (removeBtn) {
            removeBtn.addEventListener('click', () => row.remove());
        }
        console.log('[Client] Added condition row');
    } catch (err) {
        console.error('[Client] Error adding condition row:', err.message);
        alert('Failed to add condition: ' + err.message);
    }
}

function addCustomSymptom() {
    try {
        const customSymptomInput = document.getElementById('custom-symptom-input');
        if (!customSymptomInput) {
            throw new Error('Custom symptom input field not found');
        }
        const symptomName = customSymptomInput.value.trim();
        if (!symptomName) {
            alert('Please enter a symptom name.');
            return;
        }
        if (symptomName.length > 100) {
            alert('Symptom name cannot exceed 100 characters.');
            return;
        }
        if (!/^[a-zA-Z\s]+$/.test(symptomName)) {
            alert('Symptom name can only contain letters and spaces.');
            return;
        }
        const symptomId = symptomName.toLowerCase().replace(/\s+/g, '_');
        const tableBody = document.getElementById('symptoms-table-body');
        if (!tableBody) {
            throw new Error('Symptoms table body not found');
        }
        const existingSymptoms = Array.from(tableBody.querySelectorAll('tr')).map(row => 
            row.cells[0].textContent.trim().toLowerCase()
        );
        if (existingSymptoms.includes(symptomName.toLowerCase())) {
            alert('A symptom with this name already exists.');
            return;
        }
        const row = document.createElement('tr');
        row.className = 'hover:bg-gray-50';
        row.innerHTML = `
            <td class="border border-gray-300 px-4 py-2 text-gray-800">${symptomName}</td>
            <td class="border border-gray-300 px-4 py-2 text-center">
                <input type="radio" name="${symptomId}" value="yes" class="symptom-yes" data-symptom="${symptomId}">
            </td>
            <td class="border border-gray-300 px-4 py-2 text-center">
                <input type="radio" name="${symptomId}" value="no" class="symptom-no" data-symptom="${symptomId}" checked>
            </td>
            <td class="border border-gray-300 px-4 py-2">
                <input type="number" id="${symptomId}_duration" class="symptom-duration mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 bg-gray-100" min="0" step="1" disabled>
            </td>
            <td class="border border-gray-300 px-4 py-2 text-center">
                <button type="button" class="remove-symptom-btn px-2 py-1 bg-red-500 text-white rounded hover:bg-red-600">Remove</button>
            </td>
        `;
        tableBody.appendChild(row);
        row.querySelectorAll('.symptom-yes, .symptom-no').forEach(radio => {
            radio.addEventListener('change', toggleSymptomDuration);
        });
        const removeBtn = row.querySelector('.remove-symptom-btn');
        if (removeBtn) {
            removeBtn.addEventListener('click', () => removeCustomSymptom(row));
        }
        customSymptomInput.value = '';
        console.log('[Client] Added custom symptom:', symptomName);
    } catch (err) {
        console.error('[Client] Error adding custom symptom:', err.message);
        alert(`Failed to add custom symptom: ${err.message}`);
    }
}

function removeCustomSymptom(row) {
    try {
        if (!row || !row.parentElement) {
            throw new Error('Invalid row provided for removal');
        }
        row.remove();
        console.log('[Client] Removed custom symptom row');
    } catch (err) {
        console.error('[Client] Error removing custom symptom:', err.message);
        alert('Failed to remove symptom. Check console for details.');
    }
}

function collectSymptomsData() {
    try {
        const symptoms = {};
        const symptomRows = document.querySelectorAll('#symptoms-table-body tr');
        if (symptomRows.length === 0) {
            console.warn('[Client] No symptom rows found');
            return symptoms;
        }
        symptomRows.forEach(row => {
            const symptomName = row.cells[0]?.textContent?.trim();
            if (!symptomName) {
                console.warn('[Client] Skipping row with missing symptom name');
                return;
            }
            const symptomId = row.querySelector('.symptom-yes')?.dataset.symptom;
            if (!symptomId) {
                console.warn('[Client] Symptom ID not found for row:', symptomName);
                return;
            }
            const yesRadio = row.querySelector(`input[name="${symptomId}"][value="yes"]`);
            const durationInput = row.querySelector(`#${symptomId}_duration`);
            if (!yesRadio || !durationInput) {
                console.warn('[Client] Missing radio or duration input for symptom:', symptomId);
                return;
            }
            const duration = parseInt(durationInput.value) || 0;
            if (yesRadio.checked && duration < 0) {
                throw new Error(`Duration for ${symptomName} cannot be negative`);
            }
            symptoms[symptomId] = {
                present: yesRadio.checked,
                duration: yesRadio.checked ? duration : 0
            };
        });
        return symptoms;
    } catch (err) {
        console.error('[Client] Error collecting symptoms data:', err.message);
        alert(`Error collecting symptoms: ${err.message}`);
        return {};
    }
}

function collectFamilyMedicalHistoryData() {
    try {
        const unknownCheckbox = document.getElementById('family-medical-history-unknown');
        const coronaryCheckbox = document.getElementById('no-premature-coronary-disease');
        const suddenDeathCheckbox = document.getElementById('no-sudden-death');
        if (!unknownCheckbox || !coronaryCheckbox || !suddenDeathCheckbox) {
            throw new Error('Family medical history checkboxes not found');
        }
        const familyMedicalHistory = {
            is_unknown: unknownCheckbox.checked,
            no_premature_coronary_disease: coronaryCheckbox.checked,
            no_sudden_death: suddenDeathCheckbox.checked,
            conditions: []
        };
        if (!unknownCheckbox.checked) {
            familyMedicalConditions.forEach(condition => {
                const fatherCb = document.getElementById(`family-${condition.toLowerCase().replace(/\s+/g, '-')}-father`);
                const motherCb = document.getElementById(`family-${condition.toLowerCase().replace(/\s+/g, '-')}-mother`);
                const siblingCb = document.getElementById(`family-${condition.toLowerCase().replace(/\s+/g, '-')}-sibling`);
                if (fatherCb && motherCb && siblingCb) {
                    familyMedicalHistory.conditions.push({
                        condition,
                        father: fatherCb.checked,
                        mother: motherCb.checked,
                        sibling: siblingCb.checked
                    });
                }
            });
            // Validate: At least one condition should be checked if not unknown
            const hasAnyCondition = familyMedicalHistory.conditions.some(c => c.father || c.mother || c.sibling);
            if (!hasAnyCondition && !coronaryCheckbox.checked && !suddenDeathCheckbox.checked) {
                throw new Error('Please select at least one condition or check "No premature coronary disease" or "No sudden death"');
            }
        }
        return familyMedicalHistory;
    } catch (err) {
        console.error('[Client] Error collecting family medical history data:', err.message);
        alert(`Error collecting family medical history: ${err.message}`);
        return null;
    }
}

function collectSurgicalHistoryData() {
    const procedures = [
        'aneurysm-repair',
        'angiogram',
        'blood-vessel-surgery',
        'carotid-surgery',
        'coronary-bypass',
        'defibrillator-implant',
        'vascular-stent',
        'heart-angioplasty',
        'heart-valve-surgery',
        'pacemaker-implant',
        'custom-procedure-1',
        'custom-procedure-2'
    ];

    const surgicalHistory = {};
    let hasData = false;

    procedures.forEach(procedure => {
        const yesCheckbox = document.getElementById(`surgical-${procedure}-yes`);
        const noCheckbox = document.getElementById(`surgical-${procedure}-no`);
        const durationInput = document.getElementById(`surgical-${procedure}-duration`);
        const procedureNameInput = procedure.startsWith('custom-procedure') ? document.getElementById(`surgical-${procedure}`) : null;

        let procedureName = procedure;
        if (procedureNameInput && procedureNameInput.value.trim()) {
            procedureName = procedureNameInput.value.trim();
        } else if (procedure.startsWith('custom-procedure')) {
            return; // Skip empty custom procedures
        }

        const hasProcedure = yesCheckbox.checked;
        const noProcedure = noCheckbox.checked;
        const duration = durationInput.value ? parseInt(durationInput.value) : null;

        if (hasProcedure && duration >= 0) {
            surgicalHistory[procedureName] = { hasProcedure: true, duration };
            hasData = true;
        } else if (noProcedure) {
            surgicalHistory[procedureName] = { hasProcedure: false, duration: null };
            hasData = true;
        }
    });

    return hasData ? surgicalHistory : null;
}

document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Logging in...';

    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    const role = document.getElementById('login-role').value;

    // Validate role
    if (!['Clinician', 'Research Team'].includes(role)) {
        alert('Please select a valid role (Clinician or Research Team).');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Login';
        return;
    }

    try {
        console.log('[Client] Sending login request for:', email, 'with role:', role);
        const response = await fetch(`${BASE_URL}/api/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password, role })
        });
        let data;
        try {
            data = await response.json();
        } catch (jsonErr) {
            throw new Error('Failed to parse server response');
        }
        if (response.ok) {
            userId = data.userId;
            localStorage.setItem('userId', userId);
            localStorage.setItem('userrole', data.role); // Store role
            console.log('[Client] Login successful, userId:', userId, 'role:', data.role);
            await Promise.all([updateStudyList(), populateStudyDropdown()]);
            toggleSection('dashboard-section');
        } else {
            console.error('[Client] Login failed:', data.error);
            alert(data.error || 'Login failed');
        }
    } catch (err) {
        console.error('[Client] Login error:', err.message);
        alert('Failed to connect to server: ' + err.message);
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Login';
    }
});
document.getElementById('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Registering...';

    const name = document.getElementById('reg-name').value;
    const role = document.getElementById('reg-role').value; // Changed from reg-role
    const department = document.getElementById('reg-department').value;
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;

    // Validate role
    if (!['Clinician', 'Research Team'].includes(role)) {
        alert('Please select a valid role (Clinician or Research Team).');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Register';
        return;
    }

    try {
        console.log('[Client] Sending register request for:', email);
        const response = await fetch(`${BASE_URL}/api/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, role, department, email, password }) // Changed role to role
        });
        let data;
        try {
            data = await response.json();
        } catch (jsonErr) {
            throw new Error('Failed to parse server response');
        }
        if (response.ok) {
            console.log('[Client] Registration successful');
            alert(data.message);
            localStorage.setItem('pendingVerificationEmail', email);
            toggleSection('otp-section');
        } else {
            console.error('[Client] Registration failed:', data.error);
            alert(data.error || 'Registration failed');
        }
    } catch (err) {
        console.error('[Client] Register error:', err.message);
        alert('Failed to register: ' + err.message);
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Register';
    }
});

document.getElementById('otp-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Verifying...';

    const email = localStorage.getItem('pendingVerificationEmail');
    const otp = document.getElementById('otp-input').value;

    try {
        console.log('[Client] Sending OTP verification request for:', email);
        const response = await fetch(`${BASE_URL}/api/verify-otp`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, otp })
        });
        let data;
        try {
            data = await response.json();
        } catch (jsonErr) {
            throw new Error('Failed to parse server response');
        }
        if (response.ok) {
            console.log('[Client] OTP verification successful');
            alert(data.message);
            localStorage.removeItem('pendingVerificationEmail');
            toggleSection('login-section');
        } else {
            console.error('[Client] OTP verification failed:', data.error);
            alert(data.error || 'OTP verification failed');
        }
    } catch (err) {
        console.error('[Client] OTP verification error:', err.message);
        alert('Failed to connect to server: ' + err.message);
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Verify OTP';
    }
});

document.getElementById('create-study-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';

    if (!userId) {
        alert('Please log in first');
        toggleSection('login-section');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Study';
        return;
    }

    const coiNames = Array.from(document.getElementsByName('coi-name[]')).map(input => input.value.trim()).filter(name => name);
    const coiMobiles = Array.from(document.getElementsByName('coi-mobile[]')).map(input => input.value.trim());
    const coiEmails = Array.from(document.getElementsByName('coi-email[]')).map(input => input.value.trim());

    let coInvestigators = null;
    if (coiNames.length > 0) {
        coInvestigators = coiNames.map((name, i) => ({
            name: name || '',
            mobile: coiMobiles[i] || '',
            email: coiEmails[i] || ''
        }));
    }

    const studyData = {
        studycategory: document.getElementById('study-category').value || '',
        sponsorDetails: document.getElementById('sponsor-details').value || '',
        piName: document.getElementById('pi-name').value,
        piMobile: document.getElementById('pi-mobile').value,
        piEmail: document.getElementById('pi-email').value,
        coInvestigators: coInvestigators,
        studyTitle: document.getElementById('study-title').value,
        typeOfTrial: document.getElementById('type-of-trial').value,
        studyDesign: document.getElementById('study-design').value,
        contactName: document.getElementById('contact-name').value,
        contactPhone: document.getElementById('contact-phone').value,
        diseaseCondition: document.getElementById('disease-condition').value,
        intervention: document.getElementById('intervention').value,
        studyPopulation: document.getElementById('study-population').value,
        inclusionCriteria: document.getElementById('inclusion-criteria').value,
        exclusionCriteria: document.getElementById('exclusion-criteria').value,
        sampleSize: document.getElementById('sample-size').value,
        startDate: document.getElementById('start-date').value,
        endDate: document.getElementById('end-date').value,
        userId: userId
    };

    if (!studyData.piName || !studyData.studyTitle) {
        alert('Principal Investigator Name and Study Title are required.');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Study';
        return;
    }

    try {
        console.log('[Client] Sending create study request:', studyData);
        const response = await fetch(`${BASE_URL}/api/studies`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(studyData)
        });
        let data;
        try {
            data = await response.json();
        } catch (jsonErr) {
            throw new Error('Failed to parse server response');
        }
        if (response.ok) {
            console.log('[Client] Study created:', data.studyId);
            alert(`Study created with ID: ${data.studyId}`);
            e.target.reset();
            await Promise.all([updateStudyList(), populateStudyDropdown()]);
            toggleSection('dashboard-section');
        } else {
            console.error('[Client] Create study failed:', data.error);
            alert(data.error || 'Failed to create study');
        }
    } catch (err) {
        console.error('[Client] Create study error:', err.message);
        alert('Failed to create study: ' + err.message);
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Study';
    }
});

document.getElementById('create-patient-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';

    if (!userId) {
        alert('Please log in first');
        toggleSection('login-section');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Patient';
        return;
    }

    // Collect Significant Medical History data
    const significantMedicalHistory = document.querySelector('input[name="significant-medical-history"]:checked')?.value || 'no';
    let conditions = [];
    if (significantMedicalHistory === 'yes') {
        conditions = Array.from(document.querySelectorAll('#significant-medical-history-rows tr')).map(row => {
            const icd10Code = row.querySelector('select[name="icd10-code[]"]').value;
            const condition = row.querySelector('input[name="condition[]"]').value.trim();
            const onsetDate = row.querySelector('input[name="onset-date[]"]').value;
            const stopDate = row.querySelector('input[name="stop-date[]"]').value || null;
            const unknown = row.querySelector('input[name="unknown-stop-date[]"]').checked;
            const ongoing = row.querySelector('input[name="ongoing-stop-date[]"]').checked;

            // Client-side validation
            if (!icd10Code || !condition || !onsetDate) {
                throw new Error('All condition fields (ICD-10 code, condition, onset date) are required');
            }
            const onset = new Date(onsetDate);
            const fiveYearsAgo = new Date();
            fiveYearsAgo.setFullYear(fiveYearsAgo.getFullYear() - 5);
            if (isNaN(onset.getTime()) || onset > new Date() || onset < fiveYearsAgo) {
                throw new Error('Onset date must be within the past 5 years');
            }
            if (stopDate) {
                const stop = new Date(stopDate);
                if (isNaN(stop.getTime()) || stop > new Date() || stop < onset) {
                    throw new Error('Stop date must be after onset date and not in the future');
                }
            }
            if (unknown && ongoing) {
                throw new Error('Condition cannot be both "unknown" and "ongoing"');
            }

            return { icd10Code, condition, onsetDate, stopDate, unknown, ongoing };
        });

        if (conditions.length === 0) {
            alert('At least one condition is required when Significant Medical History is "Yes"');
            submitBtn.disabled = false;
            submitBtn.textContent = 'Submit Patient';
            return;
        }
    }

    // Collect Family Medical History data
    const familyMedicalHistory = collectFamilyMedicalHistoryData();
    if (!familyMedicalHistory) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Patient';
        return;
    }

    // Collect Surgical History data
    const surgicalHistory = collectSurgicalHistoryData();
    if (!surgicalHistory) {
        alert('Please provide surgical history or indicate none.');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Patient';
        return;
    }

    const patientData = {
        studyId: document.getElementById('patient-study-id').value,
        firstName: document.getElementById('patient-first-name').value,
        lastName: document.getElementById('patient-last-name').value,
        middleName: document.getElementById('patient-middle-name').value,
        dateOfBirth: document.getElementById('patient-date-of-birth').value,
        gender: document.getElementById('patient-gender').value,
        phoneNumber: document.getElementById('patient-phone-number').value,
        email: document.getElementById('patient-email').value,
        address: document.getElementById('patient-address').value,
        emergencyContactName: document.getElementById('patient-emergency-contact-name').value,
        emergencyContactRelation: document.getElementById('patient-emergency-contact-relation').value,
        emergencyContactPhone: document.getElementById('patient-emergency-contact-phone').value,
        pastDiagnoses: document.getElementById('patient-past-diagnoses').value,
        surgicalHistory,
        familyMedicalHistory,
        allergies: document.getElementById('patient-allergies').value,
        previousMedications: document.getElementById('patient-previous-medications').value,
        significantMedicalHistory,
        conditions,
        currentDiagnoses: document.getElementById('patient-current-diagnoses').value,
        symptoms: collectSymptomsData(),
        vitalSigns: document.getElementById('patient-vital-signs').value,
        ongoingTreatments: document.getElementById('patient-ongoing-treatments').value,
        bloodTests: document.getElementById('patient-blood-tests').value,
        imagingReports: document.getElementById('patient-imaging-reports').value,
        geneticScreening: document.getElementById('patient-genetic-screening').value,
        biopsyResults: document.getElementById('patient-biopsy-results').value,
        currentMedications: document.getElementById('patient-current-medications').value,
        prescriptionHistory: document.getElementById('patient-prescription-history').value,
        drugInteractions: document.getElementById('patient-drug-interactions').value,
        consultingDoctor: document.getElementById('patient-consulting-doctor').value,
        previousAppointments: document.getElementById('patient-previous-appointments').value,
        scheduledFollowups: document.getElementById('patient-scheduled-followups').value,
        referralInfo: document.getElementById('patient-referral-info').value,
        userId: userId,
        hasGivenBirth: document.getElementById('patient-has-given-birth')?.checked || false,
        monthsSinceLastBirth: document.getElementById('patient-months-since-last-birth')?.value || '',
        isPregnant: document.getElementById('patient-is-pregnant')?.checked || false,
        pregnancyMonths: document.getElementById('patient-pregnancy-months')?.value || ''
    };

    if (!patientData.studyId || !patientData.firstName || !patientData.lastName) {
        alert('Study ID, First Name, and Last Name are required.');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Patient';
        return;
    }

    try {
        console.log('[Client] Sending create patient request:', patientData);
        const response = await fetch(`${BASE_URL}/api/patients`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(patientData)
        });
        let data;
        try {
            data = await response.json();
        } catch (jsonErr) {
            throw new Error('Failed to parse server response');
        }
        if (response.ok) {
            console.log('[Client] Patient created:', data.patientId);
            alert(`Patient added with ID: ${data.patientId}`);
            e.target.reset();
            updateStudyList();
            toggleSection('dashboard-section');
        } else {
            console.error('[Client] Create patient failed:', data.error);
            alert(data.error || 'Failed to add patient');
        }
    } catch (err) {
        console.error('[Client] Create patient error:', err.message);
        alert('Failed to add patient: ' + err.message);
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Patient';
    }
});

document.getElementById('logout-btn').addEventListener('click', async () => {
    const logoutBtn = document.getElementById('logout-btn');
    logoutBtn.disabled = true;
    logoutBtn.textContent = 'Logging out...';

    try {
        console.log('[Client] Sending logout request for user:', userId);
        const response = await fetch(`${BASE_URL}/api/logout`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId })
        });
        if (!response.ok) {
            console.warn('[Client] Logout endpoint returned non-200 status:', response.status);
        }
        let data;
        try {
            data = await response.json();
        } catch (jsonErr) {
            console.warn('[Client] Failed to parse logout response:', jsonErr);
        }
        console.log('[Client] Logout response:', data?.message || 'No message');
        userId = null;
        currentStudyId = null;
        localStorage.removeItem('userId');
        toggleSection('login-section');
    } catch (err) {
        console.error('[Client] Logout error:', err.message);
        alert('Failed to logout: ' + err.message);
    } finally {
        logoutBtn.disabled = false;
        logoutBtn.textContent = 'Logout';
    }
});

const changePasswordForm = document.getElementById('change-password-form');
if (changePasswordForm) {
    changePasswordForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = e.target.querySelector('button[type="submit"]');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Changing Password...';

        if (!userId) {
            alert('Please log in first');
            toggleSection('login-section');
            submitBtn.disabled = false;
            submitBtn.textContent = 'Change Password';
            return;
        }

        const currentPassword = document.getElementById('current-password').value;
        const newPassword = document.getElementById('new-password').value;

        try {
            console.log('[Client] Sending change password request for user:', userId);
            const response = await fetch(`${BASE_URL}/api/change-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId, currentPassword, newPassword })
            });
            let data;
            try {
                data = await response.json();
            } catch (jsonErr) {
                throw new Error('Failed to parse server response');
            }
            if (response.ok) {
                console.log('[Client] Password changed successfully');
                alert(data.message);
                e.target.reset();
                toggleSection('dashboard-section');
            } else {
                console.error('[Client] Change password failed:', data.error);
                alert(data.error || 'Failed to change password');
            }
        } catch (err) {
            console.error('[Client] Change password error:', err.message);
            alert('Failed to change password: ' + err.message);
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Change Password';
        }
    });
}

async function updateStudyList() {
    if (!userId) return;
    try {
        console.log('[Client] Fetching studies for user:', userId);
        const response = await fetch(`${BASE_URL}/api/studies/${userId}`);
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        let studies;
        try {
            studies = await response.json();
        } catch (jsonErr) {
            throw new Error('Failed to parse server response');
        }
        const studyList = document.getElementById('study-list');
        if (!studyList) {
            console.warn('[Client] Study list not found');
            return;
        }
        studyList.innerHTML = '';
        if (Array.isArray(studies) && studies.length > 0) {
            console.log('[Client] Studies received:', studies);
            studies.forEach(study => {
                const li = document.createElement('li');
                li.innerHTML = `<a href="#" onclick="showStudyDetails('${study.study_id}')" class="text-blue-500 hover:underline">${study.study_id} - ${study.study_title}</a>`;
                studyList.appendChild(li);
            });
        } else {
            console.log('[Client] No studies found');
            studyList.innerHTML = '<li>No studies found.</li>';
        }
    } catch (err) {
        console.error('[Client] Error fetching studies:', err.message);
        const studyList = document.getElementById('study-list');
        if (studyList) {
            studyList.innerHTML = '<li>Error loading studies: ' + err.message + '</li>';
        }
    }
}

async function showStudyDetails(studyId) {
    console.log('[Client] Fetching study details for:', studyId);
    currentStudyId = studyId;
    try {
        const encodedStudyId = encodeURIComponent(studyId);
        const response = await fetch(`${BASE_URL}/api/study/${encodedStudyId}`);
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            const errorMessage = errorData.error || errorData.details || `HTTP error! Status: ${response.status}`;
            throw new Error(errorMessage);
        }
        let study;
        try {
            study = await response.json();
        } catch (jsonErr) {
            throw new Error('Failed to parse server response');
        }
        console.log('[Client] Study data received:', study);

        document.getElementById('detail-study-id').textContent = study.study_id || 'N/A';
        document.getElementById('detail-study-title').textContent = study.study_title || 'N/A';
        document.getElementById('detail-study-category').textContent = study.study_category || 'N/A';
        document.getElementById('detail-sponsor-details').textContent = study.sponsor_details || 'N/A';

        document.getElementById('detail-pi-name').textContent = study.pi_name || 'N/A';
        document.getElementById('detail-pi-email').textContent = study.pi_email || 'N/A';
        document.getElementById('detail-pi-mobile').textContent = study.pi_mobile || 'N/A';

        const coiList = document.getElementById('detail-co-investigators');
        if (coiList) {
            coiList.innerHTML = '';
            const coInvestigators = study.co_investigators || [];
            if (Array.isArray(coInvestigators) && coInvestigators.length > 0) {
                coInvestigators.forEach(coi => {
                    const li = document.createElement('li');
                    li.textContent = `${coi.name || 'N/A'} (${coi.email || 'N/A'}, ${coi.mobile || 'N/A'})`;
                    coiList.appendChild(li);
                });
            } else {
                coiList.innerHTML = '<li>None</li>';
            }
        }

        document.getElementById('detail-type-of-trial').textContent = study.type_of_trial || 'N/A';
        document.getElementById('detail-study-design').textContent = study.study_design || 'N/A';
        document.getElementById('detail-disease-condition').textContent = study.disease_condition || 'N/A';
        document.getElementById('detail-intervention').textContent = study.intervention || 'N/A';

        document.getElementById('detail-study-population').textContent = study.study_population || 'N/A';
        document.getElementById('detail-inclusion-criteria').textContent = study.inclusion_criteria || 'N/A';
        document.getElementById('detail-exclusion-criteria').textContent = study.exclusion_criteria || 'N/A';
        document.getElementById('detail-sample-size').textContent = study.sample_size || 'N/A';

        document.getElementById('detail-contact-name').textContent = study.contact_name || 'N/A';
        document.getElementById('detail-contact-phone').textContent = study.contact_phone || 'N/A';
        document.getElementById('detail-start-date').textContent = study.start_date ? new Date(study.start_date).toISOString().split('T')[0] : 'N/A';
        document.getElementById('detail-end-date').textContent = study.end_date ? new Date(study.end_date).toISOString().split('T')[0] : 'N/A';

        const patientContainer = document.getElementById('detail-patients');
        if (patientContainer) {
            patientContainer.innerHTML = '';
            if (study.patients && study.patients.length > 0) {
                study.patients.forEach(patient => {
                    const patientDiv = document.createElement('div');
                    patientDiv.className = 'patient-details bg-white p-4 rounded-md shadow-sm mb-4';

                    const patientName = `${patient.first_name || ''} ${patient.middle_name || ''} ${patient.last_name || ''}`.trim();

                    let symptomsHtml = '<p>No symptoms recorded.</p>';
                    if (patient.current_health_status?.symptoms) {
                        const symptoms = patient.current_health_status.symptoms;
                        const symptomEntries = Object.entries(symptoms);
                        if (symptomEntries.length > 0) {
                            symptomsHtml = '<ul class="list-disc pl-5">';
                            symptomEntries.forEach(([symptomKey, symptomData]) => {
                                if (symptomData.present) {
                                    const symptomName = symptomKey.replace(/_/g, ' ');
                                    symptomsHtml += `<li>${symptomName}: ${symptomData.duration || 0} days</li>`;
                                }
                            });
                            symptomsHtml += '</ul>';
                        }
                    }

                    // Generate Significant Medical History HTML with ICD-10 code names
                    let sigMedHistoryHtml = '<p>No significant medical history recorded.</p>';
                    if (patient.medical_history?.significant_medical_history === 'yes' && patient.medical_history?.conditions?.length > 0) {
                        sigMedHistoryHtml = `
                            <table class="min-w-full border-collapse border border-gray-300">
                                <thead>
                                    <tr class="bg-gray-100">
                                        <th class="border border-gray-300 px-4 py-2 text-left">ICD-10 Code</th>
                                        <th class="border border-gray-300 px-4 py-2 text-left">Condition</th>
                                        <th class="border border-gray-300 px-4 py-2 text-left">Onset Date</th>
                                        <th class="border border-gray-300 px-4 py-2 text-left">Stop Date</th>
                                        <th class="border border-gray-300 px-4 py-2 text-left">Unknown</th>
                                        <th class="border border-gray-300 px-4 py-2 text-left">Ongoing</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${patient.medical_history.conditions.map(condition => {
                                        const icd10CodeEntry = icd10Codes.find(code => code.code === condition.icd10Code);
                                        const icd10Display = icd10CodeEntry ? `${condition.icd10Code} - ${icd10CodeEntry.name}` : condition.icd10Code || 'N/A';
                                        return `
                                            <tr>
                                                <td class="border border-gray-300 px-4 py-2">${icd10Display}</td>
                                                <td class="border border-gray-300 px-4 py-2">${condition.condition || 'N/A'}</td>
                                                <td class="border border-gray-300 px-4 py-2">${condition.onsetDate ? new Date(condition.onsetDate).toISOString().split('T')[0] : 'N/A'}</td>
                                                <td class="border border-gray-300 px-4 py-2">${condition.stopDate ? new Date(condition.stopDate).toISOString().split('T')[0] : 'N/A'}</td>
                                                <td class="border border-gray-300 px-4 py-2">${condition.unknown ? 'Yes' : 'No'}</td>
                                                <td class="border border-gray-300 px-4 py-2">${condition.ongoing ? 'Yes' : 'No'}</td>
                                            </tr>
                                        `;
                                    }).join('')}
                                </tbody>
                            </table>
                        `;
                    } else if (patient.medical_history?.significant_medical_history === 'no') {
                        sigMedHistoryHtml = '<p>No significant medical history within the past 5 years.</p>';
                    }

                    // Generate Family Medical History HTML
                    let familyMedHistoryHtml = '<p>No family medical history recorded.</p>';
                    if (patient.medical_history?.family_medical_history?.is_unknown) {
                        familyMedHistoryHtml = '<p>Family medical history is unknown.</p>';
                    } else if (patient.medical_history?.family_medical_history?.conditions?.length > 0) {
                        familyMedHistoryHtml = `
                            <p><strong>No Premature Coronary Disease:</strong> ${patient.medical_history.family_medical_history.no_premature_coronary_disease ? 'Yes' : 'No'}</p>
                            <p><strong>No Sudden Death:</strong> ${patient.medical_history.family_medical_history.no_sudden_death ? 'Yes' : 'No'}</p>
                            <table class="min-w-full border-collapse border border-gray-300 mt-2">
                                <thead>
                                    <tr class="bg-gray-100">
                                        <th class="border border-gray-300 px-4 py-2 text-left">Condition</th>
                                        <th class="border border-gray-300 px-4 py-2 text-left">Father</th>
                                        <th class="border border-gray-300 px-4 py-2 text-left">Mother</th>
                                        <th class="border border-gray-300 px-4 py-2 text-left">Sibling</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${patient.medical_history.family_medical_history.conditions.map(condition => `
                                        <tr>
                                            <td class="border border-gray-300 px-4 py-2">${condition.condition || 'N/A'}</td>
                                            <td class="border border-gray-300 px-4 py-2">${condition.father ? 'Yes' : 'No'}</td>
                                            <td class="border border-gray-300 px-4 py-2">${condition.mother ? 'Yes' : 'No'}</td>
                                            <td class="border border-gray-300 px-4 py-2">${condition.sibling ? 'Yes' : 'No'}</td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        `;
                    }

                    // Generate Surgical History HTML
                    let surgicalHistoryHtml = '<p>No surgical history recorded.</p>';
                    if (patient.medical_history?.surgical_history) {
                        const surgicalEntries = Object.entries(patient.medical_history.surgical_history);
                        if (surgicalEntries.length > 0) {
                            surgicalHistoryHtml = `
                                <table class="min-w-full border-collapse border border-gray-300">
                                    <thead>
                                        <tr class="bg-gray-100">
                                            <th class="border border-gray-300 px-4 py-2 text-left">Procedure</th>
                                            <th class="border border-gray-300 px-4 py-2 text-left">Performed</th>
                                            <th class="border border-gray-300 px-4 py-2 text-left">Duration</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${surgicalEntries.map(([procedure, data]) => {
                                            const procedureName = procedure
                                            .replace(/-/g, ' ')
                                            .replace(/\b\w/g, c => c.toUpperCase());
                                            return `
                                                <tr>
                                                    <td class="border border-gray-300 px-4 py-2">${procedureName}</td>
                                                    <td class="border border-gray-300 px-4 py-2">${data.hasProcedure ? 'Yes' : 'No'}</td>
                                                    <td class="border border-gray-300 px-4 py-2">${data.hasProcedure && data.duration !== null ? data.duration + ' days' : 'N/A'}</td>
                                                </tr>
                                            `;
                                        }).join('')}
                                    </tbody>
                                </table>
                            `;
                        }
                    }

                    patientDiv.innerHTML = `
                        <div class="border-b pb-2 mb-2">
                            <h3 class="text-lg font-semibold">${patientName || 'Unnamed Patient'}</h3>
                            <p class="text-sm text-gray-600">Patient ID: ${patient.patient_id || 'N/A'}</p>
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <h4 class="font-medium text-gray-700">Basic Information</h4>
                                <p><strong>Date of Birth:</strong> ${patient.date_of_birth ? new Date(patient.date_of_birth).toISOString().split('T')[0] : 'N/A'}</p>
                                <p><strong>Gender:</strong> ${patient.gender || 'N/A'}</p>
                                <p><strong>Phone:</strong> ${patient.phone_number || 'N/A'}</p>
                                <p><strong>Email:</strong> ${patient.email || 'N/A'}</p>
                                <p><strong>Address:</strong> ${patient.address || 'N/A'}</p>
                                <p><strong>Emergency Contact:</strong> ${patient.emergency_contact_name || 'N/A'} (${patient.emergency_contact_relation || 'N/A'}, ${patient.emergency_contact_phone || 'N/A'})</p>
                            </div>
                            ${patient.gender === 'Female' ? `
                                <div>
                                    <h4 class="font-medium text-gray-700">Obstetric History</h4>
                                    <p><strong>Has Given Birth:</strong> ${patient.obstetric_history?.has_given_birth ? 'Yes' : 'No'}</p>
                                    <p><strong>Months Since Last Birth:</strong> ${patient.obstetric_history?.months_since_last_birth || 'N/A'}</p>
                                    <p><strong>Currently Pregnant:</strong> ${patient.obstetric_history?.is_pregnant ? 'Yes' : 'No'}</p>
                                    <p><strong>Pregnancy Months:</strong> ${patient.obstetric_history?.pregnancy_months || 'N/A'}</p>
                                </div>
                            ` : ''}
                            <div>
                                <h4 class="font-medium text-gray-700">Medical Records</h4>
                                <details class="mt-2">
                                    <summary class="text-sm font-medium text-blue-600 cursor-pointer">Medical History</summary>
                                    <div class="pl-4 mt-1">
                                        <p><strong>Past Diagnoses:</strong> ${patient.medical_history?.past_diagnoses || 'N/A'}</p>
                                        <p><strong>Surgical History:</strong></p>
                                        ${surgicalHistoryHtml}
                                        <p><strong>Family Medical History:</strong></p>
                                        ${familyMedHistoryHtml}
                                        <p><strong>Allergies:</strong> ${patient.medical_history?.allergies || 'N/A'}</p>
                                        <p><strong>Previous Medications:</strong> ${patient.medical_history?.previous_medications || 'N/A'}</p>
                                        <p><strong>Significant Medical History (Past 5 Years):</strong></p>
                                        ${sigMedHistoryHtml}
                                    </div>
                                </details>
                                <details class="mt-2">
                                    <summary class="text-sm font-medium text-blue-600 cursor-pointer">Current Health Status</summary>
                                    <div class="pl-4 mt-1">
                                        <p><strong>Current Diagnoses:</strong> ${patient.current_health_status?.current_diagnoses || 'N/A'}</p>
                                        <p><strong>Symptoms:</strong> ${symptomsHtml}</p>
                                        <p><strong>Vital Signs:</strong> ${patient.current_health_status?.vital_signs || 'N/A'}</p>
                                        <p><strong>Ongoing Treatments:</strong> ${patient.current_health_status?.ongoing_treatments || 'N/A'}</p>
                                    </div>
                                </details>
                                <details class="mt-2">
                                    <summary class="text-sm font-medium text-blue-600 cursor-pointer">Lab Records</summary>
                                    <div class="pl-4 mt-1">
                                        <p><strong>Blood Tests:</strong> ${patient.lab_records?.blood_tests || 'N/A'}</p>
                                        <p><strong>Imaging Reports:</strong> ${patient.lab_records?.imaging_reports || 'N/A'}</p>
                                        <p><strong>Genetic Screening:</strong> ${patient.lab_records?.genetic_screening || 'N/A'}</p>
                                        <p><strong>Biopsy Results:</strong> ${patient.lab_records?.biopsy_results || 'N/A'}</p>
                                    </div>
                                </details>
                            </div>
                            <div>
                                <h4 class="font-medium text-gray-700">Medications</h4>
                                <details class="mt-2">
                                    <summary class="text-sm font-medium text-blue-600 cursor-pointer">Current Medications</summary>
                                    <div class="pl-4 mt-1">
                                        <p>${patient.medications?.current_medications || 'N/A'}</p>
                                    </div>
                                </details>
                                <details class="mt-2">
                                    <summary class="text-sm font-medium text-blue-600 cursor-pointer">Prescription History</summary>
                                    <div class="pl-4 mt-1">
                                        <p>${patient.medications?.prescription_history || 'N/A'}</p>
                                    </div>
                                </details>
                                <details class="mt-2">
                                    <summary class="text-sm font-medium text-blue-600 cursor-pointer">Drug Interactions</summary>
                                    <div class="pl-4 mt-1">
                                        <p>${patient.medications?.drug_interactions || 'N/A'}</p>
                                    </div>
                                </details>
                            </div>
                            <div>
                                <h4 class="font-medium text-gray-700">Visit Details</h4>
                                <details class="mt-2">
                                    <summary class="text-sm font-medium text-blue-600 cursor-pointer">Appointments</summary>
                                    <div class="pl-4 mt-1">
                                        <p><strong>Consulting Doctor:</strong> ${patient.visit_details?.consulting_doctor || 'N/A'}</p>
                                        <p><strong>Previous Appointments:</strong> ${patient.visit_details?.previous_appointments || 'N/A'}</p>
                                        <p><strong>Scheduled Follow-ups:</strong> ${patient.visit_details?.scheduled_followups || 'N/A'}</p>
                                        <p><strong>Referral Information:</strong> ${patient.visit_details?.referral_info || 'N/A'}</p>
                                    </div>
                                </details>
                            </div>
                        </div>
                    `;
                    patientContainer.appendChild(patientDiv);
                });
            } else {
                patientContainer.innerHTML = '<p class="text-gray-600">No patients added to this study yet.</p>';
            }
        }

        toggleSection('study-details-section');
    } catch (err) {
        console.error('[Client] Error fetching study details:', err.message);
        alert(`Failed to load study details: ${err.message}`);
    }
}