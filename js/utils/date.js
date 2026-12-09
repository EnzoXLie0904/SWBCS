/**
 * AOEWS Date Utilities
 * Date formatting, parsing, and calculation helpers
 */

/**
 * Format date for display
 * @param {Date|string} date - Date to format
 * @param {Object} options - Formatting options
 * @returns {string} Formatted date string
 */
export function formatDate(date, options = {}) {
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '-';

  const locale = options.locale || 'id-ID';
  const defaultOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...options
  };

  return d.toLocaleDateString(locale, defaultOptions);
}

/**
 * Format date as short (DD/MM/YYYY)
 * @param {Date|string} date - Date to format
 * @returns {string} Short date string
 */
export function formatDateShort(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '-';

  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Format date as ISO string (YYYY-MM-DD)
 * @param {Date|string} date - Date to format
 * @returns {string} ISO date string
 */
export function formatDateISO(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
}

/**
 * Format time (HH:MM)
 * @param {Date|string} date - Date to format
 * @returns {string} Time string
 */
export function formatTime(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '-';

  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

/**
 * Format date and time
 * @param {Date|string} date - Date to format
 * @returns {string} Date and time string
 */
export function formatDateTime(date) {
  return `${formatDateShort(date)} ${formatTime(date)}`;
}

/**
 * Format relative time (e.g., "2 days ago", "in 3 hours")
 * @param {Date|string} date - Target date
 * @param {Date} baseDate - Base date (default: now)
 * @returns {string} Relative time string
 */
export function formatRelativeTime(date, baseDate = new Date()) {
  const target = date instanceof Date ? date : new Date(date);
  const base = baseDate instanceof Date ? baseDate : new Date(baseDate);

  if (isNaN(target.getTime()) || isNaN(base.getTime())) return '-';

  const diffMs = target - base;
  const diffSec = Math.round(diffMs / 1000);
  const diffMin = Math.round(diffSec / 60);
  const diffHour = Math.round(diffMin / 60);
  const diffDay = Math.round(diffHour / 24);

  if (diffSec < 60) {
    return diffSec <= 0 ? 'just now' : `in ${diffSec}s`;
  }
  if (diffMin < 60) {
    return diffMin <= 0 ? 'just now' : `in ${diffMin}m`;
  }
  if (diffHour < 24) {
    return diffHour <= 0 ? 'today' : `in ${diffHour}h`;
  }
  if (diffDay < 7) {
    return diffDay <= 0 ? 'today' : `in ${diffDay}d`;
  }
  if (diffDay < 30) {
    const weeks = Math.round(diffDay / 7);
    return weeks <= 0 ? 'this week' : `in ${weeks}w`;
  }
  if (diffDay < 365) {
    const months = Math.round(diffDay / 30);
    return months <= 0 ? 'this month' : `in ${months}mo`;
  }

  const years = Math.round(diffDay / 365);
  return years <= 0 ? 'this year' : `in ${years}y`;
}

/**
 * Get start of day
 * @param {Date} date - Date
 * @returns {Date} Start of day
 */
export function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Get end of day
 * @param {Date} date - Date
 * @returns {Date} End of day
 */
export function endOfDay(date) {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

/**
 * Add days to date
 * @param {Date} date - Base date
 * @param {number} days - Days to add (can be negative)
 * @returns {Date} New date
 */
export function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/**
 * Add hours to date
 * @param {Date} date - Base date
 * @param {number} hours - Hours to add
 * @returns {Date} New date
 */
export function addHours(date, hours) {
  const d = new Date(date);
  d.setHours(d.getHours() + hours);
  return d;
}

/**
 * Get difference in days between two dates
 * @param {Date} date1 - First date
 * @param {Date} date2 - Second date
 * @returns {number} Days difference (can be decimal)
 */
export function diffDays(date1, date2) {
  const d1 = startOfDay(date1);
  const d2 = startOfDay(date2);
  const diffMs = d2 - d1;
  return diffMs / (1000 * 60 * 60 * 24);
}

/**
 * Get difference in hours between two dates
 * @param {Date} date1 - First date
 * @param {Date} date2 - Second date
 * @returns {number} Hours difference
 */
export function diffHours(date1, date2) {
  const d1 = new Date(date1);
  const d2 = new Date(date2);
  return (d2 - d1) / (1000 * 60 * 60);
}

/**
 * Check if date is today
 * @param {Date|string} date - Date to check
 * @returns {boolean}
 */
export function isToday(date) {
  const d = date instanceof Date ? date : new Date(date);
  const today = new Date();
  return d.getDate() === today.getDate() &&
    d.getMonth() === today.getMonth() &&
    d.getFullYear() === today.getFullYear();
}

/**
 * Check if date is in the past
 * @param {Date|string} date - Date to check
 * @returns {boolean}
 */
export function isPast(date) {
  return new Date(date) < new Date();
}

/**
 * Check if date is in the future
 * @param {Date|string} date - Date to check
 * @returns {boolean}
 */
export function isFuture(date) {
  return new Date(date) > new Date();
}

/**
 * Check if two dates are same day
 * @param {Date|string} date1 - First date
 * @param {Date|string} date2 - Second date
 * @returns {boolean}
 */
export function isSameDay(date1, date2) {
  const d1 = date1 instanceof Date ? date1 : new Date(date1);
  const d2 = date2 instanceof Date ? date2 : new Date(date2);
  return d1.getDate() === d2.getDate() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getFullYear() === d2.getFullYear();
}

/**
 * Get week start (Monday) for a date
 * @param {Date|string} date - Date
 * @returns {Date} Week start (Monday 00:00)
 */
export function getWeekStart(date) {
  const d = date instanceof Date ? new Date(date) : new Date(date);
  const day = d.getDay(); // 0 = Sunday
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday = 1
  d.setDate(diff);
  return startOfDay(d);
}

/**
 * Get week end (Sunday) for a date
 * @param {Date|string} date - Date
 * @returns {Date} Week end (Sunday 23:59)
 */
export function getWeekEnd(date) {
  const start = getWeekStart(date);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  return endOfDay(end);
}

/**
 * Get month start
 * @param {Date|string} date - Date
 * @returns {Date} Month start
 */
export function getMonthStart(date) {
  const d = date instanceof Date ? new Date(date) : new Date(date);
  d.setDate(1);
  return startOfDay(d);
}

/**
 * Get month end
 * @param {Date|string} date - Date
 * @returns {Date} Month end
 */
export function getMonthEnd(date) {
  const d = date instanceof Date ? new Date(date) : new Date(date);
  d.setMonth(d.getMonth() + 1);
  d.setDate(0);
  return endOfDay(d);
}

/**
 * Get month start (alias for getMonthStart)
 * @param {Date|string} date - Date
 * @returns {Date} Month start
 */
export function startOfMonth(date) {
  return getMonthStart(date);
}

/**
 * Get month end (alias for getMonthEnd)
 * @param {Date|string} date - Date
 * @returns {Date} Month end
 */
export function endOfMonth(date) {
  return getMonthEnd(date);
}

/**
 * Get week start (alias for getWeekStart)
 * @param {Date|string} date - Date
 * @returns {Date} Week start (Monday 00:00)
 */
export function startOfWeek(date) {
  return getWeekStart(date);
}

/**
 * Get week end (alias for getWeekEnd)
 * @param {Date|string} date - Date
 * @returns {Date} Week end (Sunday 23:59)
 */
export function endOfWeek(date) {
  return getWeekEnd(date);
}

/**
 * Add months to date
 * @param {Date} date - Base date
 * @param {number} months - Months to add (can be negative)
 * @returns {Date} New date
 */
export function addMonths(date, months) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

/**
 * Check if date is overdue (past due date)
 * @param {Date|string} date - Date to check
 * @returns {boolean}
 */
export function isOverdue(date) {
  return new Date(date) < new Date();
}

/**
 * Check if date is due soon (within 48 hours)
 * @param {Date|string} date - Date to check
 * @returns {boolean}
 */
export function isDueSoon(date) {
  const target = new Date(date);
  const now = new Date();
  const diffHours = (target - now) / (1000 * 60 * 60);
  return diffHours > 0 && diffHours <= 48;
}

/**
 * Format date for datetime-local input (alias for formatForDateTimeLocal)
 * @param {Date} date - Date
 * @returns {string} YYYY-MM-DDTHH:MM
 */
export function formatDateTimeLocal(date) {
  return formatForDateTimeLocal(date);
}

/**
 * Parse datetime-local input value to Date
 * @param {string} value - Input value (YYYY-MM-DDTHH:MM)
 * @returns {Date|null}
 */
export function parseDateTimeLocal(value) {
  if (!value) return null;
  const date = new Date(value);
  return isNaN(date.getTime()) ? null : date;
}

/**
 * Format date for datetime-local input
 * @param {Date} date - Date
 * @returns {string} YYYY-MM-DDTHH:MM
 */
export function formatForDateTimeLocal(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

/**
 * Get array of dates in range
 * @param {Date} start - Start date
 * @param {Date} end - End date
 * @returns {Date[]} Array of dates
 */
export function getDatesInRange(start, end) {
  const dates = [];
  const current = startOfDay(start);
  const endDay = startOfDay(end);

  while (current <= endDay) {
    dates.push(new Date(current));
    current.setDate(current.getDate() + 1);
  }

  return dates;
}

/**
 * Get day name (short)
 * @param {Date|string} date - Date
 * @param {string} locale - Locale
 * @returns {string} Day name
 */
export function getDayName(date, locale = 'id-ID') {
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleDateString(locale, { weekday: 'short' });
}

/**
 * Get month name (short)
 * @param {Date|string} date - Date
 * @param {string} locale - Locale
 * @returns {string} Month name
 */
export function getMonthName(date, locale = 'id-ID') {
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleDateString(locale, { month: 'short' });
}

/**
 * Format hours as "Xh Ym" (e.g., "2h 30m")
 * @param {number} hours - Hours (decimal)
 * @returns {string} Formatted string
 */
export function formatHours(hours) {
  if (hours === 0 || hours === null || hours === undefined) return '0h';
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * Format hours compactly with max 1 decimal, drop .0 (e.g., "16.6h", "35h", "0h")
 * @param {number} hours - Hours (decimal)
 * @returns {string} Formatted string
 */
export function fmtHours(hours) {
  if (hours === 0 || hours === null || hours === undefined) return '0h';
  const rounded = Math.round(hours * 10) / 10;
  return rounded % 1 === 0 ? `${rounded}h` : `${rounded}h`;
}

/**
 * Parse hours string to decimal
 * @param {string} str - Hours string (e.g., "2h 30m", "1.5")
 * @returns {number} Decimal hours
 */
export function parseHours(str) {
  if (!str) return 0;
  const num = parseFloat(str);
  if (!isNaN(num)) return num;

  // Try to parse "Xh Ym" format
  const match = str.match(/(\d+)h\s*(\d*)m?/);
  if (match) {
    const h = parseInt(match[1], 10);
    const m = parseInt(match[2] || '0', 10);
    return h + m / 60;
  }

  return 0;
}

/**
 * Get ISO week number
 * @param {Date|string} date - Date
 * @returns {number} Week number
 */
export function getWeekNumber(date) {
  const d = date instanceof Date ? new Date(date) : new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
  const week1 = new Date(d.getFullYear(), 0, 4);
  return 1 + Math.round(((d - week1) / 86400000 - 3 + (week1.getDay() + 6) % 7) / 7);
}

/**
 * Format week as "Week X, YYYY"
 * @param {Date|string} date - Date
 * @returns {string} Week string
 */
export function formatWeek(date) {
  const d = date instanceof Date ? new Date(date) : new Date(date);
  const week = getWeekNumber(d);
  return `Week ${week}, ${d.getFullYear()}`;
}