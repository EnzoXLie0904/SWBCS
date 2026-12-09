/**
 * AOEWS Storage Layer
 * localStorage wrapper with try/catch, namespace per user
 * Repository pattern ready for future API replacement
 */

const STORAGE_PREFIX = 'aoews_';
const SESSION_KEY = 'aoews_session';
const DEMO_WORKSPACE_KEY = 'demoWorkspaceId';

/**
 * Get the active workspace ID for storage namespacing.
 * In demo mode, this returns the demo student's ID so all roles share the same data.
 * @returns {string} Workspace ID
 */
function getActiveWorkspaceId() {
  const session = getSession();
  // If demo workspace is set, use it (allows role switching without data isolation)
  if (session?.demoWorkspaceId) {
    return session.demoWorkspaceId;
  }
  // Otherwise use the current user's studentId
  return session?.user?.studentId || 'anonymous';
}

/**
 * Generate namespaced key for current workspace
 * @param {string} key - Base key
 * @returns {string} Namespaced key
 */
function getNamespacedKey(key) {
  const workspaceId = getActiveWorkspaceId();
  return `${STORAGE_PREFIX}${workspaceId}_${key}`;
}

/**
 * Safe JSON parse with fallback
 * @param {string} value - JSON string
 * @param {*} fallback - Fallback value
 * @returns {*} Parsed value or fallback
 */
function safeParse(value, fallback = null) {
  try {
    return JSON.parse(value);
  } catch (e) {
    console.warn('[Storage] Parse error:', e);
    return fallback;
  }
}

/**
 * Safe JSON stringify with fallback
 * @param {*} value - Value to stringify
 * @returns {string|null} JSON string or null on error
 */
function safeStringify(value) {
  try {
    return JSON.stringify(value);
  } catch (e) {
    console.error('[Storage] Stringify error:', e);
    return null;
  }
}

/**
 * Get item from localStorage
 * @param {string} key - Storage key
 * @param {*} fallback - Fallback value
 * @returns {*} Parsed value or fallback
 */
export function getItem(key, fallback = null) {
  try {
    const namespacedKey = getNamespacedKey(key);
    const raw = localStorage.getItem(namespacedKey);
    return raw ? safeParse(raw, fallback) : fallback;
  } catch (e) {
    console.error('[Storage] getItem error:', e);
    return fallback;
  }
}

/**
 * Set item in localStorage
 * @param {string} key - Storage key
 * @param {*} value - Value to store
 * @returns {boolean} Success status
 */
export function setItem(key, value) {
  try {
    const namespacedKey = getNamespacedKey(key);
    const serialized = safeStringify(value);
    if (serialized === null) return false;
    localStorage.setItem(namespacedKey, serialized);
    return true;
  } catch (e) {
    console.error('[Storage] setItem error:', e);
    if (e.name === 'QuotaExceededError') {
      handleQuotaExceeded();
    }
    return false;
  }
}

/**
 * Remove item from localStorage
 * @param {string} key - Storage key
 * @returns {boolean} Success status
 */
export function removeItem(key) {
  try {
    const namespacedKey = getNamespacedKey(key);
    localStorage.removeItem(namespacedKey);
    return true;
  } catch (e) {
    console.error('[Storage] removeItem error:', e);
    return false;
  }
}

/**
 * Clear all items for current user
 * @returns {boolean} Success status
 */
export function clearUserData() {
  try {
    const session = getSession();
    const userId = session?.user?.studentId || 'anonymous';
    const prefix = `${STORAGE_PREFIX}${userId}_`;

    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        keysToRemove.push(key);
      }
    }

    keysToRemove.forEach(key => localStorage.removeItem(key));
    return true;
  } catch (e) {
    console.error('[Storage] clearUserData error:', e);
    return false;
  }
}

/**
 * Get all keys for current user
 * @returns {string[]} Array of keys
 */
export function getUserKeys() {
  try {
    const session = getSession();
    const userId = session?.user?.studentId || 'anonymous';
    const prefix = `${STORAGE_PREFIX}${userId}_`;

    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        keys.push(key.replace(prefix, ''));
      }
    }
    return keys;
  } catch (e) {
    console.error('[Storage] getUserKeys error:', e);
    return [];
  }
}

/**
 * Get storage usage info
 * @returns {Object} Usage info
 */
export function getStorageInfo() {
  try {
    let totalSize = 0;
    const userKeys = getUserKeys();

    userKeys.forEach(key => {
      const value = localStorage.getItem(getNamespacedKey(key));
      if (value) {
        totalSize += value.length + key.length;
      }
    });

    return {
      usedBytes: totalSize,
      usedKB: Math.round(totalSize / 1024 * 100) / 100,
      itemCount: userKeys.length,
      keys: userKeys
    };
  } catch (e) {
    console.error('[Storage] getStorageInfo error:', e);
    return { usedBytes: 0, usedKB: 0, itemCount: 0, keys: [] };
  }
}

/**
 * Handle quota exceeded error
 */
function handleQuotaExceeded() {
  // Dispatch custom event for UI to handle
  window.dispatchEvent(new CustomEvent('storage:quota-exceeded', {
    detail: { message: 'Storage quota exceeded. Please export and clear old data.' }
  }));
}

/**
 * Session management
 */
export function getSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? safeParse(raw, null) : null;
  } catch (e) {
    console.error('[Storage] getSession error:', e);
    return null;
  }
}

export function setSession(session) {
  try {
    const serialized = safeStringify(session);
    if (serialized === null) return false;
    sessionStorage.setItem(SESSION_KEY, serialized);
    return true;
  } catch (e) {
    console.error('[Storage] setSession error:', e);
    return false;
  }
}

export function clearSession() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
    return true;
  } catch (e) {
    console.error('[Storage] clearSession error:', e);
    return false;
  }
}

/**
 * Demo Workspace Management
 * Allows role switching while keeping the same data namespace
 */

/**
 * Set the demo workspace ID (demo student's studentId)
 * This enables cross-role data access in demo mode
 * @param {string} studentId - Demo student's ID
 * @returns {boolean} Success status
 */
export function setDemoWorkspace(studentId) {
  try {
    const session = getSession();
    if (!session) return false;
    const updatedSession = { ...session, demoWorkspaceId: studentId };
    return setSession(updatedSession);
  } catch (e) {
    console.error('[Storage] setDemoWorkspace error:', e);
    return false;
  }
}

/**
 * Clear the demo workspace ID (exit demo mode)
 * @returns {boolean} Success status
 */
export function clearDemoWorkspace() {
  try {
    const session = getSession();
    if (!session) return false;
    const { demoWorkspaceId, ...rest } = session;
    return setSession(rest);
  } catch (e) {
    console.error('[Storage] clearDemoWorkspace error:', e);
    return false;
  }
}

/**
 * Check if currently in demo workspace mode
 * @returns {boolean}
 */
export function isDemoWorkspace() {
  const session = getSession();
  return !!(session?.demoWorkspaceId);
}

/**
 * Get the demo workspace ID (demo student's studentId)
 * @returns {string|null}
 */
export function getDemoWorkspaceId() {
  const session = getSession();
  return session?.demoWorkspaceId || null;
}

/**
 * Export all user data as JSON
 * @returns {Object|null} Exported data or null on error
 */
export function exportUserData() {
  try {
    const session = getSession();
    const userId = session?.user?.studentId;

    if (!userId) return null;

    const data = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      userId,
      user: session.user,
      students: getItem('students'),
      courses: getItem('courses'),
      tasks: getItem('tasks'),
      availability: getItem('availability'),
      workloadReports: getItem('workloadReports'),
      reflections: getItem('reflections'),
      settings: getItem('settings'),
      goals: getItem('goals'),
      supportResources: getItem('supportResources'),
      bookings: getItem('bookings'),
      shares: getItem('shares'),
      advisorRecs: getItem('advisorRecs'),
      programs: getItem('programs'),
      contents: getItem('contents'),
      notifications: getItem('notifications')
    };

    return data;
  } catch (e) {
    console.error('[Storage] exportUserData error:', e);
    return null;
  }
}

/**
 * Import user data from JSON
 * @param {Object} data - Data to import
 * @returns {boolean} Success status
 */
export function importUserData(data) {
  try {
    if (!data || !data.userId) {
      throw new Error('Invalid import data');
    }

    const session = getSession();
    const currentUserId = session?.user?.studentId;

    if (currentUserId !== data.userId) {
      throw new Error('Import data belongs to different user');
    }

    const stores = ['students', 'courses', 'tasks', 'availability', 'workloadReports', 'reflections', 'settings', 'goals', 'supportResources', 'bookings', 'shares', 'advisorRecs', 'programs', 'contents', 'notifications'];

    stores.forEach(store => {
      if (data[store] !== undefined) {
        setItem(store, data[store]);
      }
    });

    // Update session user data if present
    if (data.user) {
      setSession({ ...session, user: data.user });
    }

    return true;
  } catch (e) {
    console.error('[Storage] importUserData error:', e);
    return false;
  }
}

/**
 * Generate unique ID
 * @returns {string} Unique ID
 */
export function generateId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Deep clone object
 * @param {*} obj - Object to clone
 * @returns {*} Cloned object
 */
export function deepClone(obj) {
  return safeParse(safeStringify(obj));
}