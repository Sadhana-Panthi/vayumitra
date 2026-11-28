import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import { DEFAULT_HOUSEHOLD_PROFILE } from './constants';
import { useAirQuality } from './hooks/useAirQuality';
import { useAuthSession } from './hooks/useAuthSession';
import { useDebouncedCallback } from './hooks/useDebouncedCallback';
import { useHashNavigation } from './hooks/useHashNavigation';
import { INDIAN_CITY_PRESETS } from './utils/cities';
import {
  adoptRoutineToFirestore,
  createCommunityPledge,
  deleteRoutineInFirestore,
  loadUserProfile,
  saveUserProfile,
  subscribeCommunityPledges,
  subscribeFamilyRoutines,
  toggleJoinCommunityPledge,
  toggleRoutineInFirestore,
} from './utils/firestoreService';
import { getTodayIsoDate } from './utils/dates';
import { mergeCommunityPledges } from './utils/pledgeHelpers';
import { DEFAULT_COMMUNITY_PLEDGES, DEFAULT_LOCAL_ROUTINES } from './utils/seedData';
import {
  LOCAL_OWNER_ID,
  routineFromRecommendation,
  toggleRoutineCompletion,
} from './utils/routines';
import type {
  CityPreset,
  CleanAirRecommendation,
  CommunityPledgeItem,
  FamilyRoutineItem,
  GeneratedPlan,
  HouseholdProfile,
} from './types';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { AwarenessQuote } from './components/AwarenessQuote';
import { AdvisorWidget } from './components/AdvisorWidget';

// Route-level code splitting: the overview ships first, other pages load on demand.
const loadMonitor = () => import('./components/AirQualityMonitor');
const loadPlan = () => import('./components/CleanAirPlanSection');
const loadCollective = () => import('./components/CollectiveSection');
const AirQualityMonitor = lazy(() => loadMonitor().then((m) => ({ default: m.AirQualityMonitor })));
const CleanAirPlanSection = lazy(() =>
  loadPlan().then((m) => ({ default: m.CleanAirPlanSection }))
);
const CollectiveSection = lazy(() =>
  loadCollective().then((m) => ({ default: m.CollectiveSection }))
);

const PROFILE_SAVE_DEBOUNCE_MS = 800;
const PREFETCH_DELAY_MS = 1500;

function findPresetByName(name: string): CityPreset | undefined {
  return INDIAN_CITY_PRESETS.find((city) => city.name.toLowerCase() === name.toLowerCase());
}

function PageFallback() {
  return (
    <div role="status" className="bg-white border border-slate-200 rounded-xl h-64 animate-pulse">
      <span className="sr-only">Loading page…</span>
    </div>
  );
}

export default function App() {
  const [activePage, navigate] = useHashNavigation();
  const { user, authLoading, signingIn, authNotice, signIn, signOut, dismissNotice } =
    useAuthSession();
  const [selectedCity, setSelectedCity] = useState<CityPreset>(INDIAN_CITY_PRESETS[0]);
  const { airQuality, loading: airLoading, error: airError, refresh } = useAirQuality(selectedCity);
  const [profile, setProfile] = useState<HouseholdProfile>(() => ({
    ...DEFAULT_HOUSEHOLD_PROFILE,
    sensitiveMembers: [...DEFAULT_HOUSEHOLD_PROFILE.sensitiveMembers],
  }));
  // Kept here (not in the lazy page) so a generated plan survives navigation without a new AI call.
  const [plan, setPlan] = useState<GeneratedPlan | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [routines, setRoutines] = useState<FamilyRoutineItem[]>(DEFAULT_LOCAL_ROUTINES);
  const [pledges, setPledges] = useState<CommunityPledgeItem[]>(DEFAULT_COMMUNITY_PLEDGES);
  const mainRef = useRef<HTMLElement>(null);
  const isFirstRender = useRef(true);

  // Warm the lazy page chunks once the landing view is idle so navigation stays instant.
  useEffect(() => {
    const timer = setTimeout(() => {
      void loadMonitor();
      void loadPlan();
      void loadCollective();
    }, PREFETCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  // Move keyboard / screen-reader focus to the new page content after navigation.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    mainRef.current?.focus({ preventScroll: true });
  }, [activePage]);

  // Signed in: load the saved profile and live data. Signed out: reset to the local preview.
  useEffect(() => {
    if (!user) {
      setRoutines(DEFAULT_LOCAL_ROUTINES);
      setPledges(DEFAULT_COMMUNITY_PLEDGES);
      return;
    }
    loadUserProfile(user.uid)
      .then((saved) => {
        if (!saved) return;
        // The selected city is the single source of truth; align it with the saved profile.
        const savedPreset = findPresetByName(saved.city);
        if (savedPreset) {
          setSelectedCity(savedPreset);
          setProfile(saved);
        } else {
          // Unknown city name: keep the city on screen (profile.city mirrors it).
          setProfile((current) => ({ ...saved, city: current.city }));
        }
      })
      .catch(() => {
        // Keep the in-memory profile; the error is already logged by handleFirestoreError.
      });
    const unsubRoutines = subscribeFamilyRoutines(user.uid, setRoutines);
    const unsubPledges = subscribeCommunityPledges(user.uid, (livePledges) =>
      setPledges(mergeCommunityPledges(livePledges, DEFAULT_COMMUNITY_PLEDGES))
    );
    return () => {
      unsubRoutines();
      unsubPledges();
    };
  }, [user]);

  const persistProfile = useDebouncedCallback((next: HouseholdProfile) => {
    saveUserProfile(next).catch(() => {
      // Non-blocking: the UI keeps the local copy and the next edit retries the save.
    });
  }, PROFILE_SAVE_DEBOUNCE_MS);

  const handleUpdateProfile = useCallback(
    (updated: HouseholdProfile) => {
      setProfile(updated);
      if (user) persistProfile(updated);
    },
    [user, persistProfile]
  );

  function handleSelectCity(city: CityPreset) {
    setSelectedCity(city);
    handleUpdateProfile({ ...profile, city: city.name });
  }

  /** Runs a cloud write and turns any failure into a dismissible notice instead of a silent rejection. */
  async function runAction(action: () => Promise<unknown>) {
    setActionNotice(null);
    try {
      await action();
    } catch (err) {
      setActionNotice(
        err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      );
    }
  }

  function handleAdoptRecommendation(rec: CleanAirRecommendation) {
    if (user) {
      void runAction(() => adoptRoutineToFirestore(rec));
      return;
    }
    setRoutines((prev) => [
      routineFromRecommendation(rec, `local_${Date.now()}`, LOCAL_OWNER_ID),
      ...prev,
    ]);
  }

  function handleToggleRoutine(routine: FamilyRoutineItem) {
    if (user && routine.ownerId === user.uid) {
      void runAction(() => toggleRoutineInFirestore(routine));
      return;
    }
    const today = getTodayIsoDate();
    setRoutines((prev) =>
      prev.map((item) =>
        item.id === routine.id ? { ...item, ...toggleRoutineCompletion(item, today) } : item
      )
    );
  }

  function handleDeleteRoutine(id: string) {
    if (user) {
      void runAction(() => deleteRoutineInFirestore(id));
      return;
    }
    setRoutines((prev) => prev.filter((r) => r.id !== id));
  }

  function dismissNotices() {
    dismissNotice();
    setActionNotice(null);
  }

  const notice = authNotice ?? actionNotice;

  function handleSkipToContent(e: MouseEvent<HTMLAnchorElement>) {
    // Hash links drive page routing here, so move focus manually instead of changing the hash.
    e.preventDefault();
    mainRef.current?.focus();
  }

  const adoptedTitles = useMemo(() => new Set(routines.map((r) => r.title)), [routines]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        onClick={handleSkipToContent}
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-teal-900 focus:bg-white focus:border focus:border-teal-700 focus:rounded-lg focus:shadow-lg"
      >
        Skip to main content
      </a>

      <Header
        activePage={activePage}
        onNavigate={navigate}
        user={user}
        authLoading={authLoading}
        signingIn={signingIn}
        onSignIn={signIn}
        onSignOut={signOut}
      />

      <main
        id="main-content"
        ref={mainRef}
        tabIndex={-1}
        className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 focus:outline-none"
      >
        {notice && (
          <div
            role="status"
            className="bg-amber-50 border border-amber-200 text-amber-900 text-xs px-4 py-2.5 rounded-lg flex items-center justify-between"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={dismissNotices}
              className="font-medium underline ml-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded"
            >
              Dismiss
            </button>
          </div>
        )}

        <Suspense fallback={<PageFallback />}>
          {activePage === 'overview' && (
            <div className="space-y-6">
              <HeroSection
                airQuality={airQuality}
                selectedCity={selectedCity}
                onNavigate={navigate}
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
              onRetry={refresh}
            />
          )}

          {activePage === 'plan' && (
            <CleanAirPlanSection
              airQuality={airQuality}
              profile={profile}
              onUpdateProfile={handleUpdateProfile}
              plan={plan}
              onPlanGenerated={setPlan}
              adoptedTitles={adoptedTitles}
              onAdoptRecommendation={handleAdoptRecommendation}
              onOpenCollective={() => navigate('collective')}
            />
          )}

          {activePage === 'collective' && (
            <CollectiveSection
              user={user}
              signingIn={signingIn}
              currentCityName={selectedCity.name}
              routines={routines}
              pledges={pledges}
              onSignIn={signIn}
              onToggleRoutine={handleToggleRoutine}
              onDeleteRoutine={handleDeleteRoutine}
              onCreatePledge={createCommunityPledge}
              onToggleJoinPledge={toggleJoinCommunityPledge}
            />
          )}
        </Suspense>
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
