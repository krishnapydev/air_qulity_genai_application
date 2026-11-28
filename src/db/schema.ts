import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  locationName: text('location_name'),
  latitude: doublePrecision('latitude'),
  longitude: doublePrecision('longitude'),
  householdSize: integer('household_size').default(3).notNull(),
  commuteMode: text('commute_mode').default('mixed').notNull(),
  homeHeating: text('home_heating').default('gas').notNull(),
  sensitivities: text('sensitivities').default('children').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const routinePlans = pgTable('routine_plans', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  locationName: text('location_name').notNull(),
  category: text('category').notNull(), // 'routine' | 'indoor_hack' | 'alternative'
  title: text('title').notNull(),
  description: text('description').notNull(),
  directImpact: text('direct_impact').notNull(),
  pm25SavedUg: doublePrecision('pm25_saved_ug').default(0).notNull(),
  co2SavedKg: doublePrecision('co2_saved_kg').default(0).notNull(),
  timeWindow: text('time_window').default('Anytime').notNull(),
  completed: boolean('completed').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const impactLogs = pgTable('impact_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  actionTitle: text('action_title').notNull(),
  replacedHabit: text('replaced_habit').notNull(),
  category: text('category').notNull(),
  pm25AvoidedUg: doublePrecision('pm25_avoided_ug').default(0).notNull(),
  co2AvoidedKg: doublePrecision('co2_avoided_kg').default(0).notNull(),
  impactExplanation: text('impact_explanation').notNull(),
  loggedDate: text('logged_date').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const chatMessages = pgTable('chat_messages', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  role: text('role').notNull(), // 'user' | 'model'
  content: text('content').notNull(),
  groundingLinksJson: text('grounding_links_json'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  routinePlans: many(routinePlans),
  impactLogs: many(impactLogs),
  chatMessages: many(chatMessages),
}));

export const routinePlansRelations = relations(routinePlans, ({ one }) => ({
  user: one(users, {
    fields: [routinePlans.userId],
    references: [users.id],
  }),
}));

export const impactLogsRelations = relations(impactLogs, ({ one }) => ({
  user: one(users, {
    fields: [impactLogs.userId],
    references: [users.id],
  }),
}));

export const chatMessagesRelations = relations(chatMessages, ({ one }) => ({
  user: one(users, {
    fields: [chatMessages.userId],
    references: [users.id],
  }),
}));
