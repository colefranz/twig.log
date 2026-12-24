import {
  tdeeTargets,
  tdeeTargetsEqual,
  type NutrientTargets,
  type TargetMeta,
  type TdeeProfile,
  type TdeeTargets,
} from '@branz/contracts';

export type TargetStatus = 'plan' | 'custom' | 'plan-changed';

export function targetStatus(
  targets: TdeeTargets,
  profile: TdeeProfile | null,
  meta: TargetMeta,
): TargetStatus {
  if (!profile) {
    return 'custom';
  }

  const planTargets = tdeeTargets(profile, meta.calorieDelta);

  if (tdeeTargetsEqual(targets, planTargets)) {
    return 'plan';
  }

  return meta.source === 'manual' ? 'custom' : 'plan-changed';
}

export function targetStatusLabel(status: TargetStatus): string | null {
  return status === 'custom' ? 'Custom' : null;
}

export function pickTdeeTargets(targets: NutrientTargets): TdeeTargets {
  return {
    calories: targets.calories,
    protein: targets.protein,
    carbs: targets.carbs,
    fat: targets.fat,
    fibre: targets.fibre,
  };
}
