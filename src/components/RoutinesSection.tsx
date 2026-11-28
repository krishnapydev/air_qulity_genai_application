import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Circle, RefreshCw, Users } from 'lucide-react';
import type { ChoiceComparison, RoutineItem, UserProfile } from '../types';

interface RoutinesSectionProps {
  profile: UserProfile;
  routines: RoutineItem[];
  generatingPlan: boolean;
  isAuthenticated: boolean;
  onGeneratePlan: () => Promise<void>;
  onToggleRoutine: (id: number, completed: boolean) => Promise<void>;
  onCompareChoice: (habit: string) => Promise<ChoiceComparison | null>;
  onLogChoice: (comparison: ChoiceComparison) => Promise<void>;
}

const SAMPLE_HABITS = [
  'Driving 6 km solo for morning school drop-off',
  'Running an unvented gas stove for 45 minutes without exhaust',
  'Outdoor morning jog at 7:00 AM near arterial road',
  'Using a wood-burning fireplace for evening warmth',
];

export function RoutinesSection({
  profile,
  routines,
  generatingPlan,
  isAuthenticated,
  onGeneratePlan,
  onToggleRoutine,
  onCompareChoice,
  onLogChoice,
}: RoutinesSectionProps) {
  const [filter, setFilter] = useState<'all' | 'routine' | 'alternative'>('all');
  const [habitInput, setHabitInput] = useState('');
  const [comparing, setComparing] = useState(false);
  const [comparison, setComparison] = useState<ChoiceComparison | null>(null);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [loggingSwap, setLoggingSwap] = useState(false);
  const [loggedSuccess, setLoggedSuccess] = useState(false);
  const [commuteImgFailed, setCommuteImgFailed] = useState(false);

  const hasLocation = Boolean(profile.locationName && profile.locationName.trim().length > 0);

  const visibleItems = routines.filter((item) => {
    if (item.category === 'indoor_hack') return false;
    if (filter === 'all') return true;
    return item.category === filter;
  });

  const handleAnalyzeHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = habitInput.trim();
    if (!trimmed) return;
    setComparing(true);
    setCompareError(null);
    setLoggedSuccess(false);
    try {
      const result = await onCompareChoice(trimmed);
      if (result) {
        setComparison(result);
      }
    } catch (err: any) {
      setCompareError(err?.message || 'Unable to analyze this habit right now.');
    } finally {
      setComparing(false);
    }
  };

  const handleSaveSwap = async () => {
    if (!comparison) return;
    setLoggingSwap(true);
    try {
      await onLogChoice(comparison);
      setLoggedSuccess(true);
    } finally {
      setLoggingSwap(false);
    }
  };

  return (
    <div className="space-y-10">
      {/* Header & Filter */}
      <section className="rounded-xl border border-slate-200 bg-white p-8">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Low-Emission Daily Routines &amp; Alternatives
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Actionable daily timing and cleaner swaps tailored to{' '}
              <span className="font-medium text-slate-900">
                {hasLocation ? profile.locationName : 'your household'}
              </span>{' '}
              with clear health and emission impact explanations.
            </p>
          </div>

          <button
            type="button"
            onClick={onGeneratePlan}
            disabled={!hasLocation || generatingPlan}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${generatingPlan ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {generatingPlan ? 'Generating...' : 'Generate Tailored Routines'}
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {[
              { id: 'all', label: 'All Actions' },
              { id: 'routine', label: 'Daily Routines' },
              { id: 'alternative', label: 'Sustainable Alternatives' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id as 'all' | 'routine' | 'alternative')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {!isAuthenticated && (
            <p className="text-xs text-slate-500">
              Sign in with Google to save completed routines across sessions.
            </p>
          )}
        </div>

        <div className="mt-6">
          {visibleItems.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-8 text-center">
              <p className="text-sm font-medium text-slate-900">
                No daily routines generated yet
              </p>
              <p className="mt-1 text-sm text-slate-600">
                {hasLocation
                  ? `Click "Generate Tailored Routines" above to build low-emission daily habits for ${profile.locationName}.`
                  : 'Set your location at the top of the page first, then generate your tailored winter smog routine.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
              {visibleItems.map((item) => (
                <div
                  key={item.id}
                  className={`p-6 transition-colors ${
                    item.completed ? 'bg-slate-50' : 'bg-white'
                  }`}
                >
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div className="space-y-2 max-w-3xl">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-medium text-teal-800">
                          {item.category === 'alternative'
                            ? 'Sustainable Alternative'
                            : 'Daily Routine'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.timeWindow}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-slate-700">
                          -{item.pm25SavedUg.toFixed(1)} µg/m³·h exposure
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-slate-700">
                          -{item.co2SavedKg.toFixed(1)} kg CO₂e
                        </span>
                      </div>

                      <h3 className="text-base font-semibold text-slate-900">
                        {item.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-slate-600">
                        {item.description}
                      </p>

                      <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                        <p className="text-xs font-semibold text-slate-700">
                          Direct Impact of This Choice
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {item.directImpact}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleRoutine(item.id, !item.completed)}
                      className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        item.completed
                          ? 'border-teal-700 bg-teal-700 text-white hover:bg-teal-800'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {item.completed ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          Logged Today
                        </>
                      ) : (
                        <>
                          <Circle className="h-4 w-4 text-slate-400" aria-hidden="true" />
                          Mark Complete
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Fast Choice Impact Calculator + Community Context */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-8">
          <h2 className="text-lg font-semibold text-slate-900">
            Choice Impact Calculator
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Describe a daily winter habit or errand to see a lower-emission alternative and its
            direct PM2.5 and carbon impact.
          </p>

          <form onSubmit={handleAnalyzeHabit} className="mt-5 space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={habitInput}
                onChange={(e) => setHabitInput(e.target.value)}
                placeholder="e.g. Idling car 10 minutes to warm up before school run"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
              />
              <button
                type="submit"
                disabled={comparing || !habitInput.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {comparing ? 'Calculating...' : 'Compare Impact'}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Examples:</span>
              {SAMPLE_HABITS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setHabitInput(sample)}
                  className="text-left text-slate-700 underline underline-offset-2 hover:text-teal-700"
                >
                  {sample}
                </button>
              ))}
            </div>
          </form>

          {compareError && (
            <p role="alert" className="mt-4 text-xs font-medium text-red-700">
              {compareError}
            </p>
          )}

          {comparison && (
            <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-teal-800 capitalize">
                    {comparison.category} Alternative
                  </p>
                  <h3 className="mt-1 text-base font-semibold text-slate-900">
                    {comparison.actionTitle}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Replaces: {comparison.replacedHabit}
                  </p>
                </div>

                <div className="flex items-center gap-4 text-right font-mono tabular-nums">
                  <div>
                    <p className="text-xs text-slate-500">Exposure Cut</p>
                    <p className="text-sm font-semibold text-slate-900">
                      -{comparison.pm25AvoidedUg.toFixed(1)} µg/m³·h
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">CO₂e Saved</p>
                    <p className="text-sm font-semibold text-slate-900">
                      -{comparison.co2AvoidedKg.toFixed(2)} kg
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-slate-700">
                {comparison.impactExplanation}
              </p>

              {comparison.practicalSteps.length > 0 && (
                <ul className="list-disc space-y-1 pl-5 text-xs text-slate-600">
                  {comparison.practicalSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ul>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                <span className="text-xs text-slate-500">
                  {loggedSuccess
                    ? 'Added to your household impact log.'
                    : 'Record this switch in your impact tracker'}
                </span>
                <button
                  type="button"
                  onClick={handleSaveSwap}
                  disabled={loggingSwap || loggedSuccess}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                >
                  {loggedSuccess ? 'Saved to Log' : loggingSwap ? 'Saving...' : 'Log This Swap'}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="relative h-56 w-full bg-slate-100">
            {!commuteImgFailed ? (
              <img
                src="/src/assets/images/community_clean_commute_1795895033828.jpg"
                alt="Families walking and cycling along a greenway beside an electric tram in winter mist"
                referrerPolicy="no-referrer"
                onError={() => setCommuteImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-500">
                <Users className="h-8 w-8" aria-hidden="true" />
              </div>
            )}
          </div>
          <div className="p-6 space-y-3">
            <h3 className="text-base font-semibold text-slate-900">
              Why Community Choices Multiply During Inversions
            </h3>
            <p className="text-sm leading-relaxed text-slate-600">
              During cold winter inversions, a cold-started combustion engine emits significantly
              higher fine particulates in its first 5 minutes because catalytic converters are cold.
              When neighborhood households bundle errands, share school-bus routes, or shift short
              trips to electric transit, street-canyon PM2.5 spikes drop noticeably for children
              walking nearby.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
