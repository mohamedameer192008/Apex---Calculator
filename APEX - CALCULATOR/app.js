/* ==========================================================================
   Apex Student Calculator - Core Application Logic
   ========================================================================== */

// --- Default Subject Names for Dynamic Row Pre-population ---
const DEFAULT_SUBJECTS = [
    "Mathematics",
    "Science",
    "English Literature",
    "World History",
    "Computer Science",
    "Geography",
    "Art & Design",
    "Physics",
    "Chemistry",
    "Biology"
];

// --- Application State ---
let records = [];
let currentSubjectCount = 3;

// --- DOM Elements Group ---
const dom = {
    // Calculator Form
    marksForm: document.getElementById('marks-form'),
    studentNameInput: document.getElementById('student-name'),
    subjectCountInput: document.getElementById('subject-count'),
    subjectsContainer: document.getElementById('subjects-container'),
    btnAddSubject: document.getElementById('btn-add-subject'),
    btnResetForm: document.getElementById('btn-clear-form'),
    
    // Live Insights Previews
    liveAverage: document.getElementById('live-average'),
    liveTotal: document.getElementById('live-total'),
    liveGrade: document.getElementById('live-grade'),
    liveStudentName: document.getElementById('live-student-name'),
    progressCircle: document.getElementById('progress-circle'),
    
    // Analytics Dashboard Summary
    reportTopPerformer: document.getElementById('report-top-performer'),
    reportPassCount: document.getElementById('report-pass-count'),
    reportFailCount: document.getElementById('report-fail-count'),
    passRatePercentage: document.getElementById('pass-rate-percentage'),
    passRateBar: document.getElementById('pass-rate-bar'),
    headerTotalRecords: document.getElementById('header-total-records'),
    headerClassAvg: document.getElementById('header-class-avg'),
    
    // Database Table Elements
    recordsTableBody: document.getElementById('records-table-body'),
    emptyState: document.getElementById('empty-state'),
    searchRecords: document.getElementById('search-records'),
    filterGrade: document.getElementById('filter-grade'),
    btnClearRecords: document.getElementById('btn-clear-records'),
    btnExportCsv: document.getElementById('btn-export-csv'),
    
    // Edit Modal Elements
    editModal: document.getElementById('edit-modal'),
    editMarksForm: document.getElementById('edit-marks-form'),
    editRecordId: document.getElementById('edit-record-id'),
    editStudentName: document.getElementById('edit-student-name'),
    editSubjectsContainer: document.getElementById('edit-subjects-container'),
    btnCloseModal: document.getElementById('btn-close-modal'),
    btnCancelEdit: document.getElementById('btn-cancel-edit')
};

// SVG Circle circumference config: 2 * Math.PI * 76 = ~477.52
const CIRCLE_CIRCUMFERENCE = 477.52;

// --- Initialize App ---
document.addEventListener('DOMContentLoaded', () => {
    // Setup circular progress stroke properties
    if (dom.progressCircle) {
        dom.progressCircle.style.strokeDasharray = `${CIRCLE_CIRCUMFERENCE} ${CIRCLE_CIRCUMFERENCE}`;
        setProgressRing(0);
    }
    
    // Load student database records from localstorage
    loadRecords();
    
    // Setup first subject input elements (Default count = 3)
    currentSubjectCount = parseInt(dom.subjectCountInput.value) || 3;
    generateSubjectFields(currentSubjectCount, dom.subjectsContainer);
    
    // Wire up event listeners
    setupEventListeners();
    
    // Perform initial calculations
    calculateLiveResults();
});

// --- Register Event Listeners ---
function setupEventListeners() {
    // Form Count Change
    dom.subjectCountInput.addEventListener('input', (e) => {
        let count = parseInt(e.target.value);
        if (isNaN(count) || count < 1) count = 1;
        if (count > 15) count = 15; // Cap at 15 subjects
        
        currentSubjectCount = count;
        adjustSubjectFields(count);
        calculateLiveResults();
    });

    // Add Individual Subject Button
    dom.btnAddSubject.addEventListener('click', () => {
        if (currentSubjectCount >= 15) {
            alert("Maximum limit of 15 subjects reached.");
            return;
        }
        currentSubjectCount++;
        dom.subjectCountInput.value = currentSubjectCount;
        addSubjectRow(currentSubjectCount - 1, dom.subjectsContainer);
        calculateLiveResults();
    });

    // Reset Form Button
    dom.btnResetForm.addEventListener('click', () => {
        dom.marksForm.reset();
        currentSubjectCount = 3;
        dom.subjectCountInput.value = 3;
        generateSubjectFields(3, dom.subjectsContainer);
        calculateLiveResults();
    });

    // Capture real-time user keystrokes for calculations
    dom.marksForm.addEventListener('input', calculateLiveResults);
    
    // Submit Form (Archive student performance)
    dom.marksForm.addEventListener('submit', (e) => {
        e.preventDefault();
        saveRecord();
    });

    // Search and Filters
    dom.searchRecords.addEventListener('input', renderRecordsTable);
    dom.filterGrade.addEventListener('change', renderRecordsTable);
    
    // Clear All Records Button
    dom.btnClearRecords.addEventListener('click', () => {
        if (records.length === 0) return;
        if (confirm("Are you sure you want to permanently delete all archived student performance records?")) {
            records = [];
            saveToLocalStorage();
            renderRecordsTable();
            updateReportDashboard();
        }
    });

    // Export CSV Button
    dom.btnExportCsv.addEventListener('click', exportToCSV);

    // Edit Modal Commands
    dom.btnCloseModal.addEventListener('click', closeModal);
    dom.btnCancelEdit.addEventListener('click', closeModal);
    dom.editMarksForm.addEventListener('submit', (e) => {
        e.preventDefault();
        updateRecord();
    });

    // Close modal window if user clicks backdrop
    window.addEventListener('click', (e) => {
        if (e.target === dom.editModal) {
            closeModal();
        }
    });
}

// --- Dynamic Subject Row Generation ---
function generateSubjectFields(count, container) {
    container.innerHTML = '';
    for (let i = 0; i < count; i++) {
        addSubjectRow(i, container);
    }
}

function addSubjectRow(index, container, nameVal = "", markVal = "") {
    const row = document.createElement('div');
    row.className = 'subject-row';
    row.dataset.index = index;
    
    const defaultName = DEFAULT_SUBJECTS[index % DEFAULT_SUBJECTS.length];
    const displayPlaceholder = nameVal ? '' : `placeholder="${defaultName}"`;
    
    row.innerHTML = `
        <input type="text" class="subject-name-input" value="${escapeHTML(nameVal)}" ${displayPlaceholder} required>
        <input type="number" class="subject-mark-input" value="${markVal}" min="0" max="100" placeholder="0 - 100" required>
        <button type="button" class="btn-remove-subject" onclick="removeSubjectRow(this)" title="Remove Subject">
            <i class="fa-regular fa-trash-can"></i>
        </button>
    `;
    container.appendChild(row);
}

// Scales elements size dynamically preserving user data
function adjustSubjectFields(targetCount) {
    const currentRows = dom.subjectsContainer.querySelectorAll('.subject-row');
    const currentQty = currentRows.length;
    
    if (targetCount > currentQty) {
        // Appends missing fields
        for (let i = currentQty; i < targetCount; i++) {
            addSubjectRow(i, dom.subjectsContainer);
        }
    } else if (targetCount < currentQty) {
        // Removes excessive fields from bottom
        for (let i = currentQty - 1; i >= targetCount; i--) {
            currentRows[i].remove();
        }
    }
}

// Dynamic inline subject removal function
window.removeSubjectRow = function(button) {
    const row = button.closest('.subject-row');
    const container = row.parentNode;
    row.remove();
    
    // Reindex remaining rows
    const rows = container.querySelectorAll('.subject-row');
    rows.forEach((r, idx) => {
        r.dataset.index = idx;
    });
    
    // Sync counter inputs
    currentSubjectCount = rows.length;
    if (container === dom.subjectsContainer) {
        dom.subjectCountInput.value = currentSubjectCount;
    }
    
    calculateLiveResults();
};

// --- Live Analysis Calculations ---
function calculateLiveResults() {
    const studentName = dom.studentNameInput.value.trim();
    dom.liveStudentName.textContent = studentName ? studentName : "Enter Student Name...";
    
    const markInputs = dom.subjectsContainer.querySelectorAll('.subject-mark-input');
    let total = 0;
    let validCount = 0;
    
    markInputs.forEach(input => {
        const val = parseFloat(input.value);
        if (!isNaN(val) && val >= 0) {
            total += val;
            validCount++;
        }
    });
    
    const count = markInputs.length;
    const avg = count > 0 ? (total / count) : 0;
    const grade = calculateGrade(avg, count > 0 && validCount === count);
    
    // Update live panel readouts
    dom.liveTotal.textContent = total.toFixed(1);
    dom.liveAverage.textContent = `${Math.round(avg)}%`;
    dom.liveGrade.textContent = grade;
    
    // Assign badge class styling
    dom.liveGrade.className = 'badge ' + getGradeBadgeClass(grade);
    
    // Interpolate progress circle gauge
    setProgressRing(avg);
}

// Helper to determine Grade from average
function calculateGrade(average, allMarksEntered = true) {
    if (!allMarksEntered || average === 0) return 'N/A';
    
    if (average >= 90) return 'A+';
    if (average >= 75) return 'A';
    if (average >= 60) return 'B';
    if (average >= 50) return 'C';
    return 'Fail';
}

function getGradeBadgeClass(grade) {
    switch (grade) {
        case 'A+': return 'badge-aplus';
        case 'A': return 'badge-a';
        case 'B': return 'badge-b';
        case 'C': return 'badge-c';
        case 'Fail': return 'badge-fail';
        default: return 'badge-neutral';
    }
}

function setProgressRing(percent) {
    if (!dom.progressCircle) return;
    const offset = CIRCLE_CIRCUMFERENCE - (percent / 100) * CIRCLE_CIRCUMFERENCE;
    dom.progressCircle.style.strokeDashoffset = offset;
}

// --- Data persistence: LocalStorage Handling ---
function loadRecords() {
    const saved = localStorage.getItem('apex_records');
    if (saved) {
        records = JSON.parse(saved);
    } else {
        // High quality mock data preloaded for first-look visuals
        preloadSampleData();
    }
    renderRecordsTable();
    updateReportDashboard();
}

function preloadSampleData() {
    records = [
        {
            id: 1719332001000,
            name: "Eleanor Sterling",
            subjects: [
                { name: "Mathematics", mark: 95 },
                { name: "Computer Science", mark: 98 },
                { name: "Physics", mark: 92 }
            ],
            total: 285.0,
            average: 95.0,
            grade: "A+"
        },
        {
            id: 1719332002000,
            name: "Marcus Vance",
            subjects: [
                { name: "Biology", mark: 84 },
                { name: "Chemistry", mark: 79 },
                { name: "English Literature", mark: 82 }
            ],
            total: 245.0,
            average: 81.7,
            grade: "A"
        },
        {
            id: 1719332003000,
            name: "Clara Croft",
            subjects: [
                { name: "World History", mark: 45 },
                { name: "Geography", mark: 52 },
                { name: "Art & Design", mark: 48 }
            ],
            total: 145.0,
            average: 48.3,
            grade: "Fail"
        }
    ];
    saveToLocalStorage();
}

function saveToLocalStorage() {
    localStorage.setItem('apex_records', JSON.stringify(records));
}

// --- Action: Save Record ---
function saveRecord() {
    const name = dom.studentNameInput.value.trim();
    if (!name) return;
    
    const subjectRows = dom.subjectsContainer.querySelectorAll('.subject-row');
    const subjects = [];
    let total = 0;
    
    let allValid = true;
    subjectRows.forEach(row => {
        const nameInput = row.querySelector('.subject-name-input');
        const markInput = row.querySelector('.subject-mark-input');
        
        const subName = nameInput.value.trim() || nameInput.placeholder;
        const subMark = parseFloat(markInput.value);
        
        if (isNaN(subMark) || subMark < 0 || subMark > 100) {
            allValid = false;
            markInput.classList.add('error');
        } else {
            markInput.classList.remove('error');
            subjects.push({ name: subName, mark: subMark });
            total += subMark;
        }
    });
    
    if (!allValid) {
        alert("Verification failure: Ensure all subject marks are integers between 0 and 100.");
        return;
    }
    
    const average = subjects.length > 0 ? (total / subjects.length) : 0;
    const grade = calculateGrade(average, true);
    
    const newRecord = {
        id: Date.now(),
        name: name,
        subjects: subjects,
        total: total,
        average: parseFloat(average.toFixed(1)),
        grade: grade
    };
    
    records.unshift(newRecord); // Add new entry on top of list
    saveToLocalStorage();
    
    // Clear calculator form
    dom.marksForm.reset();
    dom.subjectCountInput.value = 3;
    currentSubjectCount = 3;
    generateSubjectFields(3, dom.subjectsContainer);
    calculateLiveResults();
    
    // Update display outputs
    renderRecordsTable();
    updateReportDashboard();
    
    // Scroll smoothly to records database
    document.getElementById('records-section').scrollIntoView({ behavior: 'smooth' });
}

// --- Action: Delete Record ---
window.deleteRecord = function(id) {
    if (confirm("Confirm database query: Are you sure you want to permanently delete this student?")) {
        records = records.filter(r => r.id !== id);
        saveToLocalStorage();
        renderRecordsTable();
        updateReportDashboard();
    }
};

// --- Action: Edit Student Modal Operations ---
window.openEditModal = function(id) {
    const record = records.find(r => r.id === id);
    if (!record) return;
    
    dom.editRecordId.value = record.id;
    dom.editStudentName.value = record.name;
    
    // Generate edit panel rows
    dom.editSubjectsContainer.innerHTML = '';
    record.subjects.forEach((sub, idx) => {
        addSubjectRow(idx, dom.editSubjectsContainer, sub.name, sub.mark);
    });
    
    // Display Modal dialog
    dom.editModal.classList.add('show');
    document.body.style.overflow = 'hidden'; // Stop background scrolling
};

function closeModal() {
    dom.editModal.classList.remove('show');
    document.body.style.overflow = '';
}

function updateRecord() {
    const id = parseInt(dom.editRecordId.value);
    const index = records.findIndex(r => r.id === id);
    if (index === -1) return;
    
    const name = dom.editStudentName.value.trim();
    const rows = dom.editSubjectsContainer.querySelectorAll('.subject-row');
    const subjects = [];
    let total = 0;
    let allValid = true;
    
    rows.forEach(row => {
        const nameInput = row.querySelector('.subject-name-input');
        const markInput = row.querySelector('.subject-mark-input');
        
        const subName = nameInput.value.trim() || nameInput.placeholder;
        const subMark = parseFloat(markInput.value);
        
        if (isNaN(subMark) || subMark < 0 || subMark > 100) {
            allValid = false;
            markInput.classList.add('error');
        } else {
            markInput.classList.remove('error');
            subjects.push({ name: subName, mark: subMark });
            total += subMark;
        }
    });
    
    if (!allValid) {
        alert("Verification failure: Ensure all subject marks are integers between 0 and 100.");
        return;
    }
    
    const average = subjects.length > 0 ? (total / subjects.length) : 0;
    const grade = calculateGrade(average, true);
    
    // Save state back to model
    records[index].name = name;
    records[index].subjects = subjects;
    records[index].total = total;
    records[index].average = parseFloat(average.toFixed(1));
    records[index].grade = grade;
    
    saveToLocalStorage();
    closeModal();
    
    renderRecordsTable();
    updateReportDashboard();
}

// --- Render Table ---
function renderRecordsTable() {
    const searchQuery = dom.searchRecords.value.toLowerCase().trim();
    const selectedGrade = dom.filterGrade.value;
    
    // Filter database models
    const filtered = records.filter(r => {
        const matchesSearch = r.name.toLowerCase().includes(searchQuery);
        const matchesGrade = selectedGrade === 'all' || r.grade === selectedGrade;
        return matchesSearch && matchesGrade;
    });
    
    // Handle empty state layout
    if (filtered.length === 0) {
        dom.recordsTableBody.innerHTML = '';
        dom.emptyState.style.display = 'flex';
        return;
    }
    
    dom.emptyState.style.display = 'none';
    
    let html = '';
    filtered.forEach(record => {
        // Convert subjects to badges
        const subjectTagsHtml = record.subjects.map(s => `
            <span class="subject-tag">${escapeHTML(s.name)}: <span>${s.mark}</span></span>
        `).join('');
        
        const badgeClass = getGradeBadgeClass(record.grade);
        
        html += `
            <tr id="record-tr-${record.id}">
                <td class="table-student-name">${escapeHTML(record.name)}</td>
                <td>
                    <div class="subjects-tags">${subjectTagsHtml}</div>
                </td>
                <td class="text-center">${record.total.toFixed(1)}</td>
                <td class="text-center table-average-val">${record.average.toFixed(1)}%</td>
                <td class="text-center">
                    <span class="badge ${badgeClass}">${record.grade}</span>
                </td>
                <td class="text-center">
                    <div class="table-actions">
                        <button type="button" class="btn-action btn-edit" onclick="openEditModal(${record.id})" title="Edit Details">
                            <i class="fa-solid fa-pen-to-square"></i>
                        </button>
                        <button type="button" class="btn-action btn-delete" onclick="deleteRecord(${record.id})" title="Delete Record">
                            <i class="fa-regular fa-trash-can"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    });
    
    dom.recordsTableBody.innerHTML = html;
}

// --- Update Analytics Panel Indicators ---
function updateReportDashboard() {
    const count = records.length;
    dom.headerTotalRecords.textContent = count;
    
    if (count === 0) {
        dom.headerClassAvg.textContent = '0.0%';
        dom.reportTopPerformer.textContent = '-';
        dom.reportPassCount.textContent = '0';
        dom.reportFailCount.textContent = '0';
        dom.passRatePercentage.textContent = '0%';
        dom.passRateBar.style.width = '0%';
        return;
    }
    
    // Class Average Calculation
    const totalAvg = records.reduce((acc, curr) => acc + curr.average, 0);
    const classAvg = totalAvg / count;
    dom.headerClassAvg.textContent = `${classAvg.toFixed(1)}%`;
    
    // Top Performer Lookup
    const topPerformer = records.reduce((top, curr) => curr.average > top.average ? curr : top, records[0]);
    dom.reportTopPerformer.textContent = `${topPerformer.name} (${topPerformer.average.toFixed(1)}%)`;
    
    // Pass vs Fail distribution
    const passes = records.filter(r => r.grade !== 'Fail').length;
    const fails = count - passes;
    
    dom.reportPassCount.textContent = passes;
    dom.reportFailCount.textContent = fails;
    
    const passRate = (passes / count) * 100;
    dom.passRatePercentage.textContent = `${Math.round(passRate)}%`;
    dom.passRateBar.style.width = `${passRate}%`;
}

// --- Action: Export to CSV File ---
function exportToCSV() {
    if (records.length === 0) {
        alert("Spreadsheet exporter: No archived records found to export.");
        return;
    }
    
    let csvContent = "Student Name,Total Subjects,Average Mark,Grade,Subjects and Marks\n";
    
    records.forEach(r => {
        const subjectString = r.subjects.map(s => `${s.name}: ${s.mark}`).join(" | ");
        csvContent += `"${escapeCSV(r.name)}",${r.subjects.length},${r.average}%,${r.grade},"${escapeCSV(subjectString)}"\n`;
    });
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `apex_student_records_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// --- Escape text utilities ---
function escapeHTML(str) {
    return str.replace(/[&<>'"]/g, 
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag] || tag)
    );
}

function escapeCSV(str) {
    return str.replace(/"/g, '""');
}
