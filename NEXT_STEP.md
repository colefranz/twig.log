### Refactoring Task: Replace Macro Sliders with Context-Appropriate Numeric Controls (`MacroEditor`)

We recently refactored the macro editing UI so that **Preferences (Daily Macro Targets)**, **Edit Meal**, and **Edit Catalog Item** share the same slider-based macro controls. Using sliders across all three contexts causes UX issues:

1. **Meals & Catalog Items:** Individual foods have unbounded nutritional ranges, so forcing a fixed min/max crams normal items into the bottom 5% of the slider track and makes entering exact values tedious.
2. **Preferences:** Enforcing arbitrary min/max bounds on daily targets makes hitting clean numbers awkward, even though the color-coded progress-bar visual language matches the Daily Targets tracker nicely.

#### Goal

Refactor the shared macro editing UI into a flexible component (`MacroEditor`) that preserves the color-coded visual language of the Daily Targets card (Blue = Calories, Green = Protein, Orange = Carbs) while providing tailored input mechanics for **daily targets** vs. **individual food items**.

---

#### Requirements

1. **Create a Shared `MacroEditor` Component (`variant: "targets" | "item"`)**
   - Replace the current slider-based macro inputs across **Preferences**, **Edit Meal**, and **Edit Catalog Item** with `MacroEditor`.
   - Keep the existing color coding (`Calories` = blue, `Protein` = green, `Carbs` = orange) and clean MUI 9 + Tailwind CSS 4 styling.

2. **`variant="targets"` (Used in Preferences / Daily Macro Targets)**
   - **Direct Numeric Inputs + Steppers:** Render each macro (`Calories`, `Protein`, `Carbs`) with an editable inline numeric input (`inputMode="numeric"`) and `-` / `+` stepper buttons (e.g., `±50 kcal` for Calories, `±5 g` for Protein and Carbs) so users can set exact targets without arbitrary slider min/max bounds.
   - **Visual Continuity with Daily Tracker:** Below or alongside the inputs, render a static, non-interactive visual bar (such as a stacked macro-calorie split bar or subtle colored accent bars) that echoes the Daily Targets tracker on `/` without imposing fake min/max scale limits.

3. **`variant="item"` (Used in Edit Meal & Edit Catalog Item inside `ResponsiveSheet`)**
   - **Compact 3-Column Numeric Grid:** Replace the three full-width sliders with a compact 3-column row of outlined MUI `TextField` numeric inputs (`Calories (kcal)`, `Protein (g)`, `Carbs (g)`) accented with their respective macro colors so users can quickly type exact label values and keep the modal height compact on mobile.
   - **Portion Multiplier Pills:** Add a quick-scale pill bar (`0.5x`, `1x`, `1.5x`, `2x`) above the macro inputs. Clicking a multiplier scales the item's baseline `calories`, `protein`, and `carbs` proportionally (rounding cleanly to whole numbers) and triggers the form's dirty/save state.

4. **Preserve Existing Behavior & Contracts**
   - Ensure `SAVE`, `LOG AS NEW ITEM` (in Edit Meal), `SAVE AS DUPLICATE` (in Edit Catalog Item), `SUGGEST TARGETS` (in Preferences), and `RECALCULATE` (in Edit Meal / Catalog Item) continue to populate and dirty-check the updated macro fields cleanly against `@branz/contracts` Zod schemas.
