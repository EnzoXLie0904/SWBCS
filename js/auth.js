/**
 * AOEWS Authentication
 * Register, login, logout, session management
 * Password hashing with SHA-256 + salt via SubtleCrypto
 */

import { getSession, setSession, clearSession, setDemoWorkspace, clearDemoWorkspace, isDemoWorkspace, getDemoWorkspaceId } from './storage.js';
import { studentRepo, taskRepo, courseRepo, availabilityRepo } from './store.js';
import { navigate } from './router.js';
import { showToast } from './ui.js';
import { t } from './i18n.js';
import { generateId } from './storage.js';
import { generateSalt, hashPassword, verifyPassword } from './utils/crypto.js';
import { loadSampleData } from './services/SeedData.js';

// Session key
const SESSION_KEY = 'aoews_session';

/**
 * Role definitions and demo profiles
 */
export const ROLES = {
  STUDENT: 'student',
  ADVISOR: 'advisor',
  COUNSELOR: 'counselor',
  ADMIN: 'admin'
};

export const DEMO_PROFILES = {
  [ROLES.STUDENT]: {
    id: '20240001',
    name: 'Demo Student',
    email: 'student@demo.com',
    role: ROLES.STUDENT,
    label: 'Mahasiswa Demo'
  },
  [ROLES.ADVISOR]: {
    id: 'demo-advisor',
    name: 'Dr. Budi Santoso',
    email: 'advisor@swbcs.demo',
    role: ROLES.ADVISOR,
    label: 'Academic Advisor'
  },
  [ROLES.COUNSELOR]: {
    id: 'demo-counselor',
    name: 'Rina Wijaya, M.Psi.',
    email: 'counselor@swbcs.demo',
    role: ROLES.COUNSELOR,
    label: 'Counselor'
  },
  [ROLES.ADMIN]: {
    id: 'demo-admin',
    name: 'Admin Layanan Mahasiswa',
    email: 'admin@swbcs.demo',
    role: ROLES.ADMIN,
    label: 'Student Support Admin'
  }
};

/**
 * Get current user's role (defaults to 'student' for backward compatibility)
 * @returns {string} Current role
 */
export function getCurrentRole() {
  const user = getCurrentUser();
  return user?.role || ROLES.STUDENT;
}

/**
 * Check if current user has any of the specified roles
 * @param {...string} roles - Roles to check
 * @returns {boolean} True if user has any of the roles
 */
export function hasRole(...roles) {
  const currentRole = getCurrentRole();
  return roles.includes(currentRole);
}

/**
 * Switch demo role while keeping the same workspace data
 * @param {string} role - Role to switch to ('student' | 'advisor' | 'counselor' | 'admin')
 * @returns {Promise<Object>} Result with success status
 */
export async function switchDemoRole(role) {
  const validRoles = Object.values(ROLES);
  if (!validRoles.includes(role)) {
    return { success: false, error: 'Invalid role' };
  }

  const profile = DEMO_PROFILES[role];
  if (!profile) {
    return { success: false, error: 'Demo profile not found' };
  }

  // Get current session to preserve demo workspace
  const existingSession = getSession();
  const demoStudentId = DEMO_PROFILES[ROLES.STUDENT].id;
  const demoWorkspaceId = existingSession?.demoWorkspaceId || demoStudentId;

  // Build updated session with demoWorkspaceId explicitly included
  // Works both when already logged in and when called from Login page (if existingSession is null)
  const updatedSession = {
    ...(existingSession || { loggedInAt: new Date().toISOString() }),
    demoWorkspaceId,
    isDemo: true,
    user: {
      studentId: profile.id,
      name: profile.name,
      email: profile.email,
      role: profile.role
    }
  };

  setSession(updatedSession);

  // Show toast notification
  showToast('info', 'Peran Demo Berubah', `Sekarang masuk sebagai ${profile.label} (${profile.name})`);

  return { success: true, user: updatedSession.user };
}

/**
 * Initialize demo accounts for all 4 roles
 * @returns {Promise<void>}
 */
export async function initDemoAccounts() {
  // Demo Student (existing)
  const demoStudent = studentRepo.getByEmail('student@demo.com');
  if (!demoStudent) {
    const salt = generateSalt();
    const passwordHash = await hashPassword('demo123', salt);
    studentRepo.create({
      studentId: '20240001',
      name: 'Demo Student',
      email: 'student@demo.com',
      passwordHash,
      salt,
      role: ROLES.STUDENT,
      createdAt: new Date().toISOString()
    });
  }

  // Demo Advisor
  const demoAdvisor = studentRepo.getByEmail('advisor@swbcs.demo');
  if (!demoAdvisor) {
    const salt = generateSalt();
    const passwordHash = await hashPassword('advisor123', salt);
    studentRepo.create({
      studentId: 'demo-advisor',
      name: 'Dr. Budi Santoso',
      email: 'advisor@swbcs.demo',
      passwordHash,
      salt,
      role: ROLES.ADVISOR,
      createdAt: new Date().toISOString()
    });
  }

  // Demo Counselor
  const demoCounselor = studentRepo.getByEmail('counselor@swbcs.demo');
  if (!demoCounselor) {
    const salt = generateSalt();
    const passwordHash = await hashPassword('counselor123', salt);
    studentRepo.create({
      studentId: 'demo-counselor',
      name: 'Rina Wijaya, M.Psi.',
      email: 'counselor@swbcs.demo',
      passwordHash,
      salt,
      role: ROLES.COUNSELOR,
      createdAt: new Date().toISOString()
    });
  }

  // Demo Admin
  const demoAdmin = studentRepo.getByEmail('admin@swbcs.demo');
  if (!demoAdmin) {
    const salt = generateSalt();
    const passwordHash = await hashPassword('admin123', salt);
    studentRepo.create({
      studentId: 'demo-admin',
      name: 'Admin Layanan Mahasiswa',
      email: 'admin@swbcs.demo',
      passwordHash,
      salt,
      role: ROLES.ADMIN,
      createdAt: new Date().toISOString()
    });
  }

  console.log('[Auth] Demo accounts initialized for all 4 roles');
}

/**
 * Validate email format
 * @param {string} email - Email to validate
 * @returns {boolean} Valid email
 */
export function validateEmail(email) {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email);
}

/**
 * Validate password strength
 * @param {string} password - Password to validate
 * @returns {Object} Validation result
 */
export function validatePassword(password) {
  const errors = [];

  if (password.length < 8) {
    errors.push('Password must be at least 8 characters');
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Validate student ID format (Binus format)
 * @param {string} studentId - Student ID
 * @returns {boolean}
 */
export function validateStudentId(studentId) {
  // Binus student ID format: typically 8-10 digits
  return /^\d{8,10}$/.test(studentId);
}

/**
 * Register new student
 * @param {Object} data - Registration data
 * @returns {Promise<Object>} Result with success status
 */
export async function register(data) {
  const { studentId, name, email, password, confirmPassword } = data;

  // Validate inputs
  if (!studentId || !name || !email || !password) {
    return { success: false, error: 'All fields are required' };
  }

  if (!validateStudentId(studentId)) {
    return { success: false, error: 'Invalid student ID format' };
  }

  if (!validateEmail(email)) {
    return { success: false, error: 'Invalid email format' };
  }

  const passwordValidation = validatePassword(password);
  if (!passwordValidation.valid) {
    return { success: false, error: passwordValidation.errors.join(', ') };
  }

  if (password !== confirmPassword) {
    return { success: false, error: 'Passwords do not match' };
  }

  // Check if email already exists
  const existingByEmail = studentRepo.getByEmail(email);
  if (existingByEmail) {
    return { success: false, error: 'Email already registered' };
  }

  // Check if student ID already exists
  const existingById = studentRepo.getByStudentId(studentId);
  if (existingById) {
    return { success: false, error: 'Student ID already registered' };
  }

  // Hash password
  const salt = generateSalt();
  const passwordHash = await hashPassword(password, salt);

  // Create student record
  const student = {
    studentId,
    name,
    email: email.toLowerCase(),
    passwordHash,
    salt,
    role: 'student',
    createdAt: new Date().toISOString()
  };

  studentRepo.create(student);

  // Auto-login after registration
  await login(email, password);

  return { success: true, student };
}

/**
 * Login student
 * @param {string} email - Email
 * @param {string} password - Password
 * @returns {Promise<Object>} Result with success status
 */
export async function login(email, password) {
  if (!email || !password) {
    return { success: false, error: 'Email and password are required' };
  }

  const student = studentRepo.getByEmail(email.toLowerCase());
  if (!student) {
    return { success: false, error: 'Invalid email or password' };
  }

  const isValid = await verifyPassword(password, student.passwordHash, student.salt);
  if (!isValid) {
    return { success: false, error: 'Invalid email or password' };
  }

  // Create session (exclude password data)
  const sessionUser = {
    studentId: student.studentId,
    name: student.name,
    email: student.email,
    role: student.role
  };

  // Check if this is a demo account - if so, set demoWorkspaceId to demo student's ID
  const demoEmails = Object.values(DEMO_PROFILES).map(p => p.email);
  const isDemoAccount = demoEmails.includes(student.email.toLowerCase());
  const demoStudentId = DEMO_PROFILES[ROLES.STUDENT].id;

  const session = {
    user: sessionUser,
    loginTime: new Date().toISOString(),
    ...(isDemoAccount && { demoWorkspaceId: demoStudentId, isDemo: true })
  };

  setSession(session);

  showToast('success', t('welcomeBack'), `${t('welcomeBack')} ${student.name}`);

  // Auto-load sample data for demo student if no data exists
  if (student.email === 'student@demo.com') {
    const userTasks = taskRepo.getByStudent(student.studentId);
    const userCourses = courseRepo.getByStudent(student.studentId);
    if (userTasks.length === 0 && userCourses.length === 0) {
      await loadSampleData(student.studentId);
      showToast('info', t('noData'), t('noDataDesc'));
    }
  }

  // Redirect based on role
  if (student.role === 'admin') {
    navigate('/admin');
  } else {
    navigate('/dashboard');
  }

  return { success: true, user: sessionUser };
}

/**
 * Logout current user
 */
export function logout() {
  clearSession();
  navigate('/login', { replace: true });
  showToast('info', t('loggedOut'), t('loggedOutDesc'));
}

/**
 * Get current user from session
 * @returns {Object|null} Current user or null
 */
export function getCurrentUser() {
  const session = getSession();
  return session?.user || null;
}

/**
 * Check if user is authenticated
 * @returns {boolean}
 */
export function isAuthenticated() {
  return getCurrentUser() !== null;
}

/**
 * Check if current user is admin
 * @returns {boolean}
 */
export function isAdmin() {
  const user = getCurrentUser();
  return user?.role === 'admin';
}

/**
 * Get current student ID
 * @returns {string|null}
 */
export function getCurrentStudentId() {
  const user = getCurrentUser();
  return user?.studentId || null;
}

/**
 * Update user profile
 * @param {Object} data - Profile data to update
 * @returns {Promise<Object>} Result
 */
export async function updateProfile(data) {
  const user = getCurrentUser();
  if (!user) {
    return { success: false, error: 'Not authenticated' };
  }

  const student = studentRepo.getById(user.studentId);
  if (!student) {
    return { success: false, error: 'Student not found' };
  }

  // Update allowed fields
  if (data.name) student.name = data.name;
  if (data.email && validateEmail(data.email)) {
    // Check if email is already taken by another user
    const existing = studentRepo.getByEmail(data.email.toLowerCase());
    if (existing && existing.studentId !== student.studentId) {
      return { success: false, error: 'Email already in use' };
    }
    student.email = data.email.toLowerCase();
  }

  studentRepo.update(student);

  // Update session
  const session = getSession();
  session.user.name = student.name;
  session.user.email = student.email;
  setSession(session);

  showToast('success', t('profileUpdated'), t('profileUpdatedDesc'));
  return { success: true, student };
}

/**
 * Change password
 * @param {string} currentPassword - Current password
 * @param {string} newPassword - New password
 * @returns {Promise<Object>} Result
 */
export async function changePassword(currentPassword, newPassword) {
  const user = getCurrentUser();
  if (!user) {
    return { success: false, error: 'Not authenticated' };
  }

  const student = studentRepo.getById(user.studentId);
  if (!student) {
    return { success: false, error: 'Student not found' };
  }

  const isValid = await verifyPassword(currentPassword, student.passwordHash, student.salt);
  if (!isValid) {
    return { success: false, error: 'Current password is incorrect' };
  }

  const passwordValidation = validatePassword(newPassword);
  if (!passwordValidation.valid) {
    return { success: false, error: passwordValidation.errors.join(', ') };
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(newPassword, salt);

  student.passwordHash = passwordHash;
  student.salt = salt;
  studentRepo.update(student);

  showToast('success', t('passwordChanged'), t('passwordChangedDesc'));
  return { success: true };
}

/**
 * Reset all data for a student
 * @param {string} studentId - Student ID
 * @returns {Promise<Object>} Result
 */
export async function resetData(studentId) {
  // Clear tasks
  const tasks = taskRepo.getByStudent(studentId);
  tasks.forEach(task => taskRepo.delete(task.taskId));

  // Clear courses
  const courses = courseRepo.getByStudent(studentId);
  courses.forEach(course => courseRepo.delete(course.courseId));

  // Clear availability
  const availability = availabilityRepo.getByStudent(studentId);
  availability.forEach(a => availabilityRepo.delete(a.availabilityId));

  // Clear workload reports (history)
  const { workloadReportRepo } = await import('./store.js');
  const reports = workloadReportRepo.getByStudent(studentId);
  reports.forEach(report => workloadReportRepo.delete(report.reportId));

  // Clear reflections
  const { reflectionRepo } = await import('./store.js');
  const reflections = reflectionRepo.getByStudent(studentId);
  reflections.forEach(reflection => reflectionRepo.delete(reflection.reflectionId));

  showToast('success', t('dataReset'), t('dataResetDesc'));
  return { success: true };
}

/**
 * Initialize auth system - seed demo accounts if they don't exist
 * @returns {Promise<void>}
 */
export async function initAuth() {
  await initDemoAccounts();
  console.log('[Auth] Initialized');
}
