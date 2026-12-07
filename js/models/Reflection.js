/**
 * AOEWS Reflection Model
 * Weekly academic reflection with 4 questions (scale 1-5) + notes
 */

export class Reflection {
  constructor(data = {}) {
    this.id = data.id || data.reflectionId || '';
    this.studentId = data.studentId || '';
    this.weekStart = data.weekStart || ''; // ISO date string (Monday of the week)
    // Questions: scale 1-5
    this.q1 = Number(data.q1) || 0; // Apakah tugas selesai sesuai jadwal?
    this.q2 = Number(data.q2) || 0; // Apakah estimasi waktu sesuai kenyataan?
    this.q3 = Number(data.q3) || 0; // Apakah pembagian waktu belajar efektif?
    this.q4 = Number(data.q4) || 0; // Apakah waktu istirahat cukup?
    this.notes = data.notes || '';
    this.createdAt = data.createdAt || new Date().toISOString();
    this.updatedAt = data.updatedAt || new Date().toISOString();
  }

  validate() {
    const errors = [];
    if (!this.studentId) {
      errors.push('Student ID is required');
    }
    if (!this.weekStart) {
      errors.push('Week start is required');
    }
    [this.q1, this.q2, this.q3, this.q4].forEach((q, i) => {
      if (q < 1 || q > 5 || !Number.isInteger(q)) {
        errors.push(`Question ${i + 1} must be an integer between 1 and 5`);
      }
    });
    return { valid: errors.length === 0, errors };
  }

  get averageScore() {
    const scores = [this.q1, this.q2, this.q3, this.q4].filter(q => q > 0);
    if (scores.length === 0) return 0;
    return scores.reduce((a, b) => a + b, 0) / scores.length;
  }

  get isComplete() {
    return this.q1 > 0 && this.q2 > 0 && this.q3 > 0 && this.q4 > 0;
  }

  get questions() {
    return [
      { id: 'q1', key: 'q1', score: this.q1 },
      { id: 'q2', key: 'q2', score: this.q2 },
      { id: 'q3', key: 'q3', score: this.q3 },
      { id: 'q4', key: 'q4', score: this.q4 }
    ];
  }

  getQuestionText(key, lang = 'id') {
    const texts = {
      id: {
        q1: 'Apakah tugas selesai sesuai jadwal?',
        q2: 'Apakah estimasi waktu sesuai kenyataan?',
        q3: 'Apakah pembagian waktu belajar efektif?',
        q4: 'Apakah waktu istirahat cukup?'
      },
      en: {
        q1: 'Were tasks completed on schedule?',
        q2: 'Did time estimates match reality?',
        q3: 'Was study time allocation effective?',
        q4: 'Was rest time sufficient?'
      }
    };
    return texts[lang]?.[key] || texts.id[key];
  }
}

export default Reflection;