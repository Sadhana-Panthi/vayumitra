import {
  clampHouseholdSize,
  COMMUTE_MODE_OPTIONS,
  COOKING_FUEL_OPTIONS,
  HOME_AIR_SETUP_OPTIONS,
  HOUSEHOLD_SIZE,
  SENSITIVE_MEMBER_OPTIONS,
} from '../constants';
import { toggleSensitiveSelection } from '../utils/profile';
import type { HouseholdProfile } from '../types';

interface ProfileFieldProps {
  profile: HouseholdProfile;
  onUpdateProfile: (profile: HouseholdProfile) => void;
}

const LABEL_CLASS = 'block text-xs font-semibold text-slate-700';
const CONTROL_CLASS =
  'w-full h-10 px-3 text-sm text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700 focus:bg-white';

interface SelectFieldProps<T extends string> {
  id: string;
  label: string;
  value: T;
  options: readonly T[];
  onChange: (value: T) => void;
}

function SelectField<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
}: SelectFieldProps<T>) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className={LABEL_CLASS}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className={CONTROL_CLASS}
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Household size, commute, home air setup, and cooking fuel inputs. */
export function HouseholdBasicsFields({ profile, onUpdateProfile }: ProfileFieldProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="space-y-1.5">
        <label htmlFor="household-size" className={LABEL_CLASS}>
          People at Home
        </label>
        <input
          id="household-size"
          type="number"
          min={HOUSEHOLD_SIZE.min}
          max={HOUSEHOLD_SIZE.max}
          value={profile.householdSize}
          onChange={(e) =>
            onUpdateProfile({ ...profile, householdSize: clampHouseholdSize(e.target.value) })
          }
          className={`${CONTROL_CLASS} font-mono-tabular`}
        />
      </div>

      <SelectField
        id="commute-mode"
        label="Commute"
        value={profile.commuteMode}
        options={COMMUTE_MODE_OPTIONS}
        onChange={(commuteMode) => onUpdateProfile({ ...profile, commuteMode })}
      />
      <SelectField
        id="home-air-setup"
        label="Home Air Setup"
        value={profile.homeAirSetup}
        options={HOME_AIR_SETUP_OPTIONS}
        onChange={(homeAirSetup) => onUpdateProfile({ ...profile, homeAirSetup })}
      />
      <SelectField
        id="cooking-fuel"
        label="Cooking Fuel"
        value={profile.cookingFuel}
        options={COOKING_FUEL_OPTIONS}
        onChange={(cookingFuel) => onUpdateProfile({ ...profile, cookingFuel })}
      />
    </div>
  );
}

/** Toggle chips for sensitive household members ("None" is mutually exclusive). */
export function SensitiveMembersPicker({ profile, onUpdateProfile }: ProfileFieldProps) {
  return (
    <div role="group" aria-labelledby="sensitive-members-label" className="space-y-1.5">
      <span id="sensitive-members-label" className={LABEL_CLASS}>
        Sensitive Members
      </span>
      <div className="flex flex-wrap gap-2">
        {SENSITIVE_MEMBER_OPTIONS.map((member) => {
          const selected = profile.sensitiveMembers.includes(member);
          return (
            <button
              key={member}
              type="button"
              onClick={() =>
                onUpdateProfile({
                  ...profile,
                  sensitiveMembers: toggleSensitiveSelection(profile.sensitiveMembers, member),
                })
              }
              aria-pressed={selected}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                selected
                  ? 'bg-teal-50 text-teal-900 border-teal-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {member}
            </button>
          );
        })}
      </div>
    </div>
  );
}
