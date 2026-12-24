import {
  tdeeTargets,
  tdeeTargetsEqual,
  type NutrientTargets,
  type TargetMeta,
  type TdeeProfile,
  type TdeeTargets,
} from '@branz/contracts';

export type TargetStatus = 'plan' | 'custom';

export function targetStatus(
  targets: TdeeTargets,
  profile: TdeeProfile | null,
  meta: TargetMeta,
): TargetStatus {
  if (!profile) {
    return 'custom';
  }

  const planTargets = tdeeTargets(profile, meta.calorieDelta);

  return tdeeTargetsEqual(targets, planTargets) ? 'plan' : 'custom';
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
