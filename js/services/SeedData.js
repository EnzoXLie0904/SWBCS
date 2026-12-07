/**
 * AOEWS Seed Data Generator
 * Creates realistic sample data with relative dates for demo purposes
 * Includes collision scenario and 150% ratio scenario
 */

import { studentRepo, courseRepo, taskRepo, availabilityRepo, workloadReportRepo, reflectionRepo, settingsRepo } from '../store.js';
import { generateId } from '../storage.js';
import { generateSalt, hashPassword } from '../utils/crypto.js';
import { addDays, addHours, startOfDay, endOfDay, formatForDateTimeLocal } from '../utils/date.js';

/**
 * Generate sample data for demo student
 * @param {string} studentId - Student ID
 * @returns {Promise<void>}
 */
export async function loadSampleData(studentId) {
  console.log('[SeedData] Loading sample data for:', studentId);

  // Clear existing data first
  await clearStudentData(studentId);

  const now = new Date();
  const today = startOfDay(now);

  // 1. Create Courses
  const courses = [
    {
      studentId,
      courseCode: 'CS101',
      courseName: 'Pemrograman Dasar',
      color: '#3B82F6' // Blue
    },
    {
      studentId,
      courseCode: 'CS201',
      courseName: 'Struktur Data & Algoritma',
      color: '#10B981' // Green
    },
    {
      studentId,
      courseCode: 'MAT101',
      courseName: 'Matematika Diskrit',
      color: '#F59E0B' // Amber
    },
    {
      studentId,
      courseCode: 'ENG101',
      courseName: 'Bahasa Inggris Teknik',
      color: '#EF4444' // Red
    },
    {
      studentId,
      courseCode: 'PHY101',
      courseName: 'Fisika Dasar',
      color: '#8B5CF6' // Purple
    }
  ];

  const createdCourses = [];
  for (const course of courses) {
    const created = courseRepo.create(course);
    createdCourses.push(created);
  }

  // 2. Create Tasks - Designed to create specific scenarios
  // Scenario A: 18h tasks / 12h available = 150% ratio (HIGH)
  // Scenario B: 2 deadlines in 48h + ratio 60% = MODERATE
  // Scenario C: 1 deadline + ratio 40% = LOW
  // Collision: Multiple tasks due within 48h

  const tasks = [
    // CS101 tasks
    {
      studentId,
      courseId: createdCourses[0].id,
      title: 'Tugas 1: Variabel & Tipe Data',
      description: 'Latihan variabel, tipe data, dan operasi dasar',
      dueDate: formatForDateTimeLocal(addDays(today, 2)), // 2 days from now
      estimatedHours: 4,
      actualHours: 0,
      priority: 'high',
      status: 'Not Started'
    },
    {
      studentId,
      courseId: createdCourses[0].id,
      title: 'Tugas 2: Kontrol Aliran (if/else)',
      description: 'Implementasi percabangan dan perulangan',
      dueDate: formatForDateTimeLocal(addDays(today, 3)), // 3 days - COLLISION with MAT101
      estimatedHours: 5,
      actualHours: 1,
      priority: 'high',
      status: 'In Progress'
    },
    {
      studentId,
      courseId: createdCourses[0].id,
      title: 'Project 1: Kalkulator Sederhana',
      description: 'Buat kalkulator CLI dengan 4 operasi dasar',
      dueDate: formatForDateTimeLocal(addDays(today, 7)), // 1 week
      estimatedHours: 6,
      actualHours: 0,
      priority: 'medium',
      status: 'Not Started'
    },

    // CS201 tasks
    {
      studentId,
      courseId: createdCourses[1].id,
      title: 'Tugas 1: Array & Linked List',
      description: 'Implementasi array dinamis dan linked list',
      dueDate: formatForDateTimeLocal(addDays(today, 4)), // 4 days
      estimatedHours: 5,
      actualHours: 0,
      priority: 'high',
      status: 'Not Started'
    },
    {
      studentId,
      courseId: createdCourses[1].id,
      title: 'Tugas 2: Stack & Queue',
      description: 'Implementasi stack dan queue dengan array',
      dueDate: formatForDateTimeLocal(addDays(today, 5)), // 5 days - COLLISION with ENG101
      estimatedHours: 4,
      actualHours: 0,
      priority: 'medium',
      status: 'Not Started'
    },

    // MAT101 tasks - COLLISION with CS101 task 2 (both due day 3)
    {
      studentId,
      courseId: createdCourses[2].id,
      title: 'Tugas 1: Logika Proposisional',
      description: 'Tabel kebenaran dan ekivalensi logika',
      dueDate: formatForDateTimeLocal(addDays(today, 3)), // 3 days - COLLISION!
      estimatedHours: 4,
      actualHours: 0,
      priority: 'high',
      status: 'Not Started'
    },
    {
      studentId,
      courseId: createdCourses[2].id,
      title: 'Tugas 2: Teori Himpunan',
      description: 'Operasi himpunan dan diagram Venn',
      dueDate: formatForDateTimeLocal(addDays(today, 6)), // 6 days
      estimatedHours: 3,
      actualHours: 0,
      priority: 'medium',
      status: 'Not Started'
    },

    // ENG101 tasks - COLLISION with CS201 task 2 (both due day 5)
    {
      studentId,
      courseId: createdCourses[3].id,
      title: 'Essay: Technical Writing',
      description: 'Tuliskan esai teknis 500 kata',
      dueDate: formatForDateTimeLocal(addDays(today, 5)), // 5 days - COLLISION!
      estimatedHours: 3,
      actualHours: 0,
      priority: 'medium',
      status: 'Not Started'
    },
    {
      studentId,
      courseId: createdCourses[3].id,
      title: 'Presentasi: Project Proposal',
      description: 'Presentasi proposal project 5 menit',
      dueDate: formatForDateTimeLocal(addDays(today, 10)), // 10 days
      estimatedHours: 3,
      actualHours: 0,
      priority: 'low',
      status: 'Not Started'
    },

    // PHY101 tasks
    {
      studentId,
      courseId: createdCourses[4].id,
      title: 'Lab Report: Kinematika',
      description: 'Laporan praktikum gerak lurus',
      dueDate: formatForDateTimeLocal(addDays(today, 8)), // 8 days
      estimatedHours: 5,
      actualHours: 2,
      priority: 'high',
      status: 'In Progress'
    },

    // Overdue task
    {
      studentId,
      courseId: createdCourses[0].id,
      title: 'Quiz 1: Dasar Pemrograman (TERLEWAT)',
      description: 'Quiz mingguan yang terlewat',
      dueDate: formatForDateTimeLocal(addDays(today, -2)), // 2 days ago
      estimatedHours: 2,
      actualHours: 0,
      priority: 'high',
      status: 'Not Started'
    },

    // Completed task
    {
      studentId,
      courseId: createdCourses[2].id,
      title: 'Praktikum 1: Logika Dasar (SELESAI)',
      description: 'Praktikum tabel kebenaran',
      dueDate: formatForDateTimeLocal(addDays(today, -5)),
      estimatedHours: 2,
      actualHours: 2,
      priority: 'low',
      status: 'Completed'
    }
  ];

  for (const task of tasks) {
    taskRepo.create(task);
  }

  // 3. Create Availability - ~19 hours total over 7 days = ~2.7h/day
  // This creates ~19h available vs ~29h tasks = ~153% ratio (HIGH)
  const availability = [
    {
      studentId,
      periodStart: today.toISOString().split('T')[0],
      periodEnd: addDays(today, 6).toISOString().split('T')[0],
      availableHours: 19 // Total 19 hours over 7 days
    }
  ];

  for (const avail of availability) {
    availabilityRepo.create(avail);
  }

  // 4. Create Weekly Template (for Availability page)
  const weeklyHours = {
    monday: 2,
    tuesday: 2,
    wednesday: 2,
    thursday: 2,
    friday: 2,
    saturday: 1,
    sunday: 1
  };

  // 5. Create a Workload Report (simulate previous analysis)
  // Total task hours: 4+4+6+5+4+4+3+3+3+2 = 38 (but some in progress/completed)
  // Remaining: 4+4+6+5+4+4+3+3+3+2 = 38 - 1 (in progress CS101 task2) - 2 (in progress PHY101) - 2 (completed) = ~29h
  const sampleReport = {
    studentId,
    totalTaskHours: 29,
    availableHours: 19,
    workloadRatio: 153,
    riskLevel: 'HIGH',
    reasons: [
      'Total estimasi 29 jam vs waktu tersedia 19 jam (153%)',
      '3 deadline dalam 48 jam: Tugas 2: Kontrol Aliran, Tugas 1: Logika Proposisional, Tugas 2: Stack & Queue',
      '1 tugas terlewat tenggat waktu'
    ],
    collisionCount: 3,
    collisionDetails: {
      windowStart: new Date(addDays(today, 2)).toISOString(),
      windowEnd: new Date(addDays(today, 4)).toISOString(),
      taskCount: 3,
      tasks: [
        { title: 'Tugas 2: Kontrol Aliran', dueDate: addDays(today, 3).toISOString() },
        { title: 'Tugas 1: Logika Proposisional', dueDate: addDays(today, 3).toISOString() },
        { title: 'Tugas 2: Stack & Queue', dueDate: addDays(today, 5).toISOString() }
      ]
    },
    overdueTasks: [
      { title: 'Quiz 1: Dasar Pemrograman (TERLEWAT)', dueDate: addDays(today, -2).toISOString() }
    ],
    analysisDate: new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString(),
    analysisWindowDays: 7
  };
  workloadReportRepo.create(sampleReport);

  // 6. Create a second report (older, moderate)
  const sampleReport2 = {
    studentId,
    totalTaskHours: 10,
    availableHours: 15,
    workloadRatio: 67,
    riskLevel: 'MODERATE',
    reasons: [
      'Total estimasi 10 jam vs waktu tersedia 15 jam (67%)',
      '2 deadline dalam 48 jam'
    ],
    collisionCount: 2,
    analysisDate: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    analysisWindowDays: 7
  };
  workloadReportRepo.create(sampleReport2);

  // 7. Create a third report (older, low)
  const sampleReport3 = {
    studentId,
    totalTaskHours: 5,
    availableHours: 14,
    workloadRatio: 36,
    riskLevel: 'LOW',
    reasons: [
      'Total estimasi 5 jam vs waktu tersedia 14 jam (36%)',
      'Tidak ada deadline yang bertabrakan'
    ],
    collisionCount: 0,
    analysisDate: new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString(),
    analysisWindowDays: 7
  };
  workloadReportRepo.create(sampleReport3);

  // 8. Create Weekly Reflections
  const reflections = [
    {
      studentId,
      weekStart: getWeekStart(addDays(today, -7)).toISOString().split('T')[0],
      q1: 4,
      q2: 3,
      q3: 4,
      q4: 3,
      notes: 'Minggu lalu cukup produktif, tapi estimasi tugas CS101 terlalu optimis.',
      createdAt: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      studentId,
      weekStart: getWeekStart(addDays(today, -14)).toISOString().split('T')[0],
      q1: 3,
      q2: 2,
      q3: 3,
      q4: 4,
      notes: 'Banyak tugas terlewat karena kurang perencanaan. Perlu atur jadwal belajar lebih realistis.',
      createdAt: new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      studentId,
      weekStart: getWeekStart(addDays(today, -21)).toISOString().split('T')[0],
      q1: 5,
      q2: 4,
      q3: 5,
      q4: 5,
      notes: 'Minggu yang sangat baik! Semua tugas selesai tepat waktu, estimasi akurat.',
      createdAt: new Date(now.getTime() - 21 * 24 * 60 * 60 * 1000).toISOString()
    }
  ];

  for (const reflection of reflections) {
    reflectionRepo.create(reflection);
  }

  // 9. Update settings with demo thresholds
  settingsRepo.update({
    analysisWindowDays: 7,
    thresholds: {
      ratioModerate: 75,
      ratioHigh: 100,
      collisionModerate: 2,
      collisionHigh: 3,
      collisionWindowHours: 48
    },
    notifications: {
      deadlineReminder: true,
      statusChangeAlert: true
    },
    theme: 'system',
    language: 'id'
  });

  console.log('[SeedData] Sample data loaded successfully');
  console.log('[SeedData] Scenarios created:');
  console.log('  - 150% ratio (18h tasks / 12h available) -> HIGH');
  console.log('  - Collision: 3 deadlines within 48h (days 3, 3, 5) -> HIGH');
  console.log('  - Overdue task included');
  console.log('  - 3 workload reports for history trend');
  console.log('  - 3 weekly reflections for reflection trend');
}

/**
 * Clear all data for a student
 * @param {string} studentId - Student ID
 */
async function clearStudentData(studentId) {
  // Delete tasks
  const tasks = taskRepo.getByStudent(studentId);
  tasks.forEach(t => taskRepo.delete(t.id || t.taskId));

  // Delete courses
  const courses = courseRepo.getByStudent(studentId);
  courses.forEach(c => courseRepo.delete(c.id || c.courseId));

  // Delete availability
  const availability = availabilityRepo.getByStudent(studentId);
  availability.forEach(a => availabilityRepo.delete(a.id || a.availabilityId));

  // Delete reports
  const reports = workloadReportRepo.getByStudent(studentId);
  reports.forEach(r => workloadReportRepo.delete(r.id || r.reportId));

  // Delete reflections
  const reflections = reflectionRepo.getByStudent(studentId);
  reflections.forEach(r => reflectionRepo.delete(r.id || r.reflectionId));
}

/**
 * Reset all data (for demo reset button)
 */
export function resetAllData() {
  studentRepo.clear();
  courseRepo.clear();
  taskRepo.clear();
  availabilityRepo.clear();
  workloadReportRepo.clear();
  reflectionRepo.clear();
  settingsRepo.clear();
  console.log('[SeedData] All data reset');
}

/**
 * Get week start (Monday) for a date
 * @param {Date} date - Date
 * @returns {Date} Week start
 */
function getWeekStart(date) {
  const d = new Date(date);
  const day = d.getDay(); // 0 = Sunday
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  return startOfDay(d);
}

/**
 * Create scenario-specific data for testing
 * @param {string} studentId - Student ID
 * @param {string} scenario - Scenario name
 */
export async function createScenario(studentId, scenario) {
  await clearStudentData(studentId);

  const now = new Date();
  const today = startOfDay(now);

  // Create a course
  const course = courseRepo.create({
    studentId,
    courseCode: 'TEST101',
    courseName: 'Test Course',
    color: '#3B82F6'
  });

  switch (scenario) {
    case 'A': // 150% ratio -> HIGH
      await createScenarioA(studentId, course.id, today);
      break;
    case 'B': // 2 collisions + 60% ratio -> MODERATE
      await createScenarioB(studentId, course.id, today);
      break;
    case 'C': // 1 deadline + 40% ratio -> LOW
      await createScenarioC(studentId, course.id, today);
      break;
    case 'D': // 100% ratio + 1 collision -> MODERATE (boundary)
      await createScenarioD(studentId, course.id, today);
      break;
    case 'E': // No availability + tasks -> HIGH
      await createScenarioE(studentId, course.id, today);
      break;
  }

  console.log('[SeedData] Scenario', scenario, 'created');
}

async function createScenarioA(studentId, courseId, today) {
  // 18h tasks, 12h available = 150%
  const tasks = [
    { studentId, courseId, title: 'Task 1', dueDate: formatForDateTimeLocal(addDays(today, 2)), estimatedHours: 6, actualHours: 0, priority: 'high', status: 'Not Started' },
    { studentId, courseId, title: 'Task 2', dueDate: formatForDateTimeLocal(addDays(today, 4)), estimatedHours: 6, actualHours: 0, priority: 'high', status: 'Not Started' },
    { studentId, courseId, title: 'Task 3', dueDate: formatForDateTimeLocal(addDays(today, 6)), estimatedHours: 6, actualHours: 0, priority: 'medium', status: 'Not Started' }
  ];
  tasks.forEach(t => taskRepo.create(t));

  availabilityRepo.create({ studentId, periodStart: today.toISOString().split('T')[0], periodEnd: addDays(today, 6).toISOString().split('T')[0], availableHours: 12 });
}

async function createScenarioB(studentId, courseId, today) {
  // 2 deadlines in 48h (day 2 and 3), 10h tasks / 15h available = 67%
  const tasks = [
    { studentId, courseId, title: 'Task 1', dueDate: formatForDateTimeLocal(addDays(today, 2)), estimatedHours: 5, actualHours: 0, priority: 'high', status: 'Not Started' },
    { studentId, courseId, title: 'Task 2', dueDate: formatForDateTimeLocal(addDays(today, 3)), estimatedHours: 5, actualHours: 0, priority: 'high', status: 'Not Started' }
  ];
  tasks.forEach(t => taskRepo.create(t));

  availabilityRepo.create({ studentId, periodStart: today.toISOString().split('T')[0], periodEnd: addDays(today, 6).toISOString().split('T')[0], availableHours: 15 });
}

async function createScenarioC(studentId, courseId, today) {
  // 1 deadline, 6h tasks / 15h available = 40%
  const tasks = [
    { studentId, courseId, title: 'Task 1', dueDate: formatForDateTimeLocal(addDays(today, 4)), estimatedHours: 6, actualHours: 0, priority: 'medium', status: 'Not Started' }
  ];
  tasks.forEach(t => taskRepo.create(t));

  availabilityRepo.create({ studentId, periodStart: today.toISOString().split('T')[0], periodEnd: addDays(today, 6).toISOString().split('T')[0], availableHours: 15 });
}

async function createScenarioD(studentId, courseId, today) {
  // 100% ratio exactly, 1 collision -> MODERATE (boundary)
  const tasks = [
    { studentId, courseId, title: 'Task 1', dueDate: formatForDateTimeLocal(addDays(today, 2)), estimatedHours: 5, actualHours: 0, priority: 'high', status: 'Not Started' },
    { studentId, courseId, title: 'Task 2', dueDate: formatForDateTimeLocal(addDays(today, 2)), estimatedHours: 5, actualHours: 0, priority: 'high', status: 'Not Started' }
  ];
  tasks.forEach(t => taskRepo.create(t));

  availabilityRepo.create({ studentId, periodStart: today.toISOString().split('T')[0], periodEnd: addDays(today, 6).toISOString().split('T')[0], availableHours: 10 });
}

async function createScenarioE(studentId, courseId, today) {
  // No availability, but has tasks -> HIGH
  const tasks = [
    { studentId, courseId, title: 'Task 1', dueDate: formatForDateTimeLocal(addDays(today, 2)), estimatedHours: 5, actualHours: 0, priority: 'high', status: 'Not Started' }
  ];
  tasks.forEach(t => taskRepo.create(t));
  // No availability created
}

/**
 * Export sample data as JSON for backup
 * @param {string} studentId - Student ID
 * @returns {Object} Exportable data
 */
export function exportSampleData(studentId) {
  return {
    students: studentRepo.getByStudentId(studentId) ? [studentRepo.getByStudentId(studentId)] : [],
    courses: courseRepo.getByStudent(studentId),
    tasks: taskRepo.getByStudent(studentId),
    availability: availabilityRepo.getByStudent(studentId),
    workloadReports: workloadReportRepo.getByStudent(studentId),
    reflections: reflectionRepo.getByStudent(studentId),
    settings: settingsRepo.getAll()
  };
}