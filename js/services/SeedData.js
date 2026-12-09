/**
 * AOEWS Seed Data Generator
 * Creates realistic sample data with relative dates for demo purposes
 * Includes collision scenario and 150% ratio scenario
 */

import { studentRepo, courseRepo, taskRepo, availabilityRepo, workloadReportRepo, reflectionRepo, settingsRepo, goalRepo, supportResourceRepo, bookingRepo, shareRepo, advisorRecRepo, programRepo, contentRepo, notificationRepo } from '../store.js';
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
      status: 'Not Started',
      fundsNeeded: 50000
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
      status: 'In Progress',
      fundsNeeded: 75000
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
      status: 'Not Started',
      fundsNeeded: 150000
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
      status: 'Not Started',
      fundsNeeded: 0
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
      status: 'Not Started',
      fundsNeeded: 50000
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
      status: 'Not Started',
      fundsNeeded: 75000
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
      status: 'Not Started',
      fundsNeeded: 0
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
      status: 'Not Started',
      fundsNeeded: 50000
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
      status: 'Not Started',
      fundsNeeded: 0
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
      status: 'In Progress',
      fundsNeeded: 150000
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
      status: 'Not Started',
      fundsNeeded: 0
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
      status: 'Completed',
      fundsNeeded: 0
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

  // 10. Seed 8 new SWBCS repositories
  // 10a. goalRepo (3 self-development goals)
  const goals = [
    {
      studentId,
      title: 'Meningkatkan Manajemen Waktu',
      category: 'productivity',
      targetProgress: 100,
      currentProgress: 35,
      status: 'active',
      targetDate: formatForDateTimeLocal(addDays(today, 30)),
      notes: 'Fokus pada Pomodoro dan time-blocking setiap hari',
      updatedAt: new Date().toISOString()
    },
    {
      studentId,
      title: 'Menguasai Struktur Data Lanjutan',
      category: 'academic',
      targetProgress: 100,
      currentProgress: 70,
      status: 'active',
      targetDate: formatForDateTimeLocal(addDays(today, 60)),
      notes: 'Tree, Graph, Dynamic Programming - target latihan 5 soal/minggu',
      updatedAt: new Date().toISOString()
    },
    {
      studentId,
      title: 'Menyelesaikan Project Portfolio',
      category: 'career',
      targetProgress: 100,
      currentProgress: 100,
      status: 'completed',
      targetDate: formatForDateTimeLocal(addDays(today, -10)),
      notes: 'Portfolio website + 3 project showcase sudah selesai',
      updatedAt: new Date(addDays(today, -10).getTime()).toISOString()
    }
  ];
  for (const goal of goals) {
    goalRepo.create(goal);
  }

  // 10b. supportResourceRepo (4 campus services) - prevent duplicates
  if (supportResourceRepo.getAll().length === 0) {
    const supportResources = [
      {
        name: 'Konseling Mahasiswa',
        category: 'counseling',
        description: 'Layanan konseling psikologis dan dukungan kesehatan mental untuk mahasiswa',
        contact: 'konseling@binus.ac.id / 021-5345830 ext. 1234',
        schedule: 'Senin-Jumat, 08:00-16:00 WIB',
        location: 'Gedung A, Lantai 2, Ruang 201',
        isActive: true
      },
      {
        name: 'Bimbingan Akademik',
        category: 'academic_advising',
        description: 'Bimbingan pemilihan mata kuliah, perencanaan studi, dan masalah akademik',
        contact: 'bimbingan@binus.ac.id / 021-5345830 ext. 1235',
        schedule: 'Senin-Kamis, 09:00-15:00 WIB',
        location: 'Gedung B, Lantai 1, Ruang 105',
        isActive: true
      },
      {
        name: 'Pusat Karier & Kompetensi',
        category: 'career',
        description: 'Pelatihan soft skill, career fair, magang, dan penyediaan lowongan kerja',
        contact: 'career@binus.ac.id / 021-5345830 ext. 1236',
        schedule: 'Senin-Jumat, 08:30-17:00 WIB',
        location: 'Gedung C, Lantai 3, Ruang 310',
        isActive: true
      },
      {
        name: 'Layanan Kesehatan Kampus',
        category: 'health',
        description: 'Pemeriksaan kesehatan dasar, first aid, dan rujukan ke rumah sakit mitra',
        contact: 'klinik@binus.ac.id / 021-5345830 ext. 1237',
        schedule: 'Senin-Jumat, 08:00-16:00 WIB; Sabtu, 08:00-12:00 WIB',
        location: 'Gedung D, Lantai Dasar, Klinik Kampus',
        isActive: true
      }
    ];
    for (const resource of supportResources) {
      supportResourceRepo.create(resource);
    }
  }

  // Get created support resources for booking reference
  const createdResources = supportResourceRepo.getActive();

  // 10c. bookingRepo (2 bookings for demo student)
  const bookings = [
    {
      studentId,
      resourceId: createdResources[0]?.id || 'resource-1',
      counselorId: 'demo-counselor',
      status: 'pending_admin',
      verifiedNim: studentId,
      preferredDate: formatForDateTimeLocal(addDays(today, 2)).split('T')[0],
      preferredTime: '10:00',
      topic: 'Konseling stres akademik semester ini',
      counselorNote: '',
      confirmedSchedule: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      studentId,
      resourceId: createdResources[2]?.id || 'resource-3',
      counselorId: 'demo-counselor',
      status: 'confirmed',
      verifiedNim: studentId,
      preferredDate: formatForDateTimeLocal(addDays(today, 5)).split('T')[0],
      preferredTime: '14:00',
      topic: 'Konsultasi karir & persiapan magang',
      counselorNote: 'Sebaikkan persiapkan CV dan portfolio sebelum sesi',
      confirmedSchedule: formatForDateTimeLocal(addDays(today, 5)).replace('T', ' '),
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString()
    }
  ];
  for (const booking of bookings) {
    bookingRepo.create(booking);
  }

  // 10d. shareRepo (1 default config via upsertForStudent)
  shareRepo.upsertForStudent(studentId, {
    advisorId: 'demo-advisor',
    shareWorkload: true,
    shareGoals: true,
    shareCheckIn: false
  });

  // 10e. advisorRecRepo (2 recommendations from demo-advisor)
  const advisorRecs = [
    {
      studentId,
      advisorId: 'demo-advisor',
      advisorName: 'Dr. Budi Santoso',
      type: 'academic',
      title: 'Ambil Mata Kuliah Elektif: Machine Learning Dasar',
      description: 'Sangat direkomendasikan untuk memperkuat profil akademik sebelum magang. Cocok dengan minatmu di AI.',
      priority: 'high',
      resourceId: null,
      status: 'active',
      createdAt: new Date().toISOString()
    },
    {
      studentId,
      advisorId: 'demo-advisor',
      advisorName: 'Dr. Budi Santoso',
      type: 'resource',
      title: 'Manfaatkan Layanan Pusat Karier untuk Magang',
      description: 'Pusat Karier & Kompetensi sedang membuka pendaftaran magang di 20+ perusahaan mitra. Daftar sebelum batas akhir.',
      priority: 'high',
      resourceId: createdResources[2]?.id || 'resource-3',
      status: 'active',
      createdAt: new Date().toISOString()
    }
  ];
  for (const rec of advisorRecs) {
    advisorRecRepo.create(rec);
  }

  // 10f. programRepo (3 competency programs) - prevent duplicates
  if (programRepo.getAll().length === 0) {
    const programs = [
      {
        title: 'Workshop Manajemen Waktu Efektif',
        competencyArea: 'Self Management',
        schedule: 'Setiap Rabu, 13:00-15:00 WIB (4 minggu)',
        format: 'hybrid',
        description: 'Teknik Pomodoro, Time-blocking, Prioritasi Eisenhower Matrix, dan tools digital (Notion, Google Calendar).',
        isActive: true
      },
      {
        title: 'Komunikasi Efektif di Tempat Kerja',
        competencyArea: 'Communication',
        schedule: 'Setiap Kamis, 14:00-16:00 WIB (3 minggu)',
        format: 'offline',
        description: 'Public speaking, business writing, negosiasi, dan presentasi persuasif. Dilengkapi simulasi role-play.',
        isActive: true
      },
      {
        title: 'Persiapan Karier & Wawancara Kerja',
        competencyArea: 'Career Readiness',
        schedule: 'Sabtu, 09:00-12:00 WIB (2 sesi intensif)',
        format: 'online',
        description: 'Resume building, LinkedIn optimization, STAR method untuk wawancara, dan mock interview dengan HR praktisi.',
        isActive: true
      }
    ];
    for (const program of programs) {
      programRepo.create(program);
    }
  }

  // 10g. contentRepo (4 contents: 3 tips, 1 announcement) - prevent duplicates
  if (contentRepo.getAll().length === 0) {
    const contents = [
      {
        type: 'tip',
        title: 'Tips: Gunakan Aturan 2 Menit',
        body: 'Jika tugas bisa diselesaikan < 2 menit (mis. balas email singkat, filing dokumen), kerjakan SEKARANG JUGA. Jangan tumpuk di to-do list.',
        isActive: true,
        createdAt: new Date().toISOString()
      },
      {
        type: 'tip',
        title: 'Tips: Time-Blocking Harian',
        body: 'Alokasikan blok waktu khusus untuk deep work (mis. 09:00-11:00), shallow work (email, admin), dan istirahat. Lindungi blok deep work dari gangguan.',
        isActive: true,
        createdAt: new Date().toISOString()
      },
      {
        type: 'tip',
        title: 'Tips: Review Mingguan 15 Menit',
        body: 'Setiap Jumat sore, luangkan 15 menit: (1) catat pencapaian, (2) evaluasi estimasi vs realisasi, (3) rencanakan 3 prioritas minggu depan.',
        isActive: true,
        createdAt: new Date().toISOString()
      },
      {
        type: 'announcement',
        title: 'Pengumuman: Pendaftaran Magang Batch 2 Dibuka',
        body: 'Pusat Karier & Kompetensi membuka pendaftaran program magang Batch 2 periode Juli-Desember 2025. Lebih dari 25 perusahaan mitra. Batas pendaftaran: 30 Juni 2025. Info lengkap di career.binus.ac.id',
        isActive: true,
        createdAt: new Date().toISOString()
      }
    ];
    for (const content of contents) {
      contentRepo.create(content);
    }
  }

  // 10h. notificationRepo (3 notifications for demo student)
  const notifications = [
    {
      userId: studentId,
      type: 'reminder',
      title: 'Deadline Besok: Tugas 2 Kontrol Aliran',
      message: 'Tugas CS101 "Kontrol Aliran (if/else)" jatuh tempo besok. Estimasi 5 jam. Mulai sekarang untuk menghindari rush!',
      isRead: false,
      createdAt: new Date().toISOString()
    },
    {
      userId: studentId,
      type: 'tip',
      title: 'Tips Mingguan: Review 15 Menit',
      message: 'Luangkan 15 menit hari ini untuk review mingguan: catat pencapaian, evaluasi estimasi, rencanakan 3 prioritas minggu depan.',
      isRead: false,
      createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString()
    },
    {
      userId: studentId,
      type: 'booking',
      title: 'Booking Dikonfirmasi: Konsultasi Karir',
      message: 'Booking dengan Pusat Karier & Kompetensi untuk "Konsultasi karir & persiapan magang" telah dikonfirmasi pada 5 hari lagi pukul 14:00.',
      isRead: true,
      readAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
    }
  ];
  for (const notification of notifications) {
    notificationRepo.create(notification);
  }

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

  // Delete SWBCS new repositories
  const goals = goalRepo.getByStudent(studentId);
  goals.forEach(g => goalRepo.delete(g.id));

  const bookings = bookingRepo.getByStudent(studentId);
  bookings.forEach(b => bookingRepo.delete(b.id));

  const share = shareRepo.getByStudent(studentId);
  if (share) shareRepo.delete(share.id);

  const advisorRecs = advisorRecRepo.getByStudent(studentId);
  advisorRecs.forEach(r => advisorRecRepo.delete(r.id));

  const notifications = notificationRepo.getByUser(studentId);
  notifications.forEach(n => notificationRepo.delete(n.id));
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
  goalRepo.clear();
  supportResourceRepo.clear();
  bookingRepo.clear();
  shareRepo.clear();
  advisorRecRepo.clear();
  programRepo.clear();
  contentRepo.clear();
  notificationRepo.clear();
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
    settings: settingsRepo.getAll(),
    goals: goalRepo.getByStudent(studentId),
    supportResources: supportResourceRepo.getActive(),
    bookings: bookingRepo.getByStudent(studentId),
    shares: shareRepo.getByStudent(studentId) ? [shareRepo.getByStudent(studentId)] : [],
    advisorRecs: advisorRecRepo.getByStudent(studentId),
    programs: programRepo.getActive(),
    contents: contentRepo.getByType('tip').concat(contentRepo.getByType('announcement')),
    notifications: notificationRepo.getByUser(studentId)
  };
}