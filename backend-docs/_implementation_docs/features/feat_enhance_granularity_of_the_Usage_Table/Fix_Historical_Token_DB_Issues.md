## Referencing to the `Token_Usage_DB_issue.md`

    # Why Older Non-Follow-Up Data was Not Rendering?

        ⚠️ Following Interralted Issues were casuing this behavior:

            1. Drill-down only Iterated Over `follow_up_details` in UI:

                ⚠️ In `Usage.jsx`, the drill-down table only rendered rows if `Array.isArray(row.follow_up_details)` && `row.follow_up_details.length > 0`.

                ⚠️ The Initial Story generation event (the data not for follow-ups, such as the 5,275 tokens in the Goldbees report) was omitted from the drill-down table.

                ** For older reports without follow-ups (such as RIL analysis with 1,557 tokens and Sail analysis with 1,502 tokens in the screenshot), expanding the row rendered only: "No individual follow-up events were recorded for this narrative yet", hiding their initial generation tokens and prompt entirely.


            2. API Response Ommited Initial Story Event Details:

                ⚠️ `UsageSummaryView` in `backend/views.py` only produced `follow_up_details`. It did not include structured `initial_story_details` or a unified `events` list representing the full event breakdown.


            3. Follwo-Up Token Logging Omission in `GeneratedFollowUpView:

                ⚠️ In `backend/views.py` (around line 2056), `GenerateFollowUpView.post()` was creating token records via:

                    ```
                    api_models.TokenUsageLog.objects.create(
                        user=user,
                        narrative=narrative,
                        prompt_tokens=usage.get("prompt_tokens"),
                        completion_tokens=usage.get("output_tokens"),
                        total_tokens=usage.get("total_tokens"),
                    )
                    ```

                    - Becuse `followup_turn` and `generation_type` were omitted, each newly logged follow-up was stored with `followup_turn=None` and defualt `generation_type='initial_story`.

            4. Historical DB Data Misclassification:

                ⚠️ For historical rows created before the migration, `TokenUsageLog` rows defaulted to `generation_type='initial_story' with `followup_turn=None`.

                ⚠️ In `_get_follow_up_detail_rows_for_narrative`, the query filtered strictly with `Q(generation_type='follow_up')` | `Q(followup_turn__isnull=False)`, which excluded historical unlinked token logs even when valid FollowUpTurn records existed.


        ✅✅ Fixed:

            1. Frontend: Drill-Down Now Renders All Generation Events

                📍 In `frontned/src/components/views/student/Usage.jsx:

                    ✔️ Added an Event column (Event | Prompt | Tokens | Estimated cost | Created) matching the design in enhance_granularity_of_the_Usage_Table.md.

                    ✔️ Initial Story Event: Always rendered as the primary event row in the drill-down table, showing its prompt, initial story tokens (e.g., 5,275 for Goldbees, 1,557 for RIL, 1,502 for SAIL), cost, and timestamp.

                    ✔️ Follow-up Events: Render consecutively as Follow-up 1, Follow-up 2, etc.

                    ✔️ Older/Standalone DB Reports: Expanding reports without follow-ups (like RIL analysis or Sail analysis) now renders their initial story event cleanly, accompanied by a status note: "No follow-up questions were recorded for this report."

            2. Backend: Added Auto-Reconciliation & Full Serialization

                📍 In `backend/views.py`:

                    ✔️ Added `_reconcile_legacy_follow_up_logs(narrative_id, user_id)`: Safely reconciles historical unlinked token logs with FollowUpTurn entries in chronological order. Preserves the first log (logs[0]) as INITIAL_STORY while mapping subsequent logs to real FollowUpTurn records with generation_type=FOLLOW_UP.

                    ✔️ Enhanced `_get_follow_up_detail_rows_for_narrative`: Reconciles legacy logs on demand and surfaces any unlinked turns so no questions or turns are hidden.

                    ✔️ Updated UsageSummaryView.get():

                        - Added `narrative_created_at` and `first_used_at = Min("created_at")`.
                        - Added `initial_story_details` and `events` list to each row in `metered_usage`.
                        - Accurately balances `follow_up_tokens`, `follow_up_count`, and `initial_story_tokens`.

                    ✔️ Fixed `GenerateFollowUpView.post()`: Now explicitly passes `followup_turn=follow_up_turn` and `generation_type=TokenUsageGenerationType.FOLLOW_UP` on create.

                    ✔️ Import Fix: Added missing IntegerField and Min to from django.db.models import ....


                📍 Standalone Database Migration / Backfill Script:

                    [This is a database-changing script, so it should be treated like a controlled migration, not a normal app command.]

                    ✔️ Created `reconcile_historical_token_usage.py`: A safe backfill script that follows the 4 rules from `Token_Usage_DB_issue.md`.


                    ** To audit historical DB records before writing changes:

                        `python api/reconcile_historical_token_usage.py --dry-run`

                        `docker compose exec backend python api/reconcile_historical_token_usage.py --dry-run`


                    🔏 Do not run it in production if:

                        ** If local DB is the source of truth and production data is still healthy
                        ** Not prepared to modify token usage rows in the live database

        👍👍 Result:

            1. Frontend `(Usage.jsx)`:

                👍 Expanded drill-through now renders both the Initial story generation event and all follow-up events.

                👍 Formatted table headers with aligned widths and right-aligned numbers for Tokens and Estimated cost.

                👍 Older rows with no follow-ups (such as RIL analysis and Sail analysis) now display their initial generation event in the drill-down table rather than an empty placeholder.

                👍 Prevented column text wrap issues on narrower screens.

            2. Backend `(views.py)`:

                👍 Added automatic reconciliation of legacy unlinked TokenUsageLog rows with FollowUpTurn entries.

                👍 Enriched UsageSummaryView response with initial_story_details and complete events list.

                👍 Ensured new follow-up turns in GenerateFollowUpView log tokens with followup_turn FK and generation_type=FOLLOW_UP.

            3. Database Reconciliation Script `(reconcile_historical_token_usage.py)`:

                👍Ready to audit or backfill legacy records across database using reconciliation tool supporting --dry-run to backfill older database records.
