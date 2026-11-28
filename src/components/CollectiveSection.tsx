import type { User } from 'firebase/auth';
import type { CommunityPledgeItem, FamilyRoutineItem, PledgeCategory } from '../types';
import { FamilyRoutinesCard } from './FamilyRoutinesCard';
import { NeighborhoodPledgesCard } from './NeighborhoodPledgesCard';

interface CollectiveSectionProps {
  user: User | null;
  signingIn: boolean;
  currentCityName: string;
  routines: FamilyRoutineItem[];
  pledges: CommunityPledgeItem[];
  onSignIn: () => void;
  onToggleRoutine: (routine: FamilyRoutineItem) => void;
  onDeleteRoutine: (id: string) => void;
  onCreatePledge: (input: {
    city: string;
    neighborhood: string;
    category: PledgeCategory;
    title: string;
    description: string;
  }) => Promise<void>;
  onToggleJoinPledge: (pledge: CommunityPledgeItem) => Promise<void>;
}

export function CollectiveSection({
  user,
  signingIn,
  currentCityName,
  routines,
  pledges,
  onSignIn,
  onToggleRoutine,
  onDeleteRoutine,
  onCreatePledge,
  onToggleJoinPledge,
}: CollectiveSectionProps) {
  return (
    <section aria-labelledby="collective-page-heading" className="space-y-6">
      <div className="space-y-1">
        <h1
          id="collective-page-heading"
          className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900"
        >
          Collective
        </h1>
        <p className="text-sm text-slate-600">
          Daily family habits and local neighborhood clean-air pledges.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <FamilyRoutinesCard
          user={user}
          signingIn={signingIn}
          routines={routines}
          onSignIn={onSignIn}
          onToggleRoutine={onToggleRoutine}
          onDeleteRoutine={onDeleteRoutine}
        />

        <NeighborhoodPledgesCard
          user={user}
          currentCityName={currentCityName}
          pledges={pledges}
          onSignIn={onSignIn}
          onCreatePledge={onCreatePledge}
          onToggleJoinPledge={onToggleJoinPledge}
        />
      </div>
    </section>
  );
}
