/**
 * AOEWS Student Model
 * Student(studentId, name, email, password)
 * Note: password is stored as hash + salt, not plain text
 */

export class Student {
  constructor(data = {}) {
    this.studentId = data.studentId || '';
    this.name = data.name || '';
    this.email = data.email || '';
    this.passwordHash = data.passwordHash || '';
    this.salt = data.salt || '';
    this.role = data.role || 'student'; // 'student' | 'admin'
    this.createdAt = data.createdAt || new Date().toISOString();
    this.updatedAt = data.updatedAt || new Date().toISOString();
  }

  /**
   * Validate student data
   * @returns {Object} { valid: boolean, errors: string[] }
   */
  validate() {
    const errors = [];

    if (!this.studentId || !/^\d{8,10}$/.test(this.studentId)) {
      errors.push('Student ID must be 8-10 digits');
    }
    if (!this.name || this.name.trim().length < 2) {
      errors.push('Name must be at least 2 characters');
    }
    if (!this.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email)) {
      errors.push('Invalid email format');
    }
    if (this.role && !['student', 'admin'].includes(this.role)) {
      errors.push('Role must be student or admin');
    }

    return { valid: errors.length === 0, errors };
  }

  /**
   * Get safe object for session storage (no password data)
   * @returns {Object}
   */
  toSessionUser() {
    return {
      studentId: this.studentId,
      name: this.name,
      email: this.email,
      role: this.role
    };
  }

  /**
   * Get display name
   * @returns {string}
   */
  getDisplayName() {
    return this.name || this.email.split('@')[0];
  }

  /**
   * Check if admin
   * @returns {boolean}
   */
  isAdmin() {
    return this.role === 'admin';
  }
}

export default Student;