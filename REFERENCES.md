# References

Where a number in the app comes from a published source, it is listed here.

## Energy requirements

- **National Academies of Sciences, Engineering, and Medicine. _Dietary Reference Intakes for Energy_. 2023.** Supplies the adult (19+) estimated energy requirement equations by sex and physical activity level, and the four activity-level categories with their example daily activity patterns. Used by the TDEE calculator for maintenance calories and to describe the activity options.
  - Applications and activity categories: https://www.ncbi.nlm.nih.gov/books/NBK591020/
  - Equations and PAL ranges: https://www.nationalacademies.org/read/26818/chapter/7
- **Tudor-Locke C, Craig CL, Brown WJ, et al. How many steps/day are enough? For adults. _International Journal of Behavioral Nutrition and Physical Activity_. 2011;8:79.** Pedometer step bands (under 5,000 sedentary; 5,000–7,499 low active; 10,000–12,499 active; 12,500 and above highly active) anchor the approximate daily step counts shown beside each activity level.
  - https://doi.org/10.1186/1479-5868-8-79
- **Hall KD, Sacks G, Chandramohan D, et al. Quantification of the effect of energy imbalance on bodyweight. _Lancet_. 2011;378:826–837.** Energy expenditure falls as body weight falls, so a fixed daily deficit overstates long-term weight loss. The app therefore estimates weight-maintenance needs only, and tells users to adjust intake if their weight drifts.
  - https://pmc.ncbi.nlm.nih.gov/articles/PMC3880593/
- **NIDDK Body Weight Planner.** Supports the same monitor-and-adjust guidance and its 1,000 kcal/day floor.
  - https://www.niddk.nih.gov/bwp

## Weight goals

- **Jensen MD, Ryan DH, Apovian CM, et al. 2013 AHA/ACC/TOS Guideline for the Management of Overweight and Obesity in Adults. _Circulation_. 2014;129(25 Suppl 2):S102–S138.** Supports a sustained energy deficit (typically 500–750 kcal/day) for weight reduction, paired with ongoing weight monitoring and adjustment. The app offers weekly rates of 0.5 and 1 lb/week, converted to a daily energy offset with the approximate 3,500 kcal/lb rule (250 and 500 kcal/day); the conversion is an approximation, not a dose prescribed by the guideline.
  - https://www.ahajournals.org/doi/10.1161/01.cir.0000437739.71477.ee
- **Slater GJ, Dieter BP, Marsh DJ, Helms ER, Shaw G, Iraki J. Is an Energy Surplus Required to Maximize Skeletal Muscle Hypertrophy Associated With Resistance Training. _Front Nutr_. 2019;6:131.** Supports a modest energy surplus to facilitate lean tissue accretion while limiting excess fat gain. The app offers a 0.5 lb/week gain rate (about 250 kcal/day) and omits faster gain rates as an app heuristic.
  - https://pmc.ncbi.nlm.nih.gov/articles/PMC6710320/
- **Morton RW, Murphy KT, McKellar SR, et al. A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults. _Br J Sports Med_. 2018;52(6):376–384.** Supports protein intakes around 1.6–1.8 g/kg/day for lean mass accretion during resistance training; the app uses 1.8 g/kg/day for weight gain.
  - https://pmc.ncbi.nlm.nih.gov/articles/PMC5867436/
- **Phillips SM, Van Loon LJC. Dietary protein for athletes: from requirements to optimum adaptation. _J Sports Sci_. 2011;29(Suppl 1):S29–S38.** Supports higher protein intakes for athletes and energy-restricted individuals; the app uses 2.0 g/kg/day during weight loss, capped at 30% of calories.
  - https://pubmed.ncbi.nlm.nih.gov/22150425/
- **Longland TM, Oikawa SY, Mitchell CJ, Devries MC, Phillips SM. Higher compared with lower dietary protein during an energy deficit combined with intense exercise promotes greater lean mass gain and fat mass loss: a randomized trial. _Am J Clin Nutr_. 2016;103(3):738–746.** Supports higher protein intake during an energy deficit to preserve lean mass.
  - https://pubmed.ncbi.nlm.nih.gov/26791185/

## Macronutrient targets

- **Institute of Medicine. _Dietary Reference Intakes for Energy, Carbohydrate, Fiber, Fat, Fatty Acids, Cholesterol, Protein, and Amino Acids_. 2002/2005.** Adult acceptable macronutrient distribution ranges: carbohydrate 45–65%, fat 20–35%, protein 10–35% of energy. The maintenance split of 50% carbohydrate, 30% fat, and 20% protein sits inside all three; goal splits cap protein at 30% of calories and set fat at 25% so carbohydrate stays at or above 45%.
  - https://www.nationalacademies.org/read/10490
- **Total fibre adequate intake: 14 g per 1,000 kcal**, from the same report.
  - https://www.nationalacademies.org/read/10490/chapter/9

## Target ranges

- **twig.log v1 display ranges (product decision).** Ranges are derived heuristically around the stored single target rather than persisted: calories ±5%, protein from the target to +30%, carbs ±15%, fat ±10%, and fibre from the target to +25%. Manually targeted salt and sugar treat the stored target as an upper limit with a minimum of 0. These spreads are product defaults for exploring range UX without a storage or backup migration, not published clinical limits. The direction reflects the sources above: the lower bound for protein and fibre is the target because adequacy matters and overages are acceptable, fat keeps a tighter band, and calories stay narrower. A future version can replace these heuristics with persisted, evidence-derived or user-editable ranges.

## Tracked, not targeted

- **Dietary Guidelines for Americans, 2025–2030.** Sodium stays below 2,300 mg/day for ages 14 and up. Salt and sugar are tracked nutrients with no derived target; when manually targeted, the stored target is treated as an upper limit with a minimum of 0.
  - https://www.realfood.gov/documents/DGA.pdf
