"""
Reconcile Historical Token Usage DB Records
===========================================
Safe backfill script for historical TokenUsageLog records according to the repair rules
documented in `fea-usage_summary_table/Token_Usage_DB_issue.md`.

Rules enforced:
1. Never overwrite initial-story rows (the earliest token log for each narrative remains INITIAL_STORY).
2. Map unlinked subsequent TokenUsageLog records to real FollowUpTurn instances in chronological order.
3. Reconcile only when real FollowUpTurn instances exist in the database.
4. Support --dry-run mode for auditing changes before committing.

Usage:
------
Run via Django manage.py shell or directly:
    python fea-usage_summary_table/reconcile_historical_token_usage.py [--dry-run]
Or inside Docker container:
    docker compose exec backend python reconcile_historical_token_usage.py [--dry-run]
"""

import os
import sys
import argparse

# Setup Django environment if not already loaded
if not os.getenv("DJANGO_SETTINGS_MODULE"):
    # Try common settings locations in the project
    if os.path.exists("production-set-up/backend/backend/settings.py"):
        sys.path.insert(0, "production-set-up/backend")
        os.environ.setdefault("DJANGO_SETTINGS_MODULE", "backend.settings")
    elif os.path.exists("backend/settings.py"):
        sys.path.insert(0, "backend")
        os.environ.setdefault("DJANGO_SETTINGS_MODULE", "settings")

try:
    import django
    django.setup()
except Exception as e:
    # If already set up or run in shell, proceed
    pass

from django.db import transaction
try:
    from api import models as api_models
except ImportError:
    import backend.model as api_models


def reconcile_tokens(dry_run: bool = False):
    print("=" * 60)
    print(f"Starting Token Usage Reconciliation (Dry Run: {dry_run})")
    print("=" * 60)

    # Phase 1: Backfill initial TokenUsageLog for narratives without any token log entries
    unlogged_narratives = api_models.Narrative.objects.filter(token_logs__isnull=True)
    unlogged_count = unlogged_narratives.count()
    print(f"Phase 1: Found {unlogged_count} narratives with 0 token logs.")
    created_initial_logs = 0
    for narrative in unlogged_narratives:
        user = getattr(getattr(narrative, "visual", None), "user", None)
        if not user:
            continue
        print(f"  [Narrative {narrative.pk}] Creating initial TokenUsageLog for '{narrative.prompt[:30]}...'")
        if not dry_run:
            api_models.TokenUsageLog.objects.create(
                user=user,
                narrative=narrative,
                generation_type=api_models.TokenUsageGenerationType.INITIAL_STORY,
                prompt_tokens=0,
                completion_tokens=0,
                total_tokens=0,
            )
        created_initial_logs += 1

    if created_initial_logs:
        print(f"Phase 1 complete: Backfilled {created_initial_logs} initial token log records.")

    # Phase 2: Reconcile unlinked follow-up turns with subsequent token logs
    print("-" * 60)
    narratives_with_followups = api_models.Narrative.objects.filter(
        follow_ups__isnull=False
    ).distinct()

    total_narratives = narratives_with_followups.count()
    print(f"Phase 2: Found {total_narratives} narratives with follow-up turns.")

    reconciled_logs_count = 0
    reconciled_narratives_count = 0

    for narrative in narratives_with_followups:
        follow_ups = list(narrative.follow_ups.all().order_by("created_at", "id"))
        logs = list(
            api_models.TokenUsageLog.objects.filter(narrative=narrative).order_by(
                "created_at", "token_log_id"
            )
        )

        if len(logs) <= 1:
            # Only 1 log exists (the initial story log), nothing to reclassify safely
            continue

        # Keep log[0] as initial story
        candidate_logs = [log for log in logs[1:] if log.followup_turn_id is None]
        if not candidate_logs:
            continue

        already_linked_turns = {
            log.followup_turn_id for log in logs if log.followup_turn_id is not None
        }
        unlinked_turns = [t for t in follow_ups if t.pk not in already_linked_turns]

        if not unlinked_turns:
            continue

        narrative_updated = False
        with transaction.atomic():
            for log, turn in zip(candidate_logs, unlinked_turns):
                print(
                    f"  [Narrative {narrative.pk}] Linking TokenLog {log.pk} "
                    f"-> FollowUpTurn {turn.pk} ('{turn.prompt[:30]}...')"
                )
                if not dry_run:
                    log.followup_turn = turn
                    log.generation_type = api_models.TokenUsageGenerationType.FOLLOW_UP
                    log.save(update_fields=["followup_turn", "generation_type"])
                reconciled_logs_count += 1
                narrative_updated = True

        if narrative_updated:
            reconciled_narratives_count += 1

    print("-" * 60)
    print(
        f"Completed: Reconciled {reconciled_logs_count} TokenUsageLog records "
        f"across {reconciled_narratives_count} narratives."
    )
    if dry_run:
        print("Dry run active. No database rows were modified.")
    print("=" * 60)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Reconcile unlinked TokenUsageLog records.")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Simulate reconciliation without saving changes to the database.",
    )
    args = parser.parse_args()
    reconcile_tokens(dry_run=args.dry_run)

