# Target macros

How daily targets for calories, protein, carbs, fat, and fibre are calculated from a TDEE profile. Sources for each constant are listed in [REFERENCES.md](./REFERENCES.md).

## Inputs

A `TdeeProfile` (`packages/contracts/src/tdee.ts`) carries:

| Field           | Constraints                                       | Notes                                        |
| --------------- | ------------------------------------------------- | -------------------------------------------- |
| `ageYears`      | int, 19–120                                       | adult equations only                         |
| `sex`           | `'female' \| 'male'`                              | sex assigned at birth                        |
| `heightCm`      | 120–250                                           | stored metric; `unitSystem` is display only  |
| `weightKg`      | 30–300                                            | stored metric                                |
| `activityLevel` | `inactive`, `low-active`, `active`, `very-active` | selects the DRI energy-equation coefficients |
| `weeklyRateLb`  | `-1`, `-0.5`, `0`, `0.5` (default `0`)            | weight-loss or weight-gain intent            |
| `unitSystem`    | `'metric' \| 'imperial'`                          | display preference                           |

## Maintenance calories

Adults 19 years and older use the linear estimated energy requirement equation from the 2023 DRI report:

```
maintenance = round(intercept + ageYears·age + heightCm·height + weightKg·weight)
```

| Sex    | Activity    | Intercept |    Age | Height (cm) | Weight (kg) |
| ------ | ----------- | --------: | -----: | ----------: | ----------: |
| female | inactive    |     584.9 |  −7.01 |        5.72 |       11.71 |
| female | low-active  |    575.77 |  −7.01 |         6.6 |       12.14 |
| female | active      |    710.25 |  −7.01 |        6.54 |       12.34 |
| female | very-active |    511.83 |  −7.01 |        9.07 |       12.56 |
| male   | inactive    |    753.07 | −10.83 |         6.5 |        14.1 |
| male   | low-active  |    581.47 | −10.83 |         8.3 |       14.94 |
| male   | active      |   1004.82 | −10.83 |        6.52 |       15.91 |
| male   | very-active |   −517.88 | −10.83 |       15.61 |       19.11 |

The result is rounded to whole kcal. Example (female, 22 years, 165 cm, 63 kg, low-active):

```
575.77 − 7.01×22 + 6.6×165 + 12.14×63 = 2275.37 → 2275 kcal
```

The activity options are described in everyday terms with approximate step counts (~3,000 inactive, ~6,000 low-active, ~10,000 active, ~13,000 very-active); the labels, step anchors, and lifestyle examples live in `apps/web/src/components/ActivityLevelGuide.tsx`.

## Goal calories

```
dailyAdjustment = weeklyRateLb × 3500 / 7
calories = clampGoalCalories(round(maintenance + dailyAdjustment) + calorieDelta)
```

- 3,500 kcal is the approximate energy in 1 lb: −1 lb/week → −500 kcal/day, −0.5 → −250, +0.5 → +250.
- `calorieDelta` is an integer stored in `TargetMeta` (default `0`). It is passed when a profile is applied so an offset survives re-applying the plan; there is currently no UI that sets a nonzero delta.
- `clampGoalCalories` applies a lower floor of **1,000 kcal** (`TDEE_GOAL_CALORIE_FLOOR`, from the NIDDK Body Weight Planner) and an upper bound of **6,000 kcal** (`NUTRIENT_DEFINITIONS.calories.target.max`). The generic nutrient registry allows targets from 800 kcal, so the TDEE path is stricter. The calculator warns when a result lands at the 1,000 kcal floor.

## Macro and fibre allocation

The goal is chosen from `weeklyRateLb`: `0` maintains, negative loses, positive gains.

### Maintain

Fixed shares of goal calories (`TDEE_MACRO_SPLIT`), converted at 4 kcal/g protein, 4 kcal/g carbs, 9 kcal/g fat:

| Nutrient | Share | Grams                        |
| -------- | ----: | ---------------------------- |
| Protein  |   20% | `round(calories × 0.20 / 4)` |
| Carbs    |   50% | `round(calories × 0.50 / 4)` |
| Fat      |   30% | `round(calories × 0.30 / 9)` |

### Lose

- Protein: `round(min(weightKg × 2.0, calories × 0.30 / 4))` g — 2.0 g/kg body weight, capped at 30% of calories
- Fat: `round(calories × 0.25 / 9)` g — 25% of calories
- Carbs: `max(0, round((calories − protein×4 − fat×9) / 4))` g — residual energy after the rounded protein and fat grams

### Gain

Same structure as lose with protein at **1.8 g/kg** body weight instead of 2.0:

- Protein: `round(min(weightKg × 1.8, calories × 0.30 / 4))` g
- Fat: `round(calories × 0.25 / 9)` g — 25% of calories
- Carbs: `max(0, round((calories − protein×4 − fat×9) / 4))` g

### Fibre

```
fibre = round((calories / 1000) × 14)
```

14 g per 1,000 kcal of the **goal** calories, not maintenance.

### Final clamps

Every result is clamped to its registry `target` bounds (`NUTRIENT_DEFINITIONS` in `packages/contracts/src/nutrients.ts`):

| Nutrient |                            Min |   Max |
| -------- | -----------------------------: | ----: |
| calories | 800 (TDEE path already ≥ 1000) |  6000 |
| protein  |                           20 g | 500 g |
| carbs    |                            0 g | 800 g |
| fat      |                            0 g | 300 g |
| fibre    |                            0 g | 100 g |

Rounding uses `Math.round` at each independent step. Carbs are derived from already-rounded protein and fat grams, so the final macro energy total can differ from the calorie target by a few kcal. Clamping happens after allocation and can also break energy consistency at extreme inputs.

## Defaults and plan state

- `nutrientTargetsFromTdee()` overlays the five derived values on the registry defaults; `salt` and `sugar` stay at `0` and remain tracked-only.
- Onboarding with a TDEE profile creates the person with `source: 'plan'`, `planAppliedAt: timestamp`, `calorieDelta: 0`. "Skip the estimate" leaves registry defaults (2200 kcal, 160 g protein, 220 g carbs, 70 g fat, 30 g fibre) and no profile.
- Applying a profile recomputes `tdeeTargets(profile, calorieDelta)`. Editing any individual target sets `source: 'manual'`.
- `targetStatus()` recomputes `tdeeTargets(profile, calorieDelta)` and compares exact equality across all five values to distinguish "plan" from "custom" targets.

## References

The constants and guidance above come from the sources catalogued in [REFERENCES.md](./REFERENCES.md):

- **NASEM, _Dietary Reference Intakes for Energy_ (2023)** — adult EER equations and activity-level categories.
- **Tudor-Locke et al. (2011)** — pedometer step bands behind the activity-level step anchors.
- **Hall et al. (2011)** — expenditure adapts with weight, so the app estimates maintenance only and tells users to monitor and adjust.
- **NIDDK Body Weight Planner** — monitor-and-adjust guidance and the 1,000 kcal/day floor.
- **Jensen et al. (2013/2014), AHA/ACC/TOS guideline** — sustained 500–750 kcal/day deficits; app offers 0.5 and 1 lb/week via the approximate 3,500 kcal/lb rule.
- **Slater et al. (2019)** — modest surplus for lean gain; app offers only 0.5 lb/week and omits faster gains as a heuristic.
- **Morton et al. (2018)** — 1.6–1.8 g/kg/day protein for lean mass accretion; gain uses 1.8 g/kg.
- **Phillips & van Loon (2011)** — higher protein for athletes and energy-restricted individuals; loss uses 2.0 g/kg capped at 30% of calories.
- **Longland et al. (2016)** — higher protein during an energy deficit preserves lean mass.
- **IOM, _DRIs for Energy, Carbohydrate, Fiber, Fat…_ (2002/2005)** — AMDRs (carbs 45–65%, fat 20–35%, protein 10–35%); maintain 50/30/20 sits inside all three, goal splits set fat 25% and cap protein at 30% so carbs stay ≥ 45%; fibre AI 14 g/1,000 kcal.
- **Dietary Guidelines for Americans, 2025–2030** — sodium < 2,300 mg/day ages 14+; salt and sugar are tracked with no derived target.

## Display target ranges (v1)

**Product decision:** v1 keeps persisted targets as the existing single integers (`targetCalories`, `targetProtein`, and so on) and derives a display range from the stored target whenever a target is rendered. This explores range UX without schema, snapshot, or migration work. The spreads below are app heuristics, not clinical limits. Protein and fibre start at the stored target because overages are acceptable; fat gets a tighter band; calories get a narrower band than the macros. Manually targeted salt and sugar treat the stored target as an upper limit with a minimum of 0.

`targetRange(key, target)` in `packages/contracts/src/target-range.ts` applies:

```
min = clamp(round(target × (1 − below)), 0, registry target max)
max = clamp(round(target × (1 + above)), min, registry target max)
```

| Nutrient | Below | Above | Example          |
| -------- | ----: | ----: | ---------------- |
| Calories |    5% |    5% | 2200 → 2090–2310 |
| Protein  |    0% |   30% | 160 → 160–208    |
| Carbs    |   15% |   15% | 220 → 187–253    |
| Fat      |   10% |   10% | 70 → 63–77       |
| Fibre    |    0% |   25% | 30 → 30–38       |
| Salt     |  100% |    0% | 5 → 0–5          |
| Sugar    |  100% |    0% | 25 → 0–25        |

A target of `0` yields `{ min: 0, max: 0 }` and renders no bar. Values are integers.

Progress bars mark the range bounds with vertical lines and reserve a 3% tail after the highest mark:

```
highest = max(range max, current + planned)
domainMax = highest / 0.97
```

When intake stays inside the range the maximum line sits at 97% of the bar. When intake exceeds the range, the domain expands so the fill extends past the maximum line and remains visible. Trend charts shade the same range band. CSV export is unchanged and still writes the single stored target value per nutrient.
