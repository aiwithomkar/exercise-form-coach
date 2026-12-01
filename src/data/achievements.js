/**
 * Achievement system — all computed client-side from IndexedDB data.
 * Checks achievements after each workout and returns newly unlocked ones.
 */

import {
  getAllWorkouts,
  getStreak,
  getLifetimeReps,
  getUnlockedAchievements,
  unlockAchievement,
} from './history.js';

/**
 * All achievement definitions.
 */
export const ACHIEVEMENTS = [
  {
    id: 'first-rep',
    name: 'First Rep',
    icon: '🎯',
    description: 'Complete 1 rep of any exercise',
  },
  {
    id: 'perfect-form',
    name: 'Perfect Form',
    icon: '💎',
    description: 'Score 100 on a rep',
  },
  {
    id: 'ten-streak',
    name: 'Ten Streak',
    icon: '🔥',
    description: '10 reps in a row with score > 80 in one session',
  },
  {
    id: 'depth-master',
    name: 'Depth Master',
    icon: '⬇️',
    description: '10 squats with perfect depth',
  },
  {
    id: 'iron-core',
    name: 'Iron Core',
    icon: '🪨',
    description: 'Hold a plank for 60 seconds',
  },
  {
    id: 'centurion',
    name: 'Centurion',
    icon: '💯',
    description: '100 total reps lifetime',
  },
  {
    id: 'week-warrior',
    name: 'Week Warrior',
    icon: '📅',
    description: '7-day workout streak',
  },
  {
    id: 'pushup-pro',
    name: 'Push-Up Pro',
    icon: '💪',
    description: '20 push-ups in one session',
  },
];

/**
 * Check all achievements after a workout.
 * Returns array of newly unlocked achievements.
 *
 * @param {object} currentSession - the session that just completed
 * @returns {Promise<Array>} newly unlocked achievements
 */
export async function checkAchievements(currentSession) {
  const unlocked = await getUnlockedAchievements();
  const unlockedIds = new Set(unlocked.map((a) => a.id));
  const newlyUnlocked = [];

  // Helper: try to unlock if not already
  async function tryUnlock(id) {
    if (unlockedIds.has(id)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return;
    const success = await unlockAchievement(def);
    if (success) newlyUnlocked.push(def);
  }

  const reps = currentSession.reps || [];
  const repScores = reps.map((r) => r.formScore || 0);

  // First Rep: any rep completed
  if (currentSession.repCount > 0 || (currentSession.holdTimeMs && currentSession.holdTimeMs > 0)) {
    await tryUnlock('first-rep');
  }

  // Perfect Form: score 100 on any rep
  if (repScores.some((s) => s === 100)) {
    await tryUnlock('perfect-form');
  }

  // Ten Streak: 10 consecutive reps with score > 80 in this session
  if (repScores.length >= 10) {
    let consecutive = 0;
    for (const score of repScores) {
      consecutive = score > 80 ? consecutive + 1 : 0;
      if (consecutive >= 10) {
        await tryUnlock('ten-streak');
        break;
      }
    }
  }

  // Depth Master: 10 squats with perfect depth (score >= 90, no depth issues)
  if (currentSession.exerciseId === 'squat' && reps.length >= 10) {
    const perfectDepth = reps.filter(
      (r) => !r.issues?.some((i) => i.type === 'depth') && r.formScore >= 90
    );
    if (perfectDepth.length >= 10) {
      await tryUnlock('depth-master');
    }
  }

  // Iron Core: plank held for 60+ seconds
  if (currentSession.exerciseId === 'plank' && (currentSession.holdTimeMs || 0) >= 60000) {
    await tryUnlock('iron-core');
  }

  // Push-Up Pro: 20+ push-ups in one session
  if (currentSession.exerciseId === 'pushup' && currentSession.repCount >= 20) {
    await tryUnlock('pushup-pro');
  }

  // Centurion: 100 lifetime reps
  const lifetime = await getLifetimeReps();
  if (lifetime >= 100) {
    await tryUnlock('centurion');
  }

  // Week Warrior: 7-day streak
  const streak = await getStreak();
  if (streak >= 7) {
    await tryUnlock('week-warrior');
  }

  return newlyUnlocked;
}

/**
 * Get all achievements with their unlock status.
 */
export async function getAllAchievementsWithStatus() {
  const unlocked = await getUnlockedAchievements();
  const unlockedMap = new Map(unlocked.map((a) => [a.id, a]));

  return ACHIEVEMENTS.map((def) => ({
    ...def,
    unlocked: unlockedMap.has(def.id),
    unlockedAt: unlockedMap.get(def.id)?.unlockedAt || null,
  }));
}
