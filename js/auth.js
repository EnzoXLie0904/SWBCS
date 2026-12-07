/**
 * AOEWS Authentication
 * Register, login, logout, session management
 * Password hashing with SHA-256 + salt via SubtleCrypto
 */

import { getSession, setSession, clearSession } from './storage.js';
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

  const session = {
    user: sessionUser,
    loginTime: new Date().toISOString()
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
  // Seed demo student account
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
      role: 'student',
      createdAt: new Date().toISOString()
    });
  }

  // Seed demo admin account
  const demoAdmin = studentRepo.getByEmail('admin@demo.com');
  if (!demoAdmin) {
    const salt = generateSalt();
    const passwordHash = await hashPassword('admin123', salt);
    studentRepo.create({
      studentId: '20240000',
      name: 'Demo Admin',
      email: 'admin@demo.com',
      passwordHash,
      salt,
      role: 'admin',
      createdAt: new Date().toISOString()
    });
  }

  console.log('[Auth] Initialized');
}
