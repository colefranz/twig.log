# Glossary

## Journal and day

### Journal

A person's log entries — eaten and planned — and the catalog items those entries project into. The journal owns the rule that eating a meal creates, revives, or increments its catalog item.

### Log entry

One food recorded for a date: a name, nutrient values, a status, and a logged time. The UI calls this a "meal" or a "food"; the record is always a log entry.

### Eaten

A log entry status. Eaten entries count toward day totals and project into the catalog.

### Planned

A log entry status. Planned entries count only toward planned totals, render above the eaten log, and project into the catalog only once they are marked eaten.

### Day totals

Nutrient sums across the eaten entries of a date. **Planned totals** are the same sum across planned entries only.

### Remaining budget

For targeted nutrients only, the larger of zero and the target minus the eaten total. Used by meal suggestions and target displays.

### Active person

The person the session is signed in as. Every journal, catalog, and settings read is scoped to the active person. UI copy calls this the "user".

## Nutrients

### Nutrient

A registry-defined measurable such as calories, protein, or fibre, carrying a label, unit, bounds, default state, and default target.

### Nutrient target

A person's goal amount for a nutrient. A target of `0` renders no progress bar.

### Nutrient state

A person's classification of each nutrient, in one of three modes:

- **Targeted** — progress against a target is shown; included in the remaining budget and in target suggestions.
- **Tracked** — the value is shown with no target and no progress bar.
- **Hidden** — omitted from the UI, but still parsed, stored, and included in AI input.

### Nutrient order

A person's display order for nutrients, grouped Targeted, then Tracked, then Hidden.

### Nutrition profile

Free-text self-description — age, build, activity, goals — used to recommend targets.

## Catalog and input

### Catalog item

A person's reusable food: name, nutrient values, favorite flag, log count, and last-logged time. Logging the same normalized name reuses one item.

### Catalog projection

The catalog item a person gets from logging a food: `logCount` and `lastLoggedAt` are derived from journal history, while name and nutrient values stay editable by the person.

### Favorite

A pinned catalog item. Favorites sort ahead of every other catalog item and are always offered as quick-add chips.

### Quick-add chip

A catalog item offered beneath the input: favorites first, then the rest by log count and recency, capped at six.

### Inline chip

A catalog item embedded in the input through a **mention** (`@`). The chip name joins the AI prompt while its nutrient values are attached exactly; an input containing only chips is logged without AI.

## AI

### Meal suggestion

An AI proposal of what else to eat, based on the day's intake and remaining budget.

### Target suggestion

AI-recommended target values derived from the nutrition profile, returned with a rationale.

## Storage and sync

### Snapshot

The versioned export of people, log entries, and catalog items, including deleted records.

### Tombstone

A deleted record retained with a deletion time so that a restore or merge cannot resurrect it.

### Backup and restore

The user-facing export and import of a snapshot. UI copy says "Backup", "Export Data", and "Replace data".

### Sync

Opt-in Google Drive `appDataFolder` backup, run only on an explicit "Sync now".

### Merge

The union of local and remote records by `id`, newest `updatedAt` wins, with tombstones preserved.
