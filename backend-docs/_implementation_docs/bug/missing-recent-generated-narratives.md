## bug/missing-recent-generated-narratives

## Fixed in Code:

    1. Resilient Metered Usage Table (`backend/views.py`):

        ✔️ UsageSummaryView now automatically includes any recent narratives from narratives_qs even if their token log count is 0.

        ✔️ Newly generated narratives will now always appear at the top of the table, ordered newest first (-last_used_at / -created_at).

    2. Fixed Token Logging in GenerateStoryView_v3 (backend/views.py):

        ✔️ Added token logging to GenerateStoryView_v3 so stories generated through that endpoint always record an initial TokenUsageLog.

    3. Resilient Soft-Delete Filters (`backend/views.py`):

        ✔️ Updated NarrativeListAPIView, DashboardNarrativeListAPIView, RegenerateContextView, and FollowUpListView to use Q(is_deleted=False) | Q(is_deleted__isnull=True) so narratives are never hidden when is_deleted is NULL.

    4. Added Backfill to Reconcile Script (reconcile_historical_token_usage.py):


        ✔️ It now automatically finds any narrative with 0 token logs and creates their initial TokenUsageLog records before reconciling follow-up turns.

## How to Verify and Restore Them in Production

    # Run these commands in the production/local environment (or docker container):

        ✔️ Step 1: Check your latest 5 narratives in the database

            - Run this one-liner in Django shell to see the latest narratives and whether their token logs are missing:

                ```
                docker compose exec backend python manage.py shell -c "from api.models import Narrative, TokenUsageLog; [print(f'ID: {n.narrative_id} | Created: {n.created_at} | User: {getattr(getattr(n.visual, \"user\", None), \"email\", \"No user\")} | Tokens Logged: {TokenUsageLog.objects.filter(narrative=n).count()} | Prompt: {n.prompt[:35]}...') for n in Narrative.objects.order_by('-created_at')[:5]]"

                ```

        ✔️ Step 2: Backfill missing token logs & reconcile

            - Run the updated reconciliation script (or execute the backfill directly):


                ```
                # Preview what will be backfilled and reconciled
                docker compose exec backend python fea-usage_summary_table/reconcile_historical_token_usage.py --dry-run

                # Commit the backfill and follow-up linking
                docker compose exec backend python fea-usage_summary_table/reconcile_historical_token_usage.py

                ```

            - Alternatively, to backfill unlogged narratives directly in one command:

                ```
                docker compose exec backend python manage.py shell -c "from api.models import Narrative, TokenUsageLog, TokenUsageGenerationType; unlogged = Narrative.objects.filter(token_logs__isnull=True); print(f'Found {unlogged.count()} unlogged narratives'); [TokenUsageLog.objects.create(user=n.visual.user, narrative=n, total_tokens=0, prompt_tokens=0, completion_tokens=0, generation_type=TokenUsageGenerationType.INITIAL_STORY) for n in unlogged if getattr(n, 'visual', None) and n.visual.user]; print('Done backfilling!')"

                ```

        ✔️ Step 3: Refresh UI

            - Once the missing initial token logs are created (or once the updated backend/views.py is deployed), recent narratives will immediately show up at the very top of the Metered Usage table.
