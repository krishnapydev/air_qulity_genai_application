import React, { useState } from 'react';
import { ArrowUpRight, ExternalLink, MapPin, RefreshCw, ShieldCheck, Wind } from 'lucide-react';
import type { ActiveTab, GroundingLink, ImpactLog, RoutineItem, UserProfile } from '../types';
import { MarkdownBlock } from './MarkdownBlock';

interface OverviewSectionProps {
  profile: UserProfile;
  routines: RoutineItem[];
  impactLogs: ImpactLog[];
  smogAdvisorySummary: string | null;
  inversionWindowNote: string | null;
  generatingPlan: boolean;
  onGeneratePlan: () => Promise<void>;
  localPlacesMarkdown: string | null;
  localPlacesLinks: GroundingLink[];
  loadingPlaces: boolean;
  placesError: string | null;
  onFetchLocalPlaces: (focusQuery?: string) => Promise<void>;
  onNavigateTab: (tab: ActiveTab) => void;
}

const PLACE_FILTERS: Array<{ id: string; label: string; queryPrefix: string }> = [
  {
    id: 'all',
    label: 'All Clean-Air Spots',
    queryPrefix:
      'Recommend real local places that help families navigate severe winter smog: public transit hubs, indoor clean-air community spaces (libraries, museums), and lower-traffic green corridors',
  },
  {
    id: 'transit',
    label: 'Transit Hubs',
    queryPrefix:
      'List major public transit, metro, tram, or rail hubs that let families replace cold-start winter car trips',
  },
  {
    id: 'indoor',
    label: 'Indoor Refuges',
    queryPrefix:
      'List welcoming indoor public clean-air spaces for families (public libraries, civic community centers, indoor museums, botanical conservatories) during high-smog days',
  },
  {
    id: 'green',
    label: 'Green Corridors',
    queryPrefix:
      'List large urban parks, elevated viewpoints, or car-free greenways away from major arterial highways for mid-afternoon fresh-air walks when inversions lift',
  },
];

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function OverviewSection({
  profile,
  routines,
  impactLogs,
  smogAdvisorySummary,
  inversionWindowNote,
  generatingPlan,
  onGeneratePlan,
  localPlacesMarkdown,
  localPlacesLinks,
  loadingPlaces,
  placesError,
  onFetchLocalPlaces,
  onNavigateTab,
}: OverviewSectionProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [activePlaceFilter, setActivePlaceFilter] = useState('all');

  const hasLocation = Boolean(profile.locationName && profile.locationName.trim().length > 0);
  const completedCount = routines.filter((r) => r.completed).length;
  const totalPm25Avoided = impactLogs.reduce((acc, item) => acc + (item.pm25AvoidedUg || 0), 0);
  const totalCo2Avoided = impactLogs.reduce((acc, item) => acc + (item.co2AvoidedKg || 0), 0);

  const handlePlaceFilterClick = (filterId: string, queryPrefix: string) => {
    setActivePlaceFilter(filterId);
    if (hasLocation) {
      onFetchLocalPlaces(`${queryPrefix} in ${profile.locationName}.`);
    }
  };

  return (
    <div className="space-y-10">
      {/* Hero Split */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-8">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
              <span>Winter Smog Navigation</span>
              <span aria-hidden="true">·</span>
              <span>{hasLocation ? profile.locationName : 'Location pending'}</span>
              <span aria-hidden="true">·</span>
              <span>Family &amp; Community Plan</span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
              Protect indoor air and lower winter emissions, step by step.
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-slate-600">
              {smogAdvisorySummary
                ? smogAdvisorySummary
                : hasLocation
                  ? `Ready to build a daily winter smog plan for ${profile.locationName}, tailored to your ${profile.householdSize}-person household and ${profile.commuteMode.replace('_', ' ')} routine.`
                  : 'Set your city or neighborhood above to generate daily routines timed around winter temperature inversions, practical indoor air hacks, and local Maps-grounded clean-air places.'}
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4 pt-6 border-t border-slate-100">
            <button
              type="button"
              onClick={onGeneratePlan}
              disabled={!hasLocation || generatingPlan}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <RefreshCw
                className={`h-4 w-4 ${generatingPlan ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {generatingPlan
                ? 'Building Tailored Plan...'
                : routines.length > 0
                  ? 'Refresh Tailored Plan'
                  : 'Generate My Clean-Air Plan'}
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('advisor')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Ask Clean-Air Advisor
              <ArrowUpRight className="h-4 w-4 text-slate-500" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900 min-h-[280px]">
          {!heroImgFailed ? (
            <img
              src="/src/assets/images/hero_clean_home_winter_1795895032862.jpg"
              alt="Modern family living room with air purifier and indoor plants overlooking a misty winter city skyline"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="h-full w-full object-cover lg:h-full"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-teal-950 p-8 text-slate-200">
              <Wind className="h-10 w-10 text-teal-400 mb-3" aria-hidden="true" />
              <p className="text-sm font-medium">Winter Indoor Air Sanctuary</p>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 text-white">
            <p className="text-xs font-medium text-teal-200">
              Ventilation &amp; Inversion Timing
            </p>
            <p className="mt-1 text-sm leading-relaxed text-slate-100">
              {inversionWindowNote ||
                'Early mornings and evenings trap combustion soot near street level. Brief mid-afternoon cross-ventilation (13:00–15:30) usually offers cleaner mixing air.'}
            </p>
          </div>
        </div>
      </section>

      {/* Full-width 4-Column KPI Strip */}
      <section
        aria-label="Household clean-air impact summary"
        className="grid grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 rounded-xl border border-slate-200 bg-white lg:grid-cols-4"
      >
        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Tailored Routines Active</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {completedCount} / {routines.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Completed today</p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">PM2.5 Exposure Avoided</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {totalPm25Avoided.toFixed(1)} <span className="text-sm font-normal text-slate-500">µg/m³·h</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">Cumulative logged protection</p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Emissions Reduced</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {totalCo2Avoided.toFixed(1)} <span className="text-sm font-normal text-slate-500">kg CO₂e</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">Direct community footprint saved</p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Logged Clean Choices</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {impactLogs.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Verified household actions</p>
        </div>
      </section>

      {/* Google Maps Grounding Section */}
      <section className="rounded-xl border border-slate-200 bg-white p-8">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              Local Clean-Air Places &amp; Low-Emission Transit
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Grounded in live Google Maps data for{' '}
              <span className="font-medium text-slate-900">
                {hasLocation ? profile.locationName : 'your city'}
              </span>{' '}
              to help you locate indoor community refuges, transit hubs, and greener corridors.
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              handlePlaceFilterClick(
                activePlaceFilter,
                PLACE_FILTERS.find((f) => f.id === activePlaceFilter)?.queryPrefix ||
                  PLACE_FILTERS[0].queryPrefix
              )
            }
            disabled={!hasLocation || loadingPlaces}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <MapPin className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            {loadingPlaces ? 'Searching Maps...' : 'Find Local Clean-Air Spots'}
          </button>
        </div>

        {/* Interactive Filter Tabs */}
        <div className="mt-5 flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-100 p-1 w-fit">
          {PLACE_FILTERS.map((filter) => {
            const active = activePlaceFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                disabled={!hasLocation || loadingPlaces}
                onClick={() => handlePlaceFilterClick(filter.id, filter.queryPrefix)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 disabled:opacity-50'
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>

        <div className="mt-6">
          {placesError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              {placesError}
            </div>
          )}

          {loadingPlaces && (
            <div className="space-y-3 py-4">
              <div className="h-4 w-3/4 rounded bg-slate-100" />
              <div className="h-4 w-full rounded bg-slate-100" />
              <div className="h-4 w-5/6 rounded bg-slate-100" />
            </div>
          )}

          {!loadingPlaces && !placesError && localPlacesMarkdown && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <MarkdownBlock content={localPlacesMarkdown} />
              </div>

              <div className="lg:col-span-5 space-y-3">
                <h3 className="text-xs font-semibold text-slate-500">
                  Google Maps Grounded Locations
                </h3>
                {localPlacesLinks.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    Try selecting a specific filter tab above or refining your city name to view
                    direct map links.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {localPlacesLinks.map((link) =>
                      isSafeHttpUrl(link.uri) ? (
                        <li key={link.uri} className="p-3.5 hover:bg-slate-50 transition-colors">
                          <a
                            href={link.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-start justify-between gap-3 group"
                          >
                            <div className="space-y-1">
                              <span className="text-sm font-medium text-slate-900 group-hover:text-teal-700">
                                {link.title}
                              </span>
                              {link.snippet && (
                                <p className="text-xs text-slate-600 line-clamp-2">
                                  {link.snippet}
                                </p>
                              )}
                            </div>
                            <ExternalLink
                              className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-teal-700 mt-0.5"
                              aria-hidden="true"
                            />
                          </a>
                        </li>
                      ) : null
                    )}
                  </ul>
                )}
              </div>
            </div>
          )}

          {!loadingPlaces && !placesError && !localPlacesMarkdown && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">
              {hasLocation ? (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <span>
                    Click &ldquo;Find Local Clean-Air Spots&rdquo; to load Google Maps-grounded
                    clean-air venues, rail/bus hubs, and greenways near {profile.locationName}.
                  </span>
                  <button
                    type="button"
                    onClick={() => onFetchLocalPlaces(PLACE_FILTERS[0].queryPrefix + ` in ${profile.locationName}.`)}
                    className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap"
                  >
                    Load Local Map Spots
                  </button>
                </div>
              ) : (
                <span>
                  Set your city or coordinates in the bar above to unlock Google Maps-grounded
                  clean-air recommendations for your neighborhood.
                </span>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Quick Impact Log Feed */}
      {impactLogs.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-8">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Recent Clean-Air Impact Log</h2>
              <p className="text-xs text-slate-500">
                Every completed routine or sustainable swap records its direct health and emissions effect.
              </p>
            </div>
            <ShieldCheck className="h-5 w-5 text-teal-700 shrink-0" aria-hidden="true" />
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-4">Action Taken</th>
                  <th className="py-2.5 pr-4">Category</th>
                  <th className="py-2.5 pr-4 text-right">PM2.5 Avoided</th>
                  <th className="py-2.5 pr-4 text-right">CO₂e Saved</th>
                  <th className="py-2.5 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {impactLogs.slice(0, 6).map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-4">
                      <p className="font-medium text-slate-900">{log.actionTitle}</p>
                      <p className="text-xs text-slate-500 line-clamp-1">{log.impactExplanation}</p>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600 capitalize">
                      {log.category.replace('_', ' ')}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs text-slate-900 tabular-nums">
                      {log.pm25AvoidedUg.toFixed(1)} µg/m³·h
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs text-slate-900 tabular-nums">
                      {log.co2AvoidedKg.toFixed(2)} kg
                    </td>
                    <td className="py-3 text-right font-mono text-xs text-slate-500 tabular-nums">
                      {log.loggedDate}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
