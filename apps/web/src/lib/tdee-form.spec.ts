import type { TdeeProfile } from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import {
  emptyTdeeDraft,
  formatImperialHeight,
  formatWeeklyRate,
  imperialHeightFromCm,
  tdeeDraftFromProfile,
  tdeeDraftInUnitSystem,
  tdeeProfileFromDraft,
  wholePoundsFromKg,
  type TdeeDraft,
} from './tdee-form';

const IMPERIAL_PROFILE: TdeeProfile = {
  ageYears: 34,
  sex: 'male',
  weeklyRateLb: 0,
  heightCm: 177.8,
  weightKg: 77.1,
  activityLevel: 'active',
  unitSystem: 'imperial',
};

const METRIC_PROFILE: TdeeProfile = {
  ...IMPERIAL_PROFILE,
  heightCm: 165,
  weightKg: 63,
  activityLevel: 'low-active',
  unitSystem: 'metric',
};

describe('tdee form drafts', () => {
  it('reads a complete imperial draft as a metric profile', () => {
    const profile = tdeeProfileFromDraft({
      ...emptyTdeeDraft(),
      age: '34',
      sex: 'male',
      activityLevel: 'active',
      feet: '5',
      inches: '10',
      pounds: '170',
    });

    expect(profile).toEqual(IMPERIAL_PROFILE);
  });

  it('reads a complete metric draft', () => {
    const profile = tdeeProfileFromDraft(tdeeDraftFromProfile(METRIC_PROFILE));

    expect(profile).toEqual(METRIC_PROFILE);
  });

  it('round-trips a saved profile through its draft', () => {
    expect(
      tdeeProfileFromDraft(tdeeDraftFromProfile(IMPERIAL_PROFILE)),
    ).toEqual(IMPERIAL_PROFILE);
  });

  it('keeps values when switching unit systems', () => {
    const imperial = tdeeDraftFromProfile(IMPERIAL_PROFILE);
    const metric = tdeeDraftInUnitSystem(imperial, 'metric');

    expect(metric).toMatchObject({
      unitSystem: 'metric',
      centimetres: '177.8',
      kilograms: '77.1',
    });

    const restored = tdeeDraftInUnitSystem(metric, 'imperial');
    expect(tdeeProfileFromDraft(restored)).toEqual(IMPERIAL_PROFILE);
  });

  it('treats blank imperial inches as zero', () => {
    const draft: TdeeDraft = {
      ...emptyTdeeDraft(),
      age: '34',
      sex: 'male',
      activityLevel: 'active',
      feet: '5',
      inches: '',
      pounds: '170',
    };

    expect(tdeeProfileFromDraft(draft)).toEqual({
      ...IMPERIAL_PROFILE,
      heightCm: 152.4,
    });
  });

  it('waits for every field before producing a profile', () => {
    expect(
      tdeeProfileFromDraft({
        ...tdeeDraftFromProfile(IMPERIAL_PROFILE),
        activityLevel: '',
      }),
    ).toBeNull();
    expect(
      tdeeProfileFromDraft({
        ...tdeeDraftFromProfile(IMPERIAL_PROFILE),
        feet: '',
      }),
    ).toBeNull();
  });

  it('formats weekly rates in the selected unit system', () => {
    expect(formatWeeklyRate(-1, 'imperial')).toBe('Lose 1 lb/week');
    expect(formatWeeklyRate(-0.5, 'imperial')).toBe('Lose 0.5 lb/week');
    expect(formatWeeklyRate(0, 'metric')).toBe('Maintain weight');
    expect(formatWeeklyRate(0.5, 'metric')).toBe('Gain 0.2 kg/week');
  });

  it('rejects ages outside the adult range', () => {
    expect(
      tdeeProfileFromDraft({
        ...tdeeDraftFromProfile(METRIC_PROFILE),
        age: '17',
      }),
    ).toBeNull();
  });

  it('converts height to whole imperial feet and inches', () => {
    expect(imperialHeightFromCm(177.8)).toEqual({ feet: 5, inches: 10 });
  });

  it('formats imperial height ranges', () => {
    expect(formatImperialHeight(182.88)).toBe('6 ft 0 in');
    expect(formatImperialHeight(120)).toBe('3 ft 11 in');
  });

  it('converts weight to whole pounds', () => {
    expect(wholePoundsFromKg(77.1)).toBe(170);
    expect(wholePoundsFromKg(300)).toBe(661);
  });
});
