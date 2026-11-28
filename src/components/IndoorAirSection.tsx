import React, { useState } from 'react';
import { CheckCircle2, Circle, Home, RefreshCw } from 'lucide-react';
import type { RoutineItem, UserProfile } from '../types';

interface IndoorAirSectionProps {
  profile: UserProfile;
  routines: RoutineItem[];
  generatingPlan: boolean;
  onGeneratePlan: () => Promise<void>;
  onToggleRoutine: (id: number, completed: boolean) => Promise<void>;
}

const FOUNDATIONAL_HACKS = [
  {
    id: -101,
    title: 'Build or position a MERV-13 / HEPA clean-air zone in sleeping quarters',
    timeWindow: 'Overnight (21:00–07:00)',
    description:
      'Keep bedroom doors closed at night with either a true HEPA purifier or a DIY box-fan MERV-13 filter cube (Corsi-Rosenthal box) running on medium speed.',
    directImpact:
      'Lowers indoor PM2.5 by 50–70% during the 8 hours your lungs recover overnight, cutting morning wheezing and particulate load.',
    pm25SavedUg: 32,
  },
  {
    id: -102,
    title: 'Ventilate only during the afternoon thermal mixing window',
    timeWindow: '13:30–15:30',
    description:
      'Keep windows latched during 06:00–10:00 and 18:00–23:00 inversion peaks. Open opposite windows for 10–15 minutes mid-afternoon to flush CO₂ without trapping smog.',
    directImpact:
      'Prevents outdoor PM2.5 infiltration surges while keeping indoor CO₂ below 1,000 ppm for sharper focus.',
    pm25SavedUg: 24,
  },
  {
    id: -103,
    title: 'Run range hood exhaust or cook with lids on electric/induction settings',
    timeWindow: 'Meal Prep',
    description:
      'Always switch on an outdoor-vented kitchen hood 5 minutes before cooking, use back burners, and favor electric kettles/pressure cookers over open gas flames.',
    directImpact:
      'Reduces indoor NO₂ and ultrafine cooking aerosols by up to 65%, protecting children and asthma-sensitive family members.',
    pm25SavedUg: 28,
  },
  {
    id: -104,
    title: 'Damp-mop entryways and eliminate indoor combustion sources',
    timeWindow: 'Daily Evening',
    description:
      'Leave outdoor shoes at the door, wipe hard floors with a damp microfiber cloth instead of dry sweeping, and avoid burning candles, incense, or wood.',
    directImpact:
      'Stops settled toxic soot and heavy metals from resuspending into toddler and pet breathing zones.',
    pm25SavedUg: 18,
  },
];

export function IndoorAirSection({
  profile,
  routines,
  generatingPlan,
  onGeneratePlan,
  onToggleRoutine,
}: IndoorAirSectionProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const hasLocation = Boolean(profile.locationName && profile.locationName.trim().length > 0);
  const tailoredHacks = routines.filter((r) => r.category === 'indoor_hack');

  return (
    <div className="space-y-10">
      {/* Editorial Header Banner */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-8">
          <div className="space-y-3">
            <p className="text-xs font-medium text-slate-500">
              Indoor Air Quality Shield · {profile.homeHeating.replace('_', ' ')} home ·{' '}
              {profile.sensitivities.replace('_', ' ')} focus
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl [text-wrap:balance]">
              Keep indoor PM2.5 clean even when winter smog peaks outside.
            </h1>
            <p className="text-sm leading-relaxed text-slate-600">
              During severe urban smog episodes, indoor air can still absorb 40–70% of outdoor fine
              particulates through window gaps, doors, and cooking emissions. These targeted indoor
              hacks turn your home into a low-particulate refuge without expensive renovations.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-4 pt-6 border-t border-slate-100">
            <button
              type="button"
              onClick={onGeneratePlan}
              disabled={!hasLocation || generatingPlan}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${generatingPlan ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {tailoredHacks.length > 0
                ? 'Refresh Home Air Hacks'
                : 'Tailor Hacks to My Home'}
            </button>
            <span className="text-xs text-slate-500">
              {tailoredHacks.length > 0
                ? `Showing ${tailoredHacks.length} location-tailored protocols for ${profile.locationName}`
                : 'Showing foundational winter smog protocols below'}
            </span>
          </div>
        </div>

        <div className="lg:col-span-5 relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 min-h-[240px]">
          {!imgFailed ? (
            <img
              src="/src/assets/images/indoor_air_plants_filter_1795895034077.jpg"
              alt="Sunlit apartment corner with air-purifying plants and a matte-white HEPA air purifier"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover lg:h-full"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-500">
              <Home className="h-8 w-8" aria-hidden="true" />
            </div>
          )}
        </div>
      </section>

      {/* Indoor Air Hacks Checklist */}
      <section className="rounded-xl border border-slate-200 bg-white p-8">
        <h2 className="text-lg font-semibold text-slate-900">
          {tailoredHacks.length > 0
            ? `Tailored Indoor Hacks for ${profile.locationName}`
            : 'Foundational Winter Indoor Air Protocols'}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Practical room-by-room interventions explaining why each action cuts particulate exposure.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {(tailoredHacks.length > 0 ? tailoredHacks : FOUNDATIONAL_HACKS).map((hack) => {
            const isPersisted = hack.id > 0;
            const completed = 'completed' in hack ? hack.completed : false;

            return (
              <article
                key={hack.id}
                className={`flex flex-col justify-between rounded-lg border p-6 transition-colors ${
                  completed ? 'border-teal-200 bg-slate-50' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>{hack.timeWindow}</span>
                    <span className="font-mono tabular-nums text-slate-700">
                      -{hack.pm25SavedUg.toFixed(0)} µg/m³·h
                    </span>
                  </div>

                  <h3 className="text-base font-semibold text-slate-900">{hack.title}</h3>
                  <p className="text-sm leading-relaxed text-slate-600">{hack.description}</p>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                    <p className="text-xs font-semibold text-slate-700">Direct Health Effect</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {hack.directImpact}
                    </p>
                  </div>
                </div>

                {isPersisted && (
                  <div className="mt-4 pt-4 border-t border-slate-100 flex justify-end">
                    <button
                      type="button"
                      onClick={() => onToggleRoutine(hack.id, !completed)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        completed
                          ? 'border-teal-700 bg-teal-700 text-white hover:bg-teal-800'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {completed ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Active Today
                        </>
                      ) : (
                        <>
                          <Circle className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          Apply Today
                        </>
                      )}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
