import { GoogleGenAI, Type } from '@google/genai';

let cachedAi: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment.');
  }
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAi;
}

export interface LifestyleContext {
  locationName: string;
  latitude?: number | null;
  longitude?: number | null;
  householdSize?: number;
  commuteMode?: string;
  homeHeating?: string;
  sensitivities?: string;
}

export interface GroundingLink {
  title: string;
  uri: string;
  snippet?: string;
}

export interface GeneratedRoutineItem {
  category: 'routine' | 'indoor_hack' | 'alternative';
  title: string;
  description: string;
  directImpact: string;
  pm25SavedUg: number;
  co2SavedKg: number;
  timeWindow: string;
}

export interface GeneratedPlanResult {
  smogAdvisorySummary: string;
  inversionWindowNote: string;
  items: GeneratedRoutineItem[];
}

export interface ChoiceComparisonResult {
  actionTitle: string;
  replacedHabit: string;
  category: 'commute' | 'heating' | 'indoor' | 'community';
  pm25AvoidedUg: number;
  co2AvoidedKg: number;
  impactExplanation: string;
  practicalSteps: string[];
}

function extractMapsLinks(response: any): GroundingLink[] {
  const chunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];

  const links: GroundingLink[] = [];
  const seen = new Set<string>();

  for (const chunk of chunks) {
    const mapsData = chunk?.maps;
    if (mapsData?.uri && typeof mapsData.uri === 'string') {
      const uri = mapsData.uri;
      if (!seen.has(uri)) {
        seen.add(uri);
        const snippets = mapsData?.placeAnswerSources?.reviewSnippets;
        const firstSnippet =
          Array.isArray(snippets) && snippets.length > 0 && typeof snippets[0]?.content === 'string'
            ? snippets[0].content
            : undefined;
        links.push({
          title: typeof mapsData.title === 'string' && mapsData.title.trim() ? mapsData.title : 'View on Google Maps',
          uri,
          snippet: firstSnippet,
        });
      }
    }
  }

  return links;
}

export async function generateTailoredSmogPlan(ctx: LifestyleContext): Promise<GeneratedPlanResult> {
  const ai = getAiClient();
  const prompt = `Create a practical winter smog & urban air pollution action plan tailored for this household:
- Location: ${ctx.locationName}
- Household size: ${ctx.householdSize ?? 3} people
- Primary commute: ${ctx.commuteMode ?? 'mixed'}
- Home heating/cooking: ${ctx.homeHeating ?? 'gas'}
- Health sensitivities: ${ctx.sensitivities ?? 'children'}

Generate 9 actionable items evenly split across:
1. "routine" (3 low-emission daily routines timed around winter thermal inversions)
2. "indoor_hack" (3 practical indoor air quality hacks — e.g. Corsi-Rosenthal filtration, timed cross-ventilation, cooking exhaust/wet dusting, draft sealing)
3. "alternative" (3 sustainable alternatives to high-emission winter habits)

For every item, clearly explain the direct measurable impact of the choice (PM2.5 exposure reduction in µg/m³·h or indoor % drop, and CO2e avoided in kg/day). Keep titles concise, realistic, and culturally/climatically grounded for ${ctx.locationName}.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are an environmental health & urban air quality specialist helping families navigate winter smog and temperature inversions with evidence-based, realistic routines.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          smogAdvisorySummary: {
            type: Type.STRING,
            description: 'Concise 2-sentence winter smog dynamics summary for this city and household.',
          },
          inversionWindowNote: {
            type: Type.STRING,
            description: 'Best daily window for brief ventilation or outdoor errands vs peak inversion hours.',
          },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                category: {
                  type: Type.STRING,
                  description: 'Must be one of: routine, indoor_hack, alternative',
                },
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                directImpact: {
                  type: Type.STRING,
                  description: 'Plain-language explanation of the direct health and emissions impact.',
                },
                pm25SavedUg: {
                  type: Type.NUMBER,
                  description: 'Estimated daily PM2.5 exposure avoided in µg/m³·h (positive number).',
                },
                co2SavedKg: {
                  type: Type.NUMBER,
                  description: 'Estimated daily CO2e avoided in kg (positive number).',
                },
                timeWindow: {
                  type: Type.STRING,
                  description: 'Recommended time window, e.g., 13:00-15:30 or Morning commute',
                },
              },
              required: [
                'category',
                'title',
                'description',
                'directImpact',
                'pm25SavedUg',
                'co2SavedKg',
                'timeWindow',
              ],
            },
          },
        },
        required: ['smogAdvisorySummary', 'inversionWindowNote', 'items'],
      },
    },
  });

  const rawText = (response.text ?? '{}').trim();
  const parsed = JSON.parse(rawText) as Partial<GeneratedPlanResult>;
  const validCategories = new Set(['routine', 'indoor_hack', 'alternative']);

  const normalizedItems: GeneratedRoutineItem[] = (parsed.items ?? []).slice(0, 12).map((item) => ({
    category: validCategories.has(item.category) ? item.category : 'routine',
    title: String(item.title ?? 'Clean-air routine').slice(0, 120),
    description: String(item.description ?? '').slice(0, 400),
    directImpact: String(item.directImpact ?? '').slice(0, 320),
    pm25SavedUg: Math.max(0, Number(item.pm25SavedUg) || 0),
    co2SavedKg: Math.max(0, Number(item.co2SavedKg) || 0),
    timeWindow: String(item.timeWindow ?? 'Anytime').slice(0, 60),
  }));

  return {
    smogAdvisorySummary:
      parsed.smogAdvisorySummary ??
      `Winter temperature inversions in ${ctx.locationName} trap fine particulates near ground level during early morning and late evening hours.`,
    inversionWindowNote:
      parsed.inversionWindowNote ??
      'Mid-afternoon (13:00–15:30) typically offers the highest mixing height for brief cross-ventilation.',
    items: normalizedItems,
  };
}

export async function compareChoiceImpact(
  habitInput: string,
  ctx: LifestyleContext
): Promise<ChoiceComparisonResult> {
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-3.1-flash-lite',
    contents: `Household location: ${ctx.locationName} (${ctx.householdSize ?? 3} people, sensitivities: ${ctx.sensitivities ?? 'children'}).
User current winter habit or question: "${habitInput}"

Provide a low-emission sustainable alternative and quantify its direct impact compared to the original habit.`,
    config: {
      systemInstruction:
        'You calculate realistic, science-grounded PM2.5 exposure and CO2e savings when families switch from high-emission winter habits to cleaner alternatives.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          actionTitle: { type: Type.STRING },
          replacedHabit: { type: Type.STRING },
          category: {
            type: Type.STRING,
            description: 'One of: commute, heating, indoor, community',
          },
          pm25AvoidedUg: { type: Type.NUMBER },
          co2AvoidedKg: { type: Type.NUMBER },
          impactExplanation: { type: Type.STRING },
          practicalSteps: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          'actionTitle',
          'replacedHabit',
          'category',
          'pm25AvoidedUg',
          'co2AvoidedKg',
          'impactExplanation',
          'practicalSteps',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<ChoiceComparisonResult>;
  const validCategories = new Set(['commute', 'heating', 'indoor', 'community']);
  return {
    actionTitle: String(parsed.actionTitle ?? 'Clean-Air Swap').slice(0, 120),
    replacedHabit: String(parsed.replacedHabit ?? habitInput).slice(0, 160),
    category: validCategories.has(String(parsed.category))
      ? (parsed.category as ChoiceComparisonResult['category'])
      : 'commute',
    pm25AvoidedUg: Math.max(0, Number(parsed.pm25AvoidedUg) || 12),
    co2AvoidedKg: Math.max(0, Number(parsed.co2AvoidedKg) || 1.5),
    impactExplanation: String(
      parsed.impactExplanation ??
        'Switching lowers both personal inhalation of fine particulates and local tailpipe or combustion emissions.'
    ),
    practicalSteps: Array.isArray(parsed.practicalSteps)
      ? parsed.practicalSteps.slice(0, 4).map((s) => String(s))
      : [],
  };
}

export async function findLocalCleanAirResources(
  ctx: LifestyleContext,
  focusQuery?: string
): Promise<{ markdown: string; links: GroundingLink[] }> {
  const ai = getAiClient();
  const hasCoords =
    typeof ctx.latitude === 'number' &&
    Number.isFinite(ctx.latitude) &&
    typeof ctx.longitude === 'number' &&
    Number.isFinite(ctx.longitude);

  const query =
    focusQuery?.trim() ||
    `Recommend real local places in ${ctx.locationName} that help families navigate severe winter smog: public transit hubs or rail stations for low-emission commuting, indoor community clean-air refuges (libraries, museums, indoor botanical spaces), and elevated or green park corridors away from heavy arterial traffic. Explain briefly why each place helps reduce smog exposure or emissions.`;

  const config: any = {
    systemInstruction:
      'You are a local urban clean-air guide. Ground your place recommendations in Google Maps results, prioritizing real public transit hubs, indoor clean-air community venues (public libraries, civic centers), and lower-traffic greenways. Always format clearly in Markdown.',
    tools: [{ googleMaps: {} }],
  };

  if (hasCoords) {
    config.toolConfig = {
      retrievalConfig: {
        latLng: {
          latitude: ctx.latitude,
          longitude: ctx.longitude,
        },
      },
    };
  }

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: query,
    config,
  });

  return {
    markdown: response.text ?? 'Unable to retrieve local place recommendations right now.',
    links: extractMapsLinks(response),
  };
}

export async function runSmogAdvisorChat(
  history: Array<{ role: 'user' | 'model'; content: string }>,
  userMessage: string,
  ctx: LifestyleContext
): Promise<{ reply: string; links: GroundingLink[] }> {
  const ai = getAiClient();
  const hasCoords =
    typeof ctx.latitude === 'number' &&
    Number.isFinite(ctx.latitude) &&
    typeof ctx.longitude === 'number' &&
    Number.isFinite(ctx.longitude);

  const systemInstruction = `You are BreatheWise Advisor, a calm, science-grounded family and community assistant for navigating severe winter smog and urban air pollution.

Current household context:
- Location: ${ctx.locationName || 'Not set yet (ask gently if location-specific details are needed)'}
- Household size: ${ctx.householdSize ?? 3}
- Commute style: ${ctx.commuteMode ?? 'mixed'}
- Home heating/cooking: ${ctx.homeHeating ?? 'gas'}
- Health sensitivities: ${ctx.sensitivities ?? 'children'}

Guidelines:
1. Tailor advice specifically to their location, winter inversion patterns, and household profile.
2. Always explain the direct cause-and-effect impact of recommended choices (e.g., why running a Corsi-Rosenthal box or MERV-13 filter cuts indoor PM2.5 by 50–70%, why shifting errands to mid-afternoon avoids morning inversion peaks, or how replacing a 5km cold-start winter drive cuts both NOx and cold-start particulates).
3. When the user asks about nearby clean-air places, indoor refuges, transit stations, bike shares, or green corridors, use Google Maps grounding to cite real places.
4. Keep responses practical, structured, and compassionate—no medical diagnosis, and remind families with severe asthma or cardiac conditions to follow their clinician's action plan.`;

  const formattedHistory = history.slice(-16).map((msg) => ({
    role: msg.role,
    parts: [{ text: msg.content }],
  }));

  const config: any = {
    systemInstruction,
    tools: [{ googleMaps: {} }],
  };

  if (hasCoords) {
    config.toolConfig = {
      retrievalConfig: {
        latLng: {
          latitude: ctx.latitude,
          longitude: ctx.longitude,
        },
      },
    };
  }

  const chat = ai.chats.create({
    model: 'gemini-4-hydrogen',
    history: formattedHistory,
    config,
  });

  const response = await chat.sendMessage({
    message: userMessage,
  });

  return {
    reply: response.text ?? 'I could not generate a response. Please try again.',
    links: extractMapsLinks(response),
  };
}
