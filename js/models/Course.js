/**
 * AOEWS Course Model
 * Course(courseId, courseName, courseCode)
 */

export class Course {
  constructor(data = {}) {
    this.id = data.id || data.courseId || '';
    this.studentId = data.studentId || '';
    this.courseCode = data.courseCode || '';
    this.courseName = data.courseName || '';
    this.color = data.color || '#3B82F6'; // Default blue
    this.createdAt = data.createdAt || new Date().toISOString();
    this.updatedAt = data.updatedAt || new Date().toISOString();
  }

  validate() {
    const errors = [];
    if (!this.courseCode || this.courseCode.trim().length < 2) {
      errors.push('Course code is required');
    }
    if (!this.courseName || this.courseName.trim().length < 2) {
      errors.push('Course name is required');
    }
    if (!this.studentId) {
      errors.push('Student ID is required');
    }
    if (this.color && !/^#[0-9A-Fa-f]{6}$/.test(this.color)) {
      errors.push('Color must be a valid hex color');
    }
    return { valid: errors.length === 0, errors };
  }

  getDisplayName() {
    return `${this.courseCode} - ${this.courseName}`;
  }
}

export default Course;