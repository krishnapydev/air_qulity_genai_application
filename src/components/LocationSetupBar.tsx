import React, { useState } from 'react';
import { Compass, MapPin, SlidersHorizontal } from 'lucide-react';
import type { UserProfile } from '../types';

interface LocationSetupBarProps {
  profile: UserProfile;
  savingProfile: boolean;
  onSaveProfile: (next: UserProfile) => Promise<void>;
}

const PRESET_CITIES: Array<{ name: string; lat: number; lng: number }> = [
  { name: 'New Delhi, IN', lat: 28.6139, lng: 77.209 },
  { name: 'Lahore, PK', lat: 31.5204, lng: 74.3587 },
  { name: 'Salt Lake City, US', lat: 40.7608, lng: -111.891 },
  { name: 'Milan, IT', lat: 45.4642, lng: 9.19 },
  { name: 'London, UK', lat: 51.5072, lng: -0.1276 },
];

export function LocationSetupBar({
  profile,
  savingProfile,
  onSaveProfile,
}: LocationSetupBarProps) {
  const hasLocation = Boolean(profile.locationName && profile.locationName.trim().length > 0);
  const [expanded, setExpanded] = useState(!hasLocation);
  const [locationInput, setLocationInput] = useState(profile.locationName || '');
  const [latitude, setLatitude] = useState<number | null>(profile.latitude);
  const [longitude, setLongitude] = useState<number | null>(profile.longitude);
  const [householdSize, setHouseholdSize] = useState(profile.householdSize || 3);
  const [commuteMode, setCommuteMode] = useState(profile.commuteMode || 'mixed');
  const [homeHeating, setHomeHeating] = useState(profile.homeHeating || 'gas');
  const [sensitivities, setSensitivities] = useState(profile.sensitivities || 'children');
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  React.useEffect(() => {
    setLocationInput(profile.locationName || '');
    setLatitude(profile.latitude);
    setLongitude(profile.longitude);
    setHouseholdSize(profile.householdSize || 3);
    setCommuteMode(profile.commuteMode || 'mixed');
    setHomeHeating(profile.homeHeating || 'gas');
    setSensitivities(profile.sensitivities || 'children');
    if (profile.locationName) {
      setExpanded(false);
    }
  }, [
    profile.locationName,
    profile.latitude,
    profile.longitude,
    profile.householdSize,
    profile.commuteMode,
    profile.homeHeating,
    profile.sensitivities,
  ]);

  const handleUseBrowserLocation = () => {
    if (!navigator.geolocation) {
      setGeoError('Browser geolocation is unavailable. Enter your city below.');
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setLatitude(lat);
        setLongitude(lng);

        let resolvedName = locationInput.trim();
        if (!resolvedName) {
          resolvedName = `Coordinates ${lat.toFixed(2)}, ${lng.toFixed(2)}`;
        }
        try {
          const resp = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`
          );
          if (resp.ok) {
            const data = await resp.json();
            const city =
              data?.address?.city ||
              data?.address?.town ||
              data?.address?.suburb ||
              data?.address?.county;
            const country = data?.address?.country_code?.toUpperCase();
            if (city) {
              resolvedName = country ? `${city}, ${country}` : city;
            }
          }
        } catch {
          // Reverse geocoding fallback keeps coordinates cleanly
        }
        setLocationInput(resolvedName);
        setLocating(false);
      },
      () => {
        setGeoError('Location access was declined. You can type your city or neighborhood below.');
        setLocating(false);
      },
      { timeout: 8000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = locationInput.trim();
    if (!cleaned) {
      setGeoError('Please enter your city or neighborhood.');
      return;
    }
    setGeoError(null);
    await onSaveProfile({
      ...profile,
      locationName: cleaned,
      latitude,
      longitude,
      householdSize,
      commuteMode,
      homeHeating,
      sensitivities,
    });
    setExpanded(false);
  };

  if (!expanded && hasLocation) {
    return (
      <section
        aria-label="Household location and profile summary"
        className="border-b border-slate-200 bg-white"
      >
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-3">
          <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
            <MapPin className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
            <span className="font-semibold text-slate-900">{profile.locationName}</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="tabular-nums">{profile.householdSize} in household</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="capitalize">{profile.commuteMode.replace('_', ' ')} commute</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="capitalize">{profile.homeHeating.replace('_', ' ')} heating</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="capitalize">Priority: {profile.sensitivities.replace('_', ' ')}</span>
          </div>
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Edit Location &amp; Lifestyle
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Set your location and household lifestyle"
      className="border-b border-slate-200 bg-white"
    >
      <div className="mx-auto max-w-[1200px] px-6 py-6">
        <div className="flex flex-col gap-1 pb-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">
            Where is your household located?
          </h2>
          <p className="text-sm text-slate-600">
            Tell us your city or detect your coordinates so BreatheWise can tailor winter smog
            routines, indoor air hacks, and nearby Maps-grounded clean-air places.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            <div className="md:col-span-6">
              <label
                htmlFor="location-input"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                City, District, or Neighborhood
              </label>
              <div className="flex gap-2">
                <input
                  id="location-input"
                  type="text"
                  value={locationInput}
                  onChange={(e) => {
                    setLocationInput(e.target.value);
                    setLatitude(null);
                    setLongitude(null);
                  }}
                  placeholder="e.g. Salt Lake City, UT or New Delhi, IN"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleUseBrowserLocation}
                  disabled={locating}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <Compass className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                  {locating ? 'Locating...' : 'Detect GPS'}
                </button>
              </div>
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="household-size"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Household Size
              </label>
              <select
                id="household-size"
                value={householdSize}
                onChange={(e) => setHouseholdSize(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none tabular-nums"
              >
                {[1, 2, 3, 4, 5, 6, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'person' : 'people'}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="commute-mode"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Primary Commute
              </label>
              <select
                id="commute-mode"
                value={commuteMode}
                onChange={(e) => setCommuteMode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              >
                <option value="car">Private Car</option>
                <option value="mixed">Car + Transit</option>
                <option value="public_transit">Public Transit</option>
                <option value="walk_bike">Walk / Bike</option>
                <option value="remote">Work / School Home</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="sensitivities"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Sensitivity Focus
              </label>
              <select
                id="sensitivities"
                value={sensitivities}
                onChange={(e) => setSensitivities(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              >
                <option value="children">Young Children</option>
                <option value="asthma">Asthma / Respiratory</option>
                <option value="elderly">Older Adults</option>
                <option value="outdoor_workers">Outdoor Commuters</option>
                <option value="general">General Family</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="home-heating" className="text-xs font-medium text-slate-600">
                Home Heating &amp; Cooking:
              </label>
              <select
                id="home-heating"
                value={homeHeating}
                onChange={(e) => setHomeHeating(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
              >
                <option value="gas">Natural Gas / LPG</option>
                <option value="electric">Electric / Heat Pump</option>
                <option value="wood_coal">Wood Stove / Solid Fuel</option>
                <option value="district">District / Central</option>
              </select>

              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                |
              </span>

              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>Quick cities:</span>
                {PRESET_CITIES.map((city) => (
                  <button
                    key={city.name}
                    type="button"
                    onClick={() => {
                      setLocationInput(city.name);
                      setLatitude(city.lat);
                      setLongitude(city.lng);
                      setGeoError(null);
                    }}
                    className="text-slate-700 underline underline-offset-2 hover:text-teal-700 whitespace-nowrap"
                  >
                    {city.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3">
              {hasLocation && (
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={savingProfile}
                className="rounded-lg bg-teal-700 px-5 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {savingProfile ? 'Saving...' : 'Save Location & Profile'}
              </button>
            </div>
          </div>

          {geoError && (
            <p role="alert" className="text-xs font-medium text-red-700">
              {geoError}
            </p>
          )}
        </form>
      </div>
    </section>
  );
}
