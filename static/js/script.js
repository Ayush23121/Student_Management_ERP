// Global state variables, now managed on the backend
let students = [];
let attendanceRecords = [];
let grades = [];
let fees = [];
let timetable = [];
let currentUserRole = null;
let editingStudentId = null;

// Utility function to show and hide messages with animation
function showMessage(elementId, message, type = 'success', duration = 3000) {
    const msgElement = document.getElementById(elementId);
    if (!msgElement) return;

    msgElement.textContent = message;
    msgElement.classList.remove('hidden', 'text-red-500', 'text-green-600');
    msgElement.classList.add(`text-${type === 'success' ? 'green-600' : 'red-500'}`);
    msgElement.classList.add('message-animate');

    // Remove animation class after fade-in to allow fade-out later
    setTimeout(() => {
        msgElement.style.animation = 'none';
    }, 500);

    setTimeout(() => {
        msgElement.classList.add('hidden');
        msgElement.style.animation = '';
    }, duration);
}

// --- Authentication and User State Management ---

document.getElementById('login-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const role = document.getElementById('user-role').value;
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const loginMessage = document.getElementById('login-message');

    if (!username || !password || role === '') {
        showMessage('login-message', 'Please fill in all fields and select a role.', 'error');
        return;
    }

    fetch('/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, role }),
        credentials: 'include'
    })
    .then(response => {
        if (!response.ok) {
            return response.json().then(err => Promise.reject(err));
        }
        return response.json();
    })
    .then(data => {
        currentUserRole = data.role;
        document.getElementById('login-section').classList.add('hidden');
        document.getElementById('dashboard').classList.remove('hidden');
        loginMessage.classList.add('hidden');
        loadDashboard();
    })
    .catch(error => {
        showMessage('login-message', error.message || 'Invalid credentials. Please try again.', 'error');
        console.error("Login failed:", error);
    });
});

document.getElementById('logout-btn').addEventListener('click', function(e) {
    e.preventDefault();
    fetch('/logout', {
        credentials: 'include'
    })
    .then(() => {
        currentUserRole = null;
        document.getElementById('dashboard').classList.add('hidden');
        document.getElementById('login-section').classList.remove('hidden');
    })
    .catch(error => {
        console.error("Logout failed:", error);
    });
});

// --- Dashboard and Navigation Management ---

function loadDashboard() {
    document.querySelectorAll('.content-section').forEach(el => el.classList.add('hidden'));
    
    document.getElementById('nav-students').style.display = 'none';
    document.getElementById('nav-attendance').style.display = 'none';
    document.getElementById('nav-grades').style.display = 'none';
    document.getElementById('nav-fees').style.display = 'none';
    document.getElementById('nav-timetable').style.display = 'none';

    if (currentUserRole === 'admin' || currentUserRole === 'professor') {
        document.getElementById('nav-students').style.display = 'block';
        document.getElementById('nav-attendance').style.display = 'block';
        document.getElementById('nav-grades').style.display = 'block';
        document.getElementById('nav-fees').style.display = 'block';
        document.getElementById('nav-timetable').style.display = 'block';
    }
    if (currentUserRole === 'student') {
        document.getElementById('nav-timetable').style.display = 'block';
        document.getElementById('nav-grades').style.display = 'block';
        document.getElementById('nav-fees').style.display = 'block';
    }
    if (currentUserRole === 'parent') {
        document.getElementById('nav-grades').style.display = 'block';
        document.getElementById('nav-fees').style.display = 'block';
    }
    
    const dashboardContent = document.getElementById('dashboard-content');
    dashboardContent.classList.remove('hidden');
    
    gsap.from(dashboardContent.children, {
        opacity: 0,
        y: 20,
        duration: 0.6,
        stagger: 0.1,
        ease: "power2.out",
        delay: 0.2
    });

    updateDashboardCards();

    loadStudents();
    loadAttendanceForm();
    loadGradesForm();
    loadFeesForm();
    loadTimetable();
}

const navSections = ['dashboard', 'students', 'attendance', 'grades', 'fees', 'timetable'];
navSections.forEach(section => {
    const navBtn = document.getElementById(`nav-${section}`);
    if (navBtn) {
        navBtn.addEventListener('click', function() {
            document.querySelectorAll('.content-section').forEach(el => el.classList.add('hidden'));

            const targetSection = document.getElementById(`${section}-content`);
            targetSection.classList.remove('hidden');

            gsap.from(targetSection.children, { opacity: 0, y: 20, duration: 0.6, stagger: 0.1, ease: "power2.out" });
        });
    }
});

// --- Student Management ---

function loadStudents() {
    fetch('/students', { credentials: 'include' })
        .then(response => response.json())
        .then(data => {
            students = data;
            const tbody = document.getElementById('students-tbody');
            const noStudents = document.getElementById('no-students');
            tbody.innerHTML = '';
            if (students.length === 0) {
                noStudents.classList.remove('hidden');
                return;
            }
            noStudents.classList.add('hidden');
            students.forEach(student => {
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td class="border px-4 py-2">${student.id}</td>
                    <td class="border px-4 py-2">${student.name}</td>
                    <td class="border px-4 py-2">${student.dob}</td>
                    <td class="border px-4 py-2">${student.year}</td>
                    <td class="border px-4 py-2">${student.major}</td>
                    <td class="border px-4 py-2">${student.email}</td>
                    <td class="border px-4 py-2">
                        <button class="text-indigo-600 hover:underline mr-2" onclick="editStudent(${student.id})">Edit</button>
                        <button class="text-red-600 hover:underline" onclick="deleteStudent(${student.id})">Delete</button>
                    </td>
                `;
                tbody.appendChild(row);
            });
            updateDashboardCards();
        });
}

document.getElementById('add-student-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const student = {
        name: document.getElementById('student-name').value,
        dob: document.getElementById('student-dob').value,
        year: document.getElementById('student-year').value,
        major: document.getElementById('student-major').value,
        email: document.getElementById('student-email').value,
        phone: document.getElementById('student-phone').value
    };

    const method = editingStudentId ? 'PUT' : 'POST';
    const url = editingStudentId ? `/students/${editingStudentId}` : '/students';

    fetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(student),
        credentials: 'include'
    })
    .then(response => response.json())
    .then(data => {
        showMessage('add-student-message', data.message, 'success');
        document.getElementById('add-student-form').reset();
        loadStudents();
        cancelEdit();
    });
});

function editStudent(id) {
    const student = students.find(s => s.id === id);
    if (student) {
        document.getElementById('student-name').value = student.name;
        document.getElementById('student-dob').value = student.dob;
        document.getElementById('student-year').value = student.year;
        document.getElementById('student-major').value = student.major;
        document.getElementById('student-email').value = student.email;
        document.getElementById('student-phone').value = student.phone;
        document.getElementById('form-title').textContent = 'Edit Student';
        document.getElementById('submit-btn').textContent = 'Update Student';
        document.getElementById('cancel-edit-btn').classList.remove('hidden');
        editingStudentId = id;
        
        // Trigger float label for pre-filled fields
        document.querySelectorAll('.form-floating > .form-control, .form-floating > .form-select').forEach(input => {
            if (input.value !== '') {
                input.classList.add('not-empty');
            }
        });
    }
}

function cancelEdit() {
    document.getElementById('add-student-form').reset();
    document.getElementById('form-title').textContent = 'Admit New Student';
    document.getElementById('submit-btn').textContent = 'Admit Student';
    document.getElementById('cancel-edit-btn').classList.add('hidden');
    editingStudentId = null;
    
    document.querySelectorAll('.form-floating > label').forEach(label => {
        label.style.top = '';
        label.style.fontSize = '';
        label.style.color = '';
        label.style.transform = '';
        label.style.backgroundColor = '';
        label.style.zIndex = '';
    });
}

document.getElementById('cancel-edit-btn').addEventListener('click', cancelEdit);

function deleteStudent(id) {
    fetch(`/students/${id}`, { method: 'DELETE', credentials: 'include' })
        .then(response => response.json())
        .then(data => {
            showMessage('add-student-message', data.message, 'success');
            loadStudents();
        });
}

function refreshStudents() {
    loadStudents();
}

// --- Attendance Management ---

function loadAttendanceForm() {
    fetch('/students', { credentials: 'include' })
        .then(response => response.json())
        .then(studentsData => {
            const tbody = document.getElementById('attendance-students-tbody');
            tbody.innerHTML = '';
            studentsData.forEach(student => {
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td class="border px-4 py-2">${student.name}</td>
                    <td class="border px-4 py-2">${student.year}</td>
                    <td class="border px-4 py-2">
                        <input type="checkbox" data-student-id="${student.id}" checked>
                    </td>
                `;
                tbody.appendChild(row);
            });
            loadAttendanceRecords();
        });
}

document.getElementById('attendance-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const date = document.getElementById('attendance-date').value;
    const records = [];
    document.querySelectorAll('#attendance-students-tbody input[type="checkbox"]').forEach(checkbox => {
        records.push({
            student_id: checkbox.dataset.studentId,
            status: checkbox.checked ? 'Present' : 'Absent',
            date: date
        });
    });

    fetch('/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records }),
        credentials: 'include'
    })
    .then(response => response.json())
    .then(data => {
        showMessage('attendance-message', data.message, 'success');
        document.getElementById('attendance-form').reset();
        loadAttendanceRecords();
    });
});

function loadAttendanceRecords() {
    fetch('/attendance', { credentials: 'include' })
        .then(response => response.json())
        .then(data => {
            attendanceRecords = data;
            const tbody = document.getElementById('attendance-records-tbody');
            const noAttendance = document.getElementById('no-attendance');
            tbody.innerHTML = '';
            if (attendanceRecords.length === 0) {
                noAttendance.classList.remove('hidden');
                return;
            }
            noAttendance.classList.add('hidden');
            attendanceRecords.forEach(record => {
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td class="border px-4 py-2">${record.date}</td>
                    <td class="border px-4 py-2">${record.student_name}</td>
                    <td class="border px-4 py-2">${record.status}</td>
                `;
                tbody.appendChild(row);
            });
            updateDashboardCards();
        });
}

function refreshAttendance() {
    loadAttendanceRecords();
}

// --- Grades Management ---

function loadGradesForm() {
    fetch('/students', { credentials: 'include' })
        .then(response => response.json())
        .then(studentsData => {
            const select = document.getElementById('grades-student');
            select.innerHTML = '<option value="">Select Student</option>';
            studentsData.forEach(student => {
                const option = document.createElement('option');
                option.value = student.id;
                option.textContent = student.name;
                select.appendChild(option);
            });
            loadGradesRecords();
        });
}

document.getElementById('grades-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const grade = {
        student_id: document.getElementById('grades-student').value,
        subject: document.getElementById('grades-subject').value,
        score: parseFloat(document.getElementById('grades-score').value)
    };

    fetch('/grades', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(grade),
        credentials: 'include'
    })
    .then(response => response.json())
    .then(data => {
        showMessage('grades-message', data.message, 'success');
        document.getElementById('grades-form').reset();
        loadGradesRecords();
    });
});

function calculateGradeLetter(score) {
    if (score >= 90) return 'A';
    if (score >= 80) return 'B';
    if (score >= 70) return 'C';
    if (score >= 60) return 'D';
    return 'F';
}

function loadGradesRecords() {
    fetch('/grades', { credentials: 'include' })
        .then(response => response.json())
        .then(data => {
            grades = data;
            const tbody = document.getElementById('grades-tbody');
            const noGrades = document.getElementById('no-grades');
            tbody.innerHTML = '';
            if (grades.length === 0) {
                noGrades.classList.remove('hidden');
                return;
            }
            noGrades.classList.add('hidden');
            grades.forEach(grade => {
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td class="border px-4 py-2">${grade.student_name}</td>
                    <td class="border px-4 py-2">${grade.subject}</td>
                    <td class="border px-4 py-2">${grade.score}</td>
                    <td class="border px-4 py-2">${calculateGradeLetter(grade.score)}</td>
                `;
                tbody.appendChild(row);
            });
            updateDashboardCards();
        });
}

function refreshGrades() {
    loadGradesForm();
}

// --- Fees Management ---

function loadFeesForm() {
    fetch('/students', { credentials: 'include' })
        .then(response => response.json())
        .then(studentsData => {
            const select = document.getElementById('fees-student');
            select.innerHTML = '<option value="">Select Student</option>';
            studentsData.forEach(student => {
                const option = document.createElement('option');
                option.value = student.id;
                option.textContent = student.name;
                select.appendChild(option);
            });
            loadFeesRecords();
        });
}

document.getElementById('fees-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const feeRecord = {
        student_id: document.getElementById('fees-student').value,
        amount: parseFloat(document.getElementById('fees-amount').value),
        date: document.getElementById('fees-date').value,
        description: document.getElementById('fees-description').value
    };

    fetch('/fees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(feeRecord),
        credentials: 'include'
    })
    .then(response => response.json())
    .then(data => {
        showMessage('fees-message', data.message, 'success');
        document.getElementById('fees-form').reset();
        loadFeesRecords();
    });
});

function loadFeesRecords() {
    fetch('/fees', { credentials: 'include' })
        .then(response => response.json())
        .then(data => {
            fees = data;
            const tbody = document.getElementById('fees-tbody');
            const noFees = document.getElementById('no-fees');
            tbody.innerHTML = '';
            if (fees.length === 0) {
                noFees.classList.remove('hidden');
                return;
            }
            noFees.classList.add('hidden');
            
            const studentBalances = {};
            students.forEach(student => {
                studentBalances[student.id] = { paid: 0, balance: 5000 };
            });

            fees.forEach(fee => {
                if (studentBalances[fee.student_id]) {
                    studentBalances[fee.student_id].paid += fee.amount;
                }
            });

            fees.forEach(fee => {
                const balance = studentBalances[fee.student_id] ? studentBalances[fee.student_id].balance - studentBalances[fee.student_id].paid : 5000;
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td class="border px-4 py-2">${fee.student_name}</td>
                    <td class="border px-4 py-2">$${fee.amount.toFixed(2)}</td>
                    <td class="border px-4 py-2">${fee.date}</td>
                    <td class="border px-4 py-2">${fee.description || 'N/A'}</td>
                    <td class="border px-4 py-2">${balance >= 0 ? `$${balance.toFixed(2)}` : 'Overpaid'}</td>
                `;
                tbody.appendChild(row);
            });
            updateDashboardCards();
        });
}

function refreshFees() {
    loadFeesForm();
}

// --- Timetable Management ---

function loadTimetable() {
    fetch('/timetable', { credentials: 'include' })
        .then(response => response.json())
        .then(data => {
            timetable = data;
            displayTimetable();
        });
}

document.getElementById('timetable-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const course = {
        name: document.getElementById('course-name').value,
        day: document.getElementById('course-day').value,
        start_time: document.getElementById('course-start').value,
        end_time: document.getElementById('course-end').value,
        professor: document.getElementById('course-professor').value
    };

    fetch('/timetable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(course),
        credentials: 'include'
    })
    .then(response => response.json())
    .then(data => {
        showMessage('timetable-message', data.message, 'success');
        document.getElementById('timetable-form').reset();
        loadTimetable();
    });
});

document.getElementById('timetable-day-filter').addEventListener('change', displayTimetable);

function displayTimetable() {
    const tbody = document.getElementById('timetable-tbody');
    const noTimetable = document.getElementById('no-timetable');
    const filterDay = document.getElementById('timetable-day-filter').value;
    tbody.innerHTML = '';

    const filteredTimetable = filterDay ? timetable.filter(course => course.day === filterDay) : timetable;

    if (filteredTimetable.length === 0) {
        noTimetable.classList.remove('hidden');
        return;
    }
    noTimetable.classList.add('hidden');
    filteredTimetable.forEach(course => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td class="border px-4 py-2">${course.name}</td>
            <td class="border px-4 py-2">${course.day}</td>
            <td class="border px-4 py-2">${course.start_time} - ${course.end_time}</td>
            <td class="border px-4 py-2">${course.professor}</td>
            <td class="border px-4 py-2">
                <button class="text-red-600 hover:underline" onclick="deleteCourse(${course.id})">Delete</button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

function deleteCourse(id) {
    fetch(`/timetable/${id}`, { method: 'DELETE', credentials: 'include' })
        .then(response => response.json())
        .then(data => {
            showMessage('timetable-message', data.message, 'success');
            loadTimetable();
        });
}

// --- Dashboard Overview ---

function updateDashboardCards() {
    document.getElementById('total-students').textContent = students.length;

    const presentRecords = attendanceRecords.filter(r => r.status === 'Present').length;
    const totalRecords = attendanceRecords.length;
    const avgAttendance = totalRecords > 0 ? Math.round((presentRecords / totalRecords) * 100) : 0;
    document.getElementById('avg-attendance').textContent = `${avgAttendance}%`;

    const totalGrades = grades.length;
    if (totalGrades > 0) {
        const avgScore = grades.reduce((sum, g) => sum + g.score, 0) / totalGrades;
        document.getElementById('avg-grades').textContent = calculateGradeLetter(avgScore);
    } else {
        document.getElementById('avg-grades').textContent = 'N/A';
    }

    let totalPending = 0;
    students.forEach(student => {
        const studentFees = fees.filter(f => f.student_id == student.id);
        const paid = studentFees.reduce((sum, f) => sum + f.amount, 0);
        const balance = 5000 - paid; // Assuming a base fee of 5000 per student
        totalPending += Math.max(0, balance);
    });
    document.getElementById('pending-fees').textContent = `$${totalPending.toFixed(2)}`;
}

document.addEventListener('DOMContentLoaded', function() {
    // Add event listeners for float labels
    document.querySelectorAll('.form-floating > .form-control, .form-floating > .form-select').forEach(input => {
        // Trigger on load for inputs that might be pre-filled by browser (e.g., username on login)
        if (input.value !== '') {
            input.classList.add('not-empty');
        }

        input.addEventListener('focus', () => {
            input.classList.add('focused');
        });
        input.addEventListener('blur', () => {
            input.classList.remove('focused');
        });
        // This is important for select and pre-filled inputs to correctly float the label
        input.addEventListener('input', () => {
            if (input.value !== '') {
                input.classList.add('not-empty');
            } else {
                input.classList.remove('not-empty');
            }
        });
        input.addEventListener('change', () => { // For select elements
            if (input.value !== '') {
                input.classList.add('not-empty');
            } else {
                input.classList.remove('not-empty');
            }
        });
    });
});