# Token Usage DB Issue — Follow-up Classification and Dashboard Breakdown

## Summary

This document captures the database problem that emerged after the token usage table was expanded to support follow-up tracking. The core issue was not just the UI; the real problem was that historical and partially migrated token rows were not being classified consistently as either:

- initial story generation
- follow-up generation

As a result, the usage dashboard showed incorrect totals, empty follow-up detail lists, and inconsistent narrative-level analytics.

---

## Root cause

The token usage model stores event-level usage rows in `TokenUsageLog`, while follow-up prompts are stored in `FollowUpTurn`.

The real breakage occurred when these two sources diverged:

1. `TokenUsageLog.generation_type` was not always set correctly.
2. `TokenUsageLog.followup_turn_id` was often null for older rows.
3. Some rows were created before the follow-up tracking fields were introduced or were partially backfilled.
4. Some rows were reassigned incorrectly during attempted bulk fixes.

This caused the usage aggregation logic to misclassify rows, especially on narrative threads with follow-up questions.

---

## What broke

### 1. Follow-up rows were counted as initial-story rows

The dashboard logic in the usage API checks:

- `generation_type == "follow_up"`
- or `followup_turn_id IS NOT NULL`

If a row is still `initial_story` and has no follow-up relation, it gets treated as original narrative usage.

That created inaccurate values like:

- `initial_story_tokens` = full total
- `follow_up_tokens` = 0
- `follow_up_count` = 0
- `follow_up_details` = []

### 2. Legacy rows were not safe to classify by naive rules

Older production rows may have:

- empty `generation_type`
- null `followup_turn`
- valid follow-up history present somewhere else in the narrative thread

A blanket rule like `generation_type='follow_up'` for all rows with `followup_turn__isnull=False` was not sufficient when data was incomplete or stale.

### 3. The dashboard detail table depended on data integrity

The frontend expanded usage view relied on `follow_up_details` being populated. If data was missing or misclassified, the table rendered empty or misleading values.

### 4. Aggregation logic could trigger invalid SQL or duplicated totals

There were attempted queries using aggregate logic that did not reliably account for nested or filtered event rows. This led to Django errors and miscomputed totals when we tried to aggregate follow-up-specific tokens incorrectly.

---

## Specific DB issues observed

### Issue A: `generation_type` stayed stale

Observed data pattern:

- all token rows for a narrative were `initial_story`
- `followup_turn_id` was `None`
- yet the narrative clearly had follow-up turns recorded later

This indicated historical rows were never correctly linked to real follow-up events.

### Issue B: follow-up link was missing even when follow-ups existed

A narrative may have multiple `FollowUpTurn` rows, but the token logs remained unlinked. This is the key reason why follow-up analytics undercounted even though the follow-up history existed.

### Issue C: over-broad backfill wrongly assigned all rows to one follow-up turn

One attempted fix updated many rows to the same `followup_turn_id` (for example, `60`) instead of assigning each row to its correct follow-up event. This created a false “mostly okay” state where all follow-up events looked merged into one follow-up record.

### Issue D: fallback logic was not safe enough for legacy data

Some records did not have a direct follow-up relationship but still belonged to a narrative that had follow-up history. The fix had to be conservative and grounded in real `FollowUpTurn` records, not heuristics alone.

### Issue E: mismatch between UI and data model

The frontend expected a per-follow-up detail table with:

- prompt
- total tokens
- estimated cost
- timestamp

But if a token row was misclassified or stale, the API returned empty arrays even though usage events existed.

---

## What we tried

### Attempt 1: bulk `generation_type` repair

Example pattern:

- update rows where `followup_turn__isnull=False` to `generation_type='follow_up'`

This helped only partially when rows already had a valid follow-up foreign key.

Why it failed:

- many rows did not have `followup_turn_id` populated
- some were still original story events
- it could not fix rows with missing or stale relations

### Attempt 2: narrative-level time-window repair

We attempted to assign token rows to the nearest follow-up turn by chronology inside the narrative.

Why it failed:

- it over-assigned many rows to the same follow-up turn
- it guessed chronology instead of using the real follow-up model relationship
- it caused a false aggregate that looked correct but was not valid data

### Attempt 3: UI-only removal of long story text

This was a frontend mitigation to prevent the dashboard from breaking when large follow-up texts were rendered in the expanded detail table.

Why it was only partial:

- it fixed rendering, not the underlying data problem
- the totals and follow-up counts still depend on correct DB classification

---

## Correct repair rule going forward

The safe rule is:

1. Do not bulk classify follow-up rows without verifying the actual `FollowUpTurn` records.
2. A token log is a follow-up only if:
   - `generation_type == 'follow_up'`, or
   - `followup_turn_id` is set to a real follow-up turn
3. If a narrative has valid `FollowUpTurn` rows, map each affected token log to its actual turn by the real relationship, not by a guessed time bucket.
4. Do not overwrite initial-story rows unless there is evidence they belong to a follow-up.

---

## Recommended future-safe approach

A robust repair should be done in stages:

1. identify narratives with `FollowUpTurn` records
2. inspect which `TokenUsageLog` rows are still stale for that narrative
3. update only rows that map to real follow-up turns
4. keep initial story rows untouched
5. verify totals and detail rows from the API before releasing to production

---

## Key takeaway

The main lesson is that this was not simply a frontend rendering issue or a single field bug. It was a data integrity problem across the narrative/follow-up token lifecycle.

The follow-up tracking was added after the fact, and older rows were not consistently migrated. That is why the usage dashboard and the token usage table looked wrong, and why the attempted bulk fixes were not reliable enough.

---

## Final note

This file exists as the project record for the failed follow-up repair attempts and the final lesson: follow-up classification must be based on actual `FollowUpTurn` relationships and verified token-row mapping, not broad heuristics or time-window guesses.
