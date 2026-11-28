import React, { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { TopBar } from './components/TopBar';
import { LocationSetupBar } from './components/LocationSetupBar';
import { OverviewSection } from './components/OverviewSection';
import { RoutinesSection } from './components/RoutinesSection';
import { IndoorAirSection } from './components/IndoorAirSection';
import { AdvisorChat } from './components/AdvisorChat';
import type {
  ActiveTab,
  ChatMessage,
  ChoiceComparison,
  GroundingLink,
  ImpactLog,
  RoutineItem,
  UserProfile,
} from './types';

const DEFAULT_PROFILE: UserProfile = {
  locationName: '',
  latitude: null,
  longitude: null,
  householdSize: 3,
  commuteMode: 'mixed',
  homeHeating: 'gas',
  sensitivities: 'children',
};

function BreatheWiseWorkspace() {
  const { user, authReady, authError, getIdToken } = useAuth();
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');

  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [routines, setRoutines] = useState<RoutineItem[]>([]);
  const [impactLogs, setImpactLogs] = useState<ImpactLog[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  const [smogAdvisorySummary, setSmogAdvisorySummary] = useState<string | null>(null);
  const [inversionWindowNote, setInversionWindowNote] = useState<string | null>(null);

  const [localPlacesMarkdown, setLocalPlacesMarkdown] = useState<string | null>(null);
  const [localPlacesLinks, setLocalPlacesLinks] = useState<GroundingLink[]>([]);
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [placesError, setPlacesError] = useState<string | null>(null);

  const [loadingBootstrap, setLoadingBootstrap] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [sendingChat, setSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [appBannerError, setAppBannerError] = useState<string | null>(null);

  const fetchAuthenticatedBootstrap = useCallback(async () => {
    const token = await getIdToken();
    if (!token) return;
    setLoadingBootstrap(true);
    setAppBannerError(null);
    try {
      const resp = await fetch('/api/bootstrap', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Unable to load saved household data.');
      }
      if (data.profile) {
        setProfile({
          ...DEFAULT_PROFILE,
          ...data.profile,
          locationName: data.profile.locationName || '',
        });
      }
      if (Array.isArray(data.routines)) setRoutines(data.routines);
      if (Array.isArray(data.impactLogs)) setImpactLogs(data.impactLogs);
      if (Array.isArray(data.chatMessages)) setChatMessages(data.chatMessages);
    } catch (err: any) {
      setAppBannerError(err?.message || 'Unable to sync account data.');
    } finally {
      setLoadingBootstrap(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    if (!authReady) return;
    if (user) {
      fetchAuthenticatedBootstrap();
    } else {
      setRoutines([]);
      setImpactLogs([]);
      setChatMessages([]);
    }
  }, [authReady, user, fetchAuthenticatedBootstrap]);

  const handleSaveProfile = async (next: UserProfile) => {
    setSavingProfile(true);
    setAppBannerError(null);
    try {
      if (user) {
        const token = await getIdToken();
        const resp = await fetch('/api/profile', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(next),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Failed to save location.');
        setProfile({
          ...DEFAULT_PROFILE,
          ...data.profile,
          locationName: data.profile.locationName || next.locationName,
        });
      } else {
        setProfile(next);
      }
    } catch (err: any) {
      setAppBannerError(err?.message || 'Unable to update location and lifestyle.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleFetchLocalPlaces = async (focusQuery?: string, overrideProfile?: UserProfile) => {
    const activeCtx = overrideProfile ?? profile;
    if (!activeCtx.locationName) return;
    setLoadingPlaces(true);
    setPlacesError(null);
    try {
      const resp = await fetch('/api/gemini/local-places', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...activeCtx,
          focusQuery,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to load local clean-air places.');
      setLocalPlacesMarkdown(data.markdown);
      setLocalPlacesLinks(Array.isArray(data.links) ? data.links : []);
    } catch (err: any) {
      setPlacesError(err?.message || 'Could not retrieve Maps-grounded places.');
    } finally {
      setLoadingPlaces(false);
    }
  };

  const handleGeneratePlan = async () => {
    if (!profile.locationName) return;
    setGeneratingPlan(true);
    setAppBannerError(null);
    try {
      if (user) {
        const token = await getIdToken();
        const resp = await fetch('/api/routines/generate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(profile),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Failed to generate plan.');
        setSmogAdvisorySummary(data.smogAdvisorySummary || null);
        setInversionWindowNote(data.inversionWindowNote || null);
        if (Array.isArray(data.routines)) setRoutines(data.routines);
      } else {
        const resp = await fetch('/api/gemini/preview-plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(profile),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Failed to generate preview plan.');
        setSmogAdvisorySummary(data.smogAdvisorySummary || null);
        setInversionWindowNote(data.inversionWindowNote || null);
        if (Array.isArray(data.routines)) setRoutines(data.routines);
      }
      if (!localPlacesMarkdown) {
        handleFetchLocalPlaces();
      }
    } catch (err: any) {
      setAppBannerError(err?.message || 'Unable to generate tailored smog plan.');
    } finally {
      setGeneratingPlan(false);
    }
  };

  const handleToggleRoutine = async (id: number, completed: boolean) => {
    setAppBannerError(null);
    if (user && id > 0) {
      try {
        const token = await getIdToken();
        const resp = await fetch(`/api/routines/${id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ completed }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Failed to update routine.');
        setRoutines((prev) => prev.map((r) => (r.id === id ? data.routine : r)));
        if (data.createdLog) {
          setImpactLogs((prev) => [data.createdLog, ...prev]);
        }
      } catch (err: any) {
        setAppBannerError(err?.message || 'Unable to update routine status.');
      }
    } else {
      const target = routines.find((r) => r.id === id);
      setRoutines((prev) => prev.map((r) => (r.id === id ? { ...r, completed } : r)));
      if (completed && target) {
        setImpactLogs((prev) => [
          {
            id: Date.now(),
            actionTitle: target.title,
            replacedHabit: `Baseline ${target.category.replace('_', ' ')}`,
            category: target.category,
            pm25AvoidedUg: target.pm25SavedUg,
            co2AvoidedKg: target.co2SavedKg,
            impactExplanation: target.directImpact,
            loggedDate: new Date().toISOString().slice(0, 10),
          },
          ...prev,
        ]);
      }
    }
  };

  const handleCompareChoice = async (habit: string): Promise<ChoiceComparison | null> => {
    const resp = await fetch('/api/gemini/compare-choice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...profile,
        habit,
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || 'Failed to calculate habit impact.');
    }
    return data.comparison;
  };

  const handleLogChoice = async (comparison: ChoiceComparison) => {
    setAppBannerError(null);
    if (user) {
      const token = await getIdToken();
      const resp = await fetch('/api/impact-logs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(comparison),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAppBannerError(data.error || 'Failed to record clean-air swap.');
        return;
      }
      setImpactLogs((prev) => [data.log, ...prev]);
    } else {
      setImpactLogs((prev) => [
        {
          id: Date.now(),
          actionTitle: comparison.actionTitle,
          replacedHabit: comparison.replacedHabit,
          category: comparison.category,
          pm25AvoidedUg: comparison.pm25AvoidedUg,
          co2AvoidedKg: comparison.co2AvoidedKg,
          impactExplanation: comparison.impactExplanation,
          loggedDate: new Date().toISOString().slice(0, 10),
        },
        ...prev,
      ]);
    }
  };

  const handleSendChatMessage = async (message: string) => {
    setSendingChat(true);
    setChatError(null);
    try {
      if (user) {
        const token = await getIdToken();
        const resp = await fetch('/api/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            message,
            ...profile,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Failed to get advisor response.');
        setChatMessages((prev) => [...prev, data.userMessage, data.assistantMessage]);
      } else {
        const optimisticUser: ChatMessage = {
          id: `u-${Date.now()}`,
          role: 'user',
          content: message,
        };
        const historyPayload = chatMessages.map((m) => ({
          role: m.role,
          content: m.content,
        }));
        setChatMessages((prev) => [...prev, optimisticUser]);

        const resp = await fetch('/api/gemini/guest-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message,
            history: historyPayload,
            ...profile,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Failed to get advisor response.');
        const assistantMsg: ChatMessage = {
          id: `m-${Date.now()}`,
          role: 'model',
          content: data.reply,
          groundingLinks: Array.isArray(data.groundingLinks) ? data.groundingLinks : [],
        };
        setChatMessages((prev) => [...prev, assistantMsg]);
      }
    } catch (err: any) {
      setChatError(err?.message || 'Unable to send message right now.');
    } finally {
      setSendingChat(false);
    }
  };

  const handleClearChat = async () => {
    setChatError(null);
    if (user) {
      const token = await getIdToken();
      await fetch('/api/chat', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
    }
    setChatMessages([]);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar activeTab={activeTab} onSelectTab={setActiveTab} />

      <LocationSetupBar
        profile={profile}
        savingProfile={savingProfile}
        onSaveProfile={handleSaveProfile}
      />

      {(authError || appBannerError) && (
        <div className="mx-auto w-full max-w-[1200px] px-6 pt-6">
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {authError || appBannerError}
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-6 py-8">
        {loadingBootstrap ? (
          <div className="space-y-6">
            <div className="h-64 rounded-xl border border-slate-200 bg-white p-8" />
            <div className="h-28 rounded-xl border border-slate-200 bg-white p-6" />
          </div>
        ) : (
          <>
            {activeTab === 'overview' && (
              <OverviewSection
                profile={profile}
                routines={routines}
                impactLogs={impactLogs}
                smogAdvisorySummary={smogAdvisorySummary}
                inversionWindowNote={inversionWindowNote}
                generatingPlan={generatingPlan}
                onGeneratePlan={handleGeneratePlan}
                localPlacesMarkdown={localPlacesMarkdown}
                localPlacesLinks={localPlacesLinks}
                loadingPlaces={loadingPlaces}
                placesError={placesError}
                onFetchLocalPlaces={(q) => handleFetchLocalPlaces(q)}
                onNavigateTab={setActiveTab}
              />
            )}

            {activeTab === 'routines' && (
              <RoutinesSection
                profile={profile}
                routines={routines}
                generatingPlan={generatingPlan}
                isAuthenticated={Boolean(user)}
                onGeneratePlan={handleGeneratePlan}
                onToggleRoutine={handleToggleRoutine}
                onCompareChoice={handleCompareChoice}
                onLogChoice={handleLogChoice}
              />
            )}

            {activeTab === 'indoor' && (
              <IndoorAirSection
                profile={profile}
                routines={routines}
                generatingPlan={generatingPlan}
                onGeneratePlan={handleGeneratePlan}
                onToggleRoutine={handleToggleRoutine}
              />
            )}

            {activeTab === 'advisor' && (
              <AdvisorChat
                profile={profile}
                messages={chatMessages}
                sending={sendingChat}
                chatError={chatError}
                isAuthenticated={Boolean(user)}
                onSendMessage={handleSendChatMessage}
                onClearHistory={handleClearChat}
              />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-5 text-xs text-slate-500">
          <span>BreatheWise · Family &amp; Community Winter Smog Assistant</span>
          <span>
            Guidance is informational and complements local public health advisories.
          </span>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BreatheWiseWorkspace />
    </AuthProvider>
  );
}
