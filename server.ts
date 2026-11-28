import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  appendChatMessages,
  clearUserChatMessages,
  createImpactLog,
  getOrCreateUser,
  getUserChatMessages,
  getUserImpactLogs,
  getUserRoutines,
  replaceUserRoutines,
  toggleRoutineCompletion,
  updateUserProfile,
} from './src/db/repository.ts';
import {
  compareChoiceImpact,
  findLocalCleanAirResources,
  generateTailoredSmogPlan,
  runSmogAdvisorChat,
  type LifestyleContext,
} from './src/lib/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

function sanitizeLocationContext(body: any): LifestyleContext {
  const locationName =
    typeof body?.locationName === 'string' ? body.locationName.trim().slice(0, 140) : '';
  const latNum = typeof body?.latitude === 'number' ? body.latitude : Number(body?.latitude);
  const lngNum = typeof body?.longitude === 'number' ? body.longitude : Number(body?.longitude);

  return {
    locationName: locationName || 'Your City',
    latitude: Number.isFinite(latNum) && latNum >= -90 && latNum <= 90 ? latNum : null,
    longitude: Number.isFinite(lngNum) && lngNum >= -180 && lngNum <= 180 ? lngNum : null,
    householdSize: Math.min(20, Math.max(1, Number(body?.householdSize) || 3)),
    commuteMode:
      typeof body?.commuteMode === 'string' ? body.commuteMode.trim().slice(0, 40) : 'mixed',
    homeHeating:
      typeof body?.homeHeating === 'string' ? body.homeHeating.trim().slice(0, 40) : 'gas',
    sensitivities:
      typeof body?.sensitivities === 'string' ? body.sensitivities.trim().slice(0, 60) : 'children',
  };
}

function handleGeminiError(res: express.Response, error: any, fallbackMessage: string) {
  console.error(fallbackMessage, error);
  const status = typeof error?.status === 'number' ? error.status : 500;
  const msg = String(error?.message || fallbackMessage);
  if (status === 403 || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return res.status(403).json({
      error: 'Gemini API key is missing or invalid. Please check Settings > Secrets.',
    });
  }
  if (status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
    return res.status(429).json({
      error: 'Gemini API rate limit reached. Please wait a moment and try again.',
    });
  }
  return res.status(500).json({ error: fallbackMessage });
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Authenticated bootstrap: sync user row and load persisted profile, routines, logs, and chat history
app.get('/api/bootstrap', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email || 'user@example.com';
    const displayName =
      typeof req.user!.name === 'string' ? req.user!.name : null;

    const profile = await getOrCreateUser(uid, email, displayName);
    const [routines, impactLogs, messages] = await Promise.all([
      getUserRoutines(profile.id),
      getUserImpactLogs(profile.id),
      getUserChatMessages(profile.id),
    ]);

    res.json({
      profile,
      routines,
      impactLogs,
      chatMessages: messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        groundingLinks: m.groundingLinksJson ? JSON.parse(m.groundingLinksJson) : [],
        createdAt: m.createdAt,
      })),
    });
  } catch (error: any) {
    console.error('Bootstrap error:', error);
    res.status(500).json({ error: error.message || 'Failed to load workspace data.' });
  }
});

// Update authenticated user location & lifestyle profile
app.put('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email || 'user@example.com';
    await getOrCreateUser(uid, email, typeof req.user!.name === 'string' ? req.user!.name : null);

    const ctx = sanitizeLocationContext(req.body);
    const updated = await updateUserProfile(uid, {
      locationName: ctx.locationName,
      latitude: ctx.latitude,
      longitude: ctx.longitude,
      householdSize: ctx.householdSize,
      commuteMode: ctx.commuteMode,
      homeHeating: ctx.homeHeating,
      sensitivities: ctx.sensitivities,
    });

    res.json({ profile: updated });
  } catch (error: any) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: error.message || 'Failed to update profile.' });
  }
});

// Generate and persist tailored daily routines + indoor hacks + alternatives
app.post('/api/routines/generate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email || 'user@example.com';
    const user = await getOrCreateUser(uid, email);

    const ctx = sanitizeLocationContext({
      locationName: req.body?.locationName ?? user.locationName,
      latitude: req.body?.latitude ?? user.latitude,
      longitude: req.body?.longitude ?? user.longitude,
      householdSize: req.body?.householdSize ?? user.householdSize,
      commuteMode: req.body?.commuteMode ?? user.commuteMode,
      homeHeating: req.body?.homeHeating ?? user.homeHeating,
      sensitivities: req.body?.sensitivities ?? user.sensitivities,
    });

    if (!ctx.locationName || ctx.locationName === 'Your City') {
      return res.status(400).json({ error: 'Please specify your city or neighborhood first.' });
    }

    const plan = await generateTailoredSmogPlan(ctx);
    const saved = await replaceUserRoutines(user.id, ctx.locationName, plan.items);

    res.json({
      smogAdvisorySummary: plan.smogAdvisorySummary,
      inversionWindowNote: plan.inversionWindowNote,
      routines: saved,
    });
  } catch (error: any) {
    handleGeminiError(res, error, 'Failed to generate tailored smog routines.');
  }
});

// Guest preview plan (does not persist to DB)
app.post('/api/gemini/preview-plan', async (req, res) => {
  try {
    const ctx = sanitizeLocationContext(req.body);
    if (!ctx.locationName || ctx.locationName === 'Your City') {
      return res.status(400).json({ error: 'Please provide a city or neighborhood.' });
    }
    const plan = await generateTailoredSmogPlan(ctx);
    res.json({
      smogAdvisorySummary: plan.smogAdvisorySummary,
      inversionWindowNote: plan.inversionWindowNote,
      routines: plan.items.map((item, idx) => ({
        id: -(idx + 1),
        ...item,
        locationName: ctx.locationName,
        completed: false,
      })),
    });
  } catch (error: any) {
    handleGeminiError(res, error, 'Failed to generate preview plan.');
  }
});

// Toggle routine completion & optionally log impact
app.patch('/api/routines/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const routineId = Number(req.params.id);
    if (!Number.isInteger(routineId) || routineId <= 0) {
      return res.status(400).json({ error: 'Invalid routine ID.' });
    }
    const completed = Boolean(req.body?.completed);
    const user = await getOrCreateUser(req.user!.uid, req.user!.email || 'user@example.com');
    const updated = await toggleRoutineCompletion(user.id, routineId, completed);
    if (!updated) {
      return res.status(404).json({ error: 'Routine not found.' });
    }

    let createdLog = null;
    if (completed) {
      const today = new Date().toISOString().slice(0, 10);
      createdLog = await createImpactLog(user.id, {
        actionTitle: updated.title,
        replacedHabit: `Baseline ${updated.category.replace('_', ' ')}`,
        category: updated.category,
        pm25AvoidedUg: updated.pm25SavedUg,
        co2AvoidedKg: updated.co2SavedKg,
        impactExplanation: updated.directImpact,
        loggedDate: today,
      });
    }

    res.json({ routine: updated, createdLog });
  } catch (error: any) {
    console.error('Toggle routine error:', error);
    res.status(500).json({ error: error.message || 'Failed to update routine.' });
  }
});

// Fast choice impact analyzer (gemini-3.1-flash-lite)
app.post('/api/gemini/compare-choice', async (req, res) => {
  try {
    const habit = typeof req.body?.habit === 'string' ? req.body.habit.trim() : '';
    if (!habit || habit.length > 300) {
      return res.status(400).json({ error: 'Please enter a habit description (up to 300 characters).' });
    }
    const ctx = sanitizeLocationContext(req.body);
    const comparison = await compareChoiceImpact(habit, ctx);
    res.json({ comparison });
  } catch (error: any) {
    handleGeminiError(res, error, 'Failed to calculate choice impact.');
  }
});

// Persist a custom impact log entry
app.post('/api/impact-logs', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email || 'user@example.com');
    const actionTitle = typeof req.body?.actionTitle === 'string' ? req.body.actionTitle.trim().slice(0, 140) : '';
    const replacedHabit = typeof req.body?.replacedHabit === 'string' ? req.body.replacedHabit.trim().slice(0, 180) : '';
    const category = typeof req.body?.category === 'string' ? req.body.category.trim().slice(0, 40) : 'routine';
    const impactExplanation =
      typeof req.body?.impactExplanation === 'string' ? req.body.impactExplanation.trim().slice(0, 500) : '';
    const pm25AvoidedUg = Math.max(0, Number(req.body?.pm25AvoidedUg) || 0);
    const co2AvoidedKg = Math.max(0, Number(req.body?.co2AvoidedKg) || 0);

    if (!actionTitle || !impactExplanation) {
      return res.status(400).json({ error: 'Action title and impact explanation are required.' });
    }

    const log = await createImpactLog(user.id, {
      actionTitle,
      replacedHabit: replacedHabit || 'Conventional baseline habit',
      category,
      pm25AvoidedUg,
      co2AvoidedKg,
      impactExplanation,
      loggedDate: new Date().toISOString().slice(0, 10),
    });

    res.status(201).json({ log });
  } catch (error: any) {
    console.error('Create impact log error:', error);
    res.status(500).json({ error: error.message || 'Failed to save impact log.' });
  }
});

// Google Maps grounded local clean-air places (gemini-4-hydrogen + googleMaps)
app.post('/api/gemini/local-places', async (req, res) => {
  try {
    const ctx = sanitizeLocationContext(req.body);
    if (!ctx.locationName || ctx.locationName === 'Your City') {
      return res.status(400).json({ error: 'Please provide a city or neighborhood first.' });
    }
    const focusQuery =
      typeof req.body?.focusQuery === 'string' ? req.body.focusQuery.trim().slice(0, 300) : undefined;
    const result = await findLocalCleanAirResources(ctx, focusQuery);
    res.json(result);
  } catch (error: any) {
    handleGeminiError(res, error, 'Failed to fetch local clean-air places.');
  }
});

// Authenticated multi-turn chat (persisted in PostgreSQL)
app.post('/api/chat', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email || 'user@example.com');
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message || message.length > 1500) {
      return res.status(400).json({ error: 'Message must be between 1 and 1500 characters.' });
    }

    const ctx = sanitizeLocationContext({
      locationName: req.body?.locationName ?? user.locationName,
      latitude: req.body?.latitude ?? user.latitude,
      longitude: req.body?.longitude ?? user.longitude,
      householdSize: req.body?.householdSize ?? user.householdSize,
      commuteMode: req.body?.commuteMode ?? user.commuteMode,
      homeHeating: req.body?.homeHeating ?? user.homeHeating,
      sensitivities: req.body?.sensitivities ?? user.sensitivities,
    });

    const existing = await getUserChatMessages(user.id);
    const history = existing.map((m) => ({
      role: (m.role === 'model' ? 'model' : 'user') as 'user' | 'model',
      content: m.content,
    }));

    const { reply, links } = await runSmogAdvisorChat(history, message, ctx);

    const saved = await appendChatMessages(user.id, [
      { role: 'user', content: message, groundingLinksJson: null },
      {
        role: 'model',
        content: reply,
        groundingLinksJson: links.length > 0 ? JSON.stringify(links) : null,
      },
    ]);

    res.json({
      userMessage: {
        id: saved[0].id,
        role: 'user',
        content: saved[0].content,
        groundingLinks: [],
        createdAt: saved[0].createdAt,
      },
      assistantMessage: {
        id: saved[1].id,
        role: 'model',
        content: saved[1].content,
        groundingLinks: links,
        createdAt: saved[1].createdAt,
      },
    });
  } catch (error: any) {
    handleGeminiError(res, error, 'Failed to process advisor chat message.');
  }
});

// Clear authenticated user's chat history
app.delete('/api/chat', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email || 'user@example.com');
    await clearUserChatMessages(user.id);
    res.json({ ok: true });
  } catch (error: any) {
    console.error('Clear chat error:', error);
    res.status(500).json({ error: error.message || 'Failed to clear chat history.' });
  }
});

// Guest multi-turn chat (stateless history passed by client, not persisted in DB)
app.post('/api/gemini/guest-chat', async (req, res) => {
  try {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message || message.length > 1500) {
      return res.status(400).json({ error: 'Message must be between 1 and 1500 characters.' });
    }
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
    const history = rawHistory
      .slice(-14)
      .filter((m: any) => m && (m.role === 'user' || m.role === 'model') && typeof m.content === 'string')
      .map((m: any) => ({ role: m.role as 'user' | 'model', content: m.content.slice(0, 2000) }));

    const ctx = sanitizeLocationContext(req.body);
    const { reply, links } = await runSmogAdvisorChat(history, message, ctx);
    res.json({ reply, groundingLinks: links });
  } catch (error: any) {
    handleGeminiError(res, error, 'Failed to process advisor chat message.');
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BreatheWise server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
