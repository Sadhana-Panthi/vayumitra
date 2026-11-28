import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, signInWithGoogle, signOutUser } from './firebase';
import { formatFirebaseAuthError } from './utils/authError';
import { INDIAN_CITY_PRESETS } from './utils/cities';
import { mergeCommunityPledges } from './utils/pledgeHelpers';
import {
  formatHashForPage,
  parsePageFromHash,
  type AppPage,
} from './utils/navigation';
import {
  adoptRoutineToFirestore,
  createCommunityPledge,
  DEFAULT_COMMUNITY_PLEDGES,
  DEFAULT_LOCAL_ROUTINES,
  deleteRoutineInFirestore,
  getTodayIsoDate,
  loadUserProfile,
  saveUserProfile,
  subscribeCommunityPledges,
  subscribeFamilyRoutines,
  toggleJoinCommunityPledge,
  toggleRoutineInFirestore,
} from './utils/firestoreService';
import type {
  AirQualityPayload,
  CityPreset,
  CleanAirRecommendation,
  CommunityPledgeItem,
  FamilyRoutineItem,
  HouseholdProfile,
  PledgeCategory,
} from './types';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { AirQualityMonitor } from './components/AirQualityMonitor';
import { CleanAirPlanSection } from './components/CleanAirPlanSection';
import { AwarenessQuote } from './components/AwarenessQuote';
import { CollectiveSection } from './components/CollectiveSection';
import { AdvisorWidget } from './components/AdvisorWidget';

export default function App() {
  const [activePage, setActivePage] = useState<AppPage>(() =>
    typeof window !== 'undefined' ? parsePageFromHash(window.location.hash) : 'overview'
  );
  const [selectedCity, setSelectedCity] = useState<CityPreset>(INDIAN_CITY_PRESETS[0]);
  const [airQuality, setAirQuality] = useState<AirQualityPayload | null>(null);
  const [airLoading, setAirLoading] = useState(true);
  const [airError, setAirError] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [profile, setProfile] = useState<HouseholdProfile>({
    city: 'Delhi',
    householdSize: 4,
    sensitiveMembers: ['Elderly (60+)'],
    commuteMode: 'Metro / Public Transit',
    homeAirSetup: 'HEPA Air Purifier',
    cookingFuel: 'PNG Piped Gas',
  });

  const [routines, setRoutines] = useState<FamilyRoutineItem[]>(DEFAULT_LOCAL_ROUTINES);
  const [pledges, setPledges] = useState<CommunityPledgeItem[]>(DEFAULT_COMMUNITY_PLEDGES);

  const fetchAirQuality = useCallback(async (city: CityPreset) => {
    setAirLoading(true);
    setAirError(null);
    try {
      const params = new URLSearchParams({
        lat: String(city.lat),
        lon: String(city.lon),
        name: city.name,
        state: city.state,
        id: city.id,
        regionTag: city.regionTag,
      });
      const res = await fetch(`/api/air-quality?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not load air quality data.');
      }
      setAirQuality(data as AirQualityPayload);
    } catch (err) {
      setAirError(err instanceof Error ? err.message : 'Air quality unavailable.');
    } finally {
      setAirLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAirQuality(selectedCity);
  }, [selectedCity, fetchAirQuality]);

  useEffect(() => {
    function handleHashChange() {
      setActivePage(parsePageFromHash(window.location.hash));
    }
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
      if (currentUser) {
        try {
          const saved = await loadUserProfile(currentUser.uid);
          if (saved) {
            setProfile(saved);
          }
        } catch {
          // Handled via ErrorBoundary or inline fallback
        }
      } else {
        setRoutines(DEFAULT_LOCAL_ROUTINES);
        setPledges(DEFAULT_COMMUNITY_PLEDGES);
      }
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsubRoutines = subscribeFamilyRoutines(user.uid, (items) => {
      setRoutines(items);
    });
    const unsubPledges = subscribeCommunityPledges(user.uid, (livePledges) => {
      setPledges(mergeCommunityPledges(livePledges, DEFAULT_COMMUNITY_PLEDGES));
    });
    return () => {
      unsubRoutines();
      unsubPledges();
    };
  }, [user]);

  function handleNavigate(page: AppPage) {
    setActivePage(page);
    if (typeof window !== 'undefined') {
      const targetHash = formatHashForPage(page);
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, '', targetHash);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleSelectCity(city: CityPreset) {
    setSelectedCity(city);
    const updatedProfile = { ...profile, city: city.name };
    setProfile(updatedProfile);
    if (user) {
      saveUserProfile(updatedProfile).catch(() => {});
    }
  }

  function handleUpdateProfile(updated: HouseholdProfile) {
    setProfile(updated);
    if (user) {
      saveUserProfile(updated).catch(() => {});
    }
  }

  async function handleSignIn() {
    if (signingIn) return;
    setAuthNotice(null);
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthNotice(formatFirebaseAuthError(err));
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    setAuthNotice(null);
    await signOutUser();
  }

  async function handleAdoptRecommendation(rec: CleanAirRecommendation) {
    if (user) {
      await adoptRoutineToFirestore(rec);
    } else {
      const localItem: FamilyRoutineItem = {
        id: `local_${Date.now()}`,
        ownerId: 'local_preview',
        title: rec.title,
        category: rec.category,
        pm25ReductionPercent: rec.pm25ReductionPercent,
        weeklyCo2eAvoidedKg: rec.weeklyCo2eAvoidedKg,
        rationale: rec.rationale,
        completedToday: false,
        lastCompletedDate: '',
        streak: 0,
      };
      setRoutines((prev) => [localItem, ...prev]);
    }
  }

  async function handleToggleRoutine(routine: FamilyRoutineItem) {
    if (user && routine.ownerId === user.uid) {
      await toggleRoutineInFirestore(routine);
    } else {
      const today = getTodayIsoDate();
      setRoutines((prev) =>
        prev.map((item) => {
          if (item.id !== routine.id) return item;
          const nextDone = !item.completedToday;
          return {
            ...item,
            completedToday: nextDone,
            lastCompletedDate: nextDone ? today : '',
            streak: nextDone ? item.streak + 1 : Math.max(0, item.streak - 1),
          };
        })
      );
    }
  }

  async function handleDeleteRoutine(id: string) {
    if (user) {
      await deleteRoutineInFirestore(id);
    } else {
      setRoutines((prev) => prev.filter((r) => r.id !== id));
    }
  }

  async function handleCreatePledge(input: {
    city: string;
    neighborhood: string;
    category: PledgeCategory;
    title: string;
    description: string;
  }) {
    await createCommunityPledge(input);
  }

  async function handleToggleJoinPledge(pledge: CommunityPledgeItem) {
    await toggleJoinCommunityPledge(pledge);
  }

  const adoptedTitles = useMemo(
    () => new Set(routines.map((r) => r.title)),
    [routines]
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        activePage={activePage}
        onNavigate={handleNavigate}
        user={user}
        authLoading={authLoading}
        signingIn={signingIn}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {authNotice && (
          <div
            role="status"
            className="bg-amber-50 border border-amber-200 text-amber-900 text-xs px-4 py-2.5 rounded-lg flex items-center justify-between"
          >
            <span>{authNotice}</span>
            <button
              type="button"
              onClick={() => setAuthNotice(null)}
              className="font-medium underline ml-4 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {activePage === 'overview' && (
          <div className="space-y-6">
            <HeroSection
              airQuality={airQuality}
              selectedCity={selectedCity}
              onNavigate={handleNavigate}
            />
            <AwarenessQuote />
          </div>
        )}

        {activePage === 'monitor' && (
          <AirQualityMonitor
            airQuality={airQuality}
            selectedCity={selectedCity}
            loading={airLoading}
            error={airError}
            onSelectCity={handleSelectCity}
            onRetry={() => fetchAirQuality(selectedCity)}
          />
        )}

        {activePage === 'plan' && (
          <CleanAirPlanSection
            airQuality={airQuality}
            profile={profile}
            onUpdateProfile={handleUpdateProfile}
            adoptedTitles={adoptedTitles}
            onAdoptRecommendation={handleAdoptRecommendation}
            onOpenCollective={() => handleNavigate('collective')}
          />
        )}

        {activePage === 'collective' && (
          <CollectiveSection
            user={user}
            signingIn={signingIn}
            currentCityName={selectedCity.name}
            routines={routines}
            pledges={pledges}
            onSignIn={handleSignIn}
            onToggleRoutine={handleToggleRoutine}
            onDeleteRoutine={handleDeleteRoutine}
            onCreatePledge={handleCreatePledge}
            onToggleJoinPledge={handleToggleJoinPledge}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>VayuMitra · Indian Clean-Air Companion</span>
          <span>CPCB NAQI &amp; Open-Meteo</span>
        </div>
      </footer>

      <AdvisorWidget airQuality={airQuality} profile={profile} />
    </div>
  );
}
