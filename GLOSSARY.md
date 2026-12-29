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

### Active person

The person the session is signed in as. Every journal, catalog, and settings read is scoped to the active person. UI copy calls this the "user".

## Nutrients

### Nutrient

A registry-defined measurable such as calories, protein, or fibre, carrying a label, unit, bounds, default state, and default target.

### Nutrient target

A person's stored goal amount for a nutrient. A target of `0` renders no progress bar. The UI displays a derived target range around it (see [TARGET_MACROS.md](./TARGET_MACROS.md)).

### Target range

The minimum and maximum shown around a nutrient target. V1 derives it from the stored target with fixed per-nutrient spreads. For salt and sugar, the stored target is the maximum and the minimum is 0.

### Nutrient state

A person's classification of each nutrient, in one of three modes:

- **Targeted** — progress against a target is shown.
- **Tracked** — the value is shown with no target and no progress bar.
- **Hidden** — omitted from the UI, but still parsed, stored, and included in AI input.

### Nutrient order

A person's display order for nutrients, grouped Targeted, then Tracked, then Hidden.

### TDEE profile

A person's age, sex assigned at birth, height, weight, activity level, and preferred units. Maintenance calories and starting target values derive from it.

## Catalog and input

### Catalog item

A person's reusable food: name, nutrient values, favorite flag, log count, and last-logged time. Logging the same normalized name reuses one item.

### Catalog projection

The catalog item a person gets from logging a food: `logCount` and `lastLoggedAt` track journal history and catalog-search picks, and the newest log for that name supplies the nutrient values. The name stays as first written and remains editable by the person.

### Favorite

A pinned catalog item. Favorites sort ahead of every other catalog item and are always offered as quick-add chips.

### Quick-add chip

A favorite catalog item offered beneath the input, ordered by recency.

### Catalog search

A filterable list of non-favorite catalog items that expands from the full-width search field under the input. Picking one attaches it as a chip and makes it the newest catalog item.

### Attached food chip

A catalog item attached through quick add or catalog search, shown in its own chip row beneath the input. Repeated picks add identical chips. The chip's nutrient values are attached exactly; an input containing only chips is logged without AI.

## AI

### Parsed meal

A log entry that AI produced from plain text or a photo, before the person reviews it.

## Storage and sync

### Snapshot

The versioned export of people, log entries, and catalog items, including deleted records.

### Tombstone

A deleted record retained with a deletion time so that a restore or merge cannot resurrect it.

### Backup and restore

The user-facing export and import of a snapshot. UI copy says "Backup", "Export Data", and "Replace data".

### Sync

Opt-in GitHub Gist backup that syncs automatically on app start and after changes; failed sessions offer **Retry**.

### Merge

The union of local and remote records by `id`, newest `updatedAt` wins, with tombstones preserved.
