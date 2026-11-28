import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { chatMessages, impactLogs, routinePlans, users } from './schema.ts';

export interface ProfileUpdateInput {
  displayName?: string | null;
  locationName?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  householdSize?: number;
  commuteMode?: string;
  homeHeating?: string;
  sensitivities?: string;
}

export async function getOrCreateUser(uid: string, email: string, displayName?: string | null) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          ...(displayName ? { displayName } : {}),
          updatedAt: new Date(),
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database error in getOrCreateUser:', error);
    throw new Error('Failed to synchronize user profile.', { cause: error });
  }
}

export async function updateUserProfile(uid: string, data: ProfileUpdateInput) {
  try {
    const updatePayload: Record<string, unknown> = {
      updatedAt: new Date(),
    };
    if (data.displayName !== undefined) updatePayload.displayName = data.displayName;
    if (data.locationName !== undefined) updatePayload.locationName = data.locationName;
    if (data.latitude !== undefined) updatePayload.latitude = data.latitude;
    if (data.longitude !== undefined) updatePayload.longitude = data.longitude;
    if (data.householdSize !== undefined) updatePayload.householdSize = data.householdSize;
    if (data.commuteMode !== undefined) updatePayload.commuteMode = data.commuteMode;
    if (data.homeHeating !== undefined) updatePayload.homeHeating = data.homeHeating;
    if (data.sensitivities !== undefined) updatePayload.sensitivities = data.sensitivities;

    const result = await db
      .update(users)
      .set(updatePayload)
      .where(eq(users.uid, uid))
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database error in updateUserProfile:', error);
    throw new Error('Failed to update user profile.', { cause: error });
  }
}

export async function getUserRoutines(userId: number) {
  try {
    return await db
      .select()
      .from(routinePlans)
      .where(eq(routinePlans.userId, userId))
      .orderBy(desc(routinePlans.createdAt));
  } catch (error) {
    console.error('Database error in getUserRoutines:', error);
    throw new Error('Failed to load routine plans.', { cause: error });
  }
}

export async function replaceUserRoutines(
  userId: number,
  locationName: string,
  items: Array<{
    category: string;
    title: string;
    description: string;
    directImpact: string;
    pm25SavedUg: number;
    co2SavedKg: number;
    timeWindow: string;
  }>
) {
  try {
    await db.delete(routinePlans).where(eq(routinePlans.userId, userId));
    if (items.length === 0) return [];
    return await db
      .insert(routinePlans)
      .values(
        items.map((item) => ({
          userId,
          locationName,
          category: item.category,
          title: item.title,
          description: item.description,
          directImpact: item.directImpact,
          pm25SavedUg: item.pm25SavedUg,
          co2SavedKg: item.co2SavedKg,
          timeWindow: item.timeWindow,
          completed: false,
        }))
      )
      .returning();
  } catch (error) {
    console.error('Database error in replaceUserRoutines:', error);
    throw new Error('Failed to save tailored routines.', { cause: error });
  }
}

export async function toggleRoutineCompletion(userId: number, routineId: number, completed: boolean) {
  try {
    const result = await db
      .update(routinePlans)
      .set({ completed })
      .where(and(eq(routinePlans.id, routineId), eq(routinePlans.userId, userId)))
      .returning();
    return result[0] ?? null;
  } catch (error) {
    console.error('Database error in toggleRoutineCompletion:', error);
    throw new Error('Failed to update routine status.', { cause: error });
  }
}

export async function getUserImpactLogs(userId: number) {
  try {
    return await db
      .select()
      .from(impactLogs)
      .where(eq(impactLogs.userId, userId))
      .orderBy(desc(impactLogs.createdAt));
  } catch (error) {
    console.error('Database error in getUserImpactLogs:', error);
    throw new Error('Failed to load impact logs.', { cause: error });
  }
}

export async function createImpactLog(
  userId: number,
  entry: {
    actionTitle: string;
    replacedHabit: string;
    category: string;
    pm25AvoidedUg: number;
    co2AvoidedKg: number;
    impactExplanation: string;
    loggedDate: string;
  }
) {
  try {
    const result = await db
      .insert(impactLogs)
      .values({
        userId,
        ...entry,
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database error in createImpactLog:', error);
    throw new Error('Failed to record clean-air action.', { cause: error });
  }
}

export async function getUserChatMessages(userId: number) {
  try {
    return await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.userId, userId))
      .orderBy(chatMessages.id);
  } catch (error) {
    console.error('Database error in getUserChatMessages:', error);
    throw new Error('Failed to load chat history.', { cause: error });
  }
}

export async function appendChatMessages(
  userId: number,
  entries: Array<{ role: 'user' | 'model'; content: string; groundingLinksJson?: string | null }>
) {
  try {
    return await db
      .insert(chatMessages)
      .values(
        entries.map((entry) => ({
          userId,
          role: entry.role,
          content: entry.content,
          groundingLinksJson: entry.groundingLinksJson ?? null,
        }))
      )
      .returning();
  } catch (error) {
    console.error('Database error in appendChatMessages:', error);
    throw new Error('Failed to save chat messages.', { cause: error });
  }
}

export async function clearUserChatMessages(userId: number) {
  try {
    await db.delete(chatMessages).where(eq(chatMessages.userId, userId));
  } catch (error) {
    console.error('Database error in clearUserChatMessages:', error);
    throw new Error('Failed to clear chat history.', { cause: error });
  }
}
