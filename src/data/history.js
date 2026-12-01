/**
 * IndexedDB workout history.
 * Database: formcoach-db, version 1
 * Object stores: workouts (autoIncrement), achievements (keyPath: id)
 *
 * Fallback: localStorage if IndexedDB unavailable (private browsing).
 */

const DB_NAME = 'formcoach-db';
const DB_VERSION = 1;
const STORE_WORKOUTS = 'workouts';
const STORE_ACHIEVEMENTS = 'achievements';

let db = null;
let useLocalStorage = false;

/**
 * Open (or create) the database. Call once at app startup.
 */
export async function openDB() {
  if (db) return db;

  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      useLocalStorage = true;
      resolve(null);
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const database = event.target.result;

      if (!database.objectStoreNames.contains(STORE_WORKOUTS)) {
        const store = database.createObjectStore(STORE_WORKOUTS, { autoIncrement: true });
        store.createIndex('date', 'date', { unique: false });
        store.createIndex('exercise', 'exercise', { unique: false });
      }

      if (!database.objectStoreNames.contains(STORE_ACHIEVEMENTS)) {
        database.createObjectStore(STORE_ACHIEVEMENTS, { keyPath: 'id' });
      }
    };

    request.onsuccess = (event) => {
      db = event.target.result;
      resolve(db);
    };

    request.onerror = () => {
      useLocalStorage = true;
      resolve(null);
    };
  });
}

/**
 * Save a workout session.
 *
 * @param {object} session - { repCount, avgScore, durationMs, reps, exerciseId, holdTimeMs? }
 */
export async function saveWorkout(session) {
  const workout = {
    date: new Date().toISOString(),
    dateKey: new Date().toISOString().slice(0, 10), // YYYY-MM-DD for streak calc
    exercise: session.exerciseId || 'squat',
    repCount: session.repCount || 0,
    avgScore: session.avgScore || 0,
    durationMs: session.durationMs || 0,
    holdTimeMs: session.holdTimeMs || 0,
    repScores: (session.reps || []).map((r) => r.formScore || 0),
    issues: getIssuesSummary(session.reps || []),
  };

  if (useLocalStorage) {
    const history = getLocalStorageHistory();
    history.push(workout);
    localStorage.setItem('formcoach-workouts', JSON.stringify(history));
    return;
  }

  await openDB();
  if (!db) return;

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_WORKOUTS, 'readwrite');
    tx.objectStore(STORE_WORKOUTS).add(workout);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Get all workouts, newest first.
 */
export async function getAllWorkouts() {
  if (useLocalStorage) {
    return getLocalStorageHistory().reverse();
  }

  await openDB();
  if (!db) return [];

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_WORKOUTS, 'readonly');
    const store = tx.objectStore(STORE_WORKOUTS);
    const request = store.getAll();
    request.onsuccess = () => resolve((request.result || []).reverse());
    request.onerror = () => resolve([]);
  });
}

/**
 * Get workouts from the last N days.
 */
export async function getRecentWorkouts(days) {
  const all = await getAllWorkouts();
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  return all.filter((w) => new Date(w.date) >= cutoff);
}

/**
 * Calculate the current streak (consecutive days with at least 1 workout).
 */
export async function getStreak() {
  const all = await getAllWorkouts();
  if (all.length === 0) return 0;

  // Get unique workout dates (YYYY-MM-DD), sorted descending
  const dates = [...new Set(all.map((w) => w.dateKey))].sort().reverse();

  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  // Streak must include today or yesterday
  if (dates[0] !== today && dates[0] !== yesterday) return 0;

  let streak = 1;
  for (let i = 1; i < dates.length; i++) {
    const prev = new Date(dates[i - 1]);
    const curr = new Date(dates[i]);
    const diffDays = (prev - curr) / 86400000;

    if (diffDays === 1) {
      streak++;
    } else {
      break;
    }
  }

  return streak;
}

/**
 * Get stats per exercise: total reps, total workouts, best score, total time.
 */
export async function getExerciseStats(exerciseId) {
  const all = await getAllWorkouts();
  const filtered = all.filter((w) => w.exercise === exerciseId);

  if (filtered.length === 0) {
    return { totalWorkouts: 0, totalReps: 0, bestScore: 0, totalTimeMs: 0, bestHoldTimeMs: 0 };
  }

  return {
    totalWorkouts: filtered.length,
    totalReps: filtered.reduce((s, w) => s + w.repCount, 0),
    bestScore: Math.max(...filtered.map((w) => w.avgScore)),
    totalTimeMs: filtered.reduce((s, w) => s + w.durationMs, 0),
    bestHoldTimeMs: Math.max(...filtered.map((w) => w.holdTimeMs || 0)),
  };
}

/**
 * Get lifetime total reps across all exercises.
 */
export async function getLifetimeReps() {
  const all = await getAllWorkouts();
  return all.reduce((s, w) => s + w.repCount, 0);
}

// --- Achievement store helpers ---

export async function getUnlockedAchievements() {
  if (useLocalStorage) {
    return JSON.parse(localStorage.getItem('formcoach-achievements') || '[]');
  }

  await openDB();
  if (!db) return [];

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_ACHIEVEMENTS, 'readonly');
    const request = tx.objectStore(STORE_ACHIEVEMENTS).getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => resolve([]);
  });
}

export async function unlockAchievement(achievement) {
  const record = { ...achievement, unlockedAt: new Date().toISOString() };

  if (useLocalStorage) {
    const achievements = JSON.parse(localStorage.getItem('formcoach-achievements') || '[]');
    if (achievements.some((a) => a.id === record.id)) return false;
    achievements.push(record);
    localStorage.setItem('formcoach-achievements', JSON.stringify(achievements));
    return true;
  }

  await openDB();
  if (!db) return false;

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_ACHIEVEMENTS, 'readwrite');
    const store = tx.objectStore(STORE_ACHIEVEMENTS);

    // Check if already unlocked
    const getReq = store.get(record.id);
    getReq.onsuccess = () => {
      if (getReq.result) {
        resolve(false); // already unlocked
      } else {
        store.add(record);
        resolve(true);
      }
    };
    getReq.onerror = () => resolve(false);
  });
}

// --- Helpers ---

function getIssuesSummary(reps) {
  const counts = {};
  for (const rep of reps) {
    if (!rep.issues) continue;
    for (const issue of rep.issues) {
      counts[issue.type] = (counts[issue.type] || 0) + 1;
    }
  }
  return counts;
}

function getLocalStorageHistory() {
  try {
    return JSON.parse(localStorage.getItem('formcoach-workouts') || '[]');
  } catch {
    return [];
  }
}

/**
 * Check if using localStorage fallback (for UI notice).
 */
export function isUsingFallback() {
  return useLocalStorage;
}
