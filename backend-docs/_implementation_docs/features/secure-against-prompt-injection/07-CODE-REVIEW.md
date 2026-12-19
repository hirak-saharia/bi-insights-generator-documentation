# 07 — Pre-Commit Code Review

## Summary Assessment
The core prompt-injection, search/cache poisoning, source URL verification, claim-support scoring, and follow-up card sync controls are functional and covered by 20 new unit tests (`14` in [test_prompt_injection_guard.py](file:///e:/add_recommender_v1/backend/api/services/tests/test_prompt_injection_guard.py), `6` in [test_faithfulness_scorer.py](file:///e:/add_recommender_v1/backend/api/services/tests/test_faithfulness_scorer.py)). Several **confirmed defects** and **potential risks** observed in the current code should be reviewed before or immediately after committing.

---

## Confirmed Defects

### 1. [Medium] `TrustBadge.jsx` Field-Name Mismatch Silently Displays 100% Fallback
- **File & Symbol:** [TrustBadge.jsx](file:///e:/add_recommender_v1/frontend/src/components/FinancialCockpit/TrustBadge.jsx#L15-L22) vs. [prompt_engine.py](file:///e:/add_recommender_v1/backend/api/services/prompt_engine.py#L462-L473) / [utils.py](file:///e:/add_recommender_v1/backend/utils.py#L345-L355)
- **Evidence:** `TrustBadge` destructures `reconciliation_score = 1.0`, `faithfulness_score = 1.0`, and `numeric_discrepancy_count = 0`, whereas the backend `guardrails` dictionary emits `numeric_accuracy_score` and `citation_faithfulness_score` (without `numeric_discrepancy_count`).
- **Potential Impact:** Even when `CitationFaithfulnessScorer` or `DeterministicNumericReconciler` scores below `1.0`, `TrustBadge` renders `100%` and `"Zero Numeric Hallucinations"`.
- **Recommended Correction:** Support both key names in `TrustBadge.jsx` (e.g., `guardrails.numeric_accuracy_score ?? guardrails.reconciliation_score ?? 1.0`) and emit `numeric_discrepancy_count: reconciliation.discrepancy_count` from backend serializers.

### 2. [Medium] `TemporalDeltaStrip.jsx` Hardcodes `"+0.00%"` & `FinancialCockpit.jsx` Matches Non-Date `"at 21"`
- **File & Symbol:** [TemporalDeltaStrip.jsx](file:///e:/add_recommender_v1/frontend/src/components/FinancialCockpit/TemporalDeltaStrip.jsx#L105-L108) and `extractTemporalComparison()` in [FinancialCockpit.jsx](file:///e:/add_recommender_v1/frontend/src/components/FinancialCockpit/FinancialCockpit.jsx#L209-L214)
- **Evidence:**
  - `TemporalDeltaStrip.jsx:106` renders `{current.change_pct ? formatSignedPct(current.change_pct) : "+0.00%"}` instead of using `net_shift_pct`, which caused `image-18.png` to display `+0.00% Current Shift` for `₹215.49 → ₹210.99`.
  - `FinancialCockpit.jsx:211` uses `/([A-Za-z]+\s+\d{1,2}...)/i`, which matched `"at 21"` from `"at 215.49"` (`THEN • AT 21` in `image-18.png`).
- **Potential Impact:** Misleading comparison label and `0.00%` delta on follow-up `TemporalDeltaStrip` cards.
- **Recommended Correction:** Restrict the date regex to month names (`Jan|Feb|...|December`) and use `net_shift_pct` in `TemporalDeltaStrip`'s center bridge badge.

### 3. [Medium] `enforce_output_guardrails` Strips Citations Before `CitationFaithfulnessScorer` Runs
- **File & Symbol:** `GroundedPromptEngine.generate_and_reconcile()` ([prompt_engine.py](file:///e:/add_recommender_v1/backend/api/services/prompt_engine.py#L377-L390)), `generate_story_enriched()` ([utils.py](file:///e:/add_recommender_v1/backend/utils.py#L330-L343)), and `get_follow_up_answer_with_visual_context()` ([utils.py](file:///e:/add_recommender_v1/backend/utils.py#L1805-L1821))
- **Evidence:** `PromptInjectionGuard.enforce_output_guardrails()` removes unmatched `[Publisher]` tags from `response_text` before `CitationFaithfulnessScorer.evaluate()` is called on the cleaned text.
- **Potential Impact:** Telemetry (`citation_faithfulness` / `unmatched_publishers`) records `1.0` / `[]` even when the raw LLM response hallucinated citations, masking upstream prompt drift in observability logs.
- **Recommended Correction:** Score `raw_response_text` (or pass `security_report.stripped_citations`) so telemetry captures attempted unmatched citations before cleanup.

### 4. [Medium] Pre-Existing Positional Argument Mismatch in Legacy `GenerateStoryView_v3`
- **File & Symbol:** `GenerateStoryView_v3.post()` ([views.py](file:///e:/add_recommender_v1/backend/views.py#L1552)) and `get_follow_up_answer_v3()` ([utils.py](file:///e:/add_recommender_v1/backend/utils.py#L1896))
- **Evidence:** `views.py:1552` calls `get_follow_up_answer_v3(original_prompt, original_story, follow_up_question)`, whereas `get_follow_up_answer_v3`'s signature is `(narrative_id, follow_up_question, original_story_text, user_id=None)`.
- **Potential Impact:** Calling the legacy follow-up path on `GenerateStoryView_v3` passes `original_prompt` as `narrative_id` and fails `Narrative.objects.get`.
- **Recommended Correction:** Deprecate/remove the legacy branch or align the call signature.

### 5. [Low] Pre-Existing Failures in Untouched Service Unit Tests
- **Files:** `test_intent_router.py:90` / `test_follow_up_grounding.py:73` (`"Why Silver is up today..."` returns `DESCRIPTIVE` because `"why is"` not `"why "` is in `CAUSAL_KEYWORDS`), and `test_orchestrator.py:133` (`MockFinancialDataProvider` sets `_is_healthy = False` on `should_raise=True`, causing call 2 to be skipped before circuit breaker trips).
- **Recommended Correction:** Review and align those test fixtures/keywords before enabling CI enforcement.

---

## Potential Risks & Technical Debt

### 6. [Medium] Unprotected Read-Modify-Write on `VisualImage.context_snapshot`
- **File & Symbol:** `GenerateFollowUpView.post()` ([views.py](file:///e:/add_recommender_v1/backend/views.py#L2178-L2204))
- **Evidence:** `snapshot_row.context_snapshot` is read, mutated (`follow_up_cockpit_by_turn[turn_id] = turn_cockpit`), and saved without `transaction.atomic()` or `select_for_update()`.
- **Potential Impact:** Concurrent follow-ups on the same visual can drop one turn's persisted `cockpit_data`, and unbounded follow-up turns grow the `VisualImage` JSON payload over time.
- **Recommended Correction:** Wrap the snapshot update in `transaction.atomic()` + `select_for_update()` (or store `cockpit_data` on `FollowUpTurn` directly in a future migration).

### 7. [Medium] Non-Catalyst Single-Call Branch Lacks Market/News Context for Remediation
- **File & Symbol:** `GenerateStoryView_v2.post()` ([views.py](file:///e:/add_recommender_v1/backend/views.py#L1347-L1354)) and `generate_story_with_ocr_extraction_single_call()` ([utils.py](file:///e:/add_recommender_v1/backend/utils.py#L485-L490))
- **Evidence:** When `is_catalyst_comparison` is `False`, `generate_story_with_ocr_extraction_single_call` runs `enforce_output_guardrails(..., force_footer=True)` with `context=None`, before `market_data` and `comparison_context` are fetched at lines `1365-1380`.
- **Potential Impact:** If a benign-looking prompt hides a novel override in that branch and triggers deterministic remediation, `_build_safe_remediated_response` falls back to generic chart observation text without price metrics.
- **Recommended Correction:** Keep catalyst/financial intent routing broad (as today) or pass `ocr_data` + `market_data` if remediation triggers.

### 8. [Low] Synchronous URL Verification Latency & Unbounded L1 Cache
- **Files:** `verify_article_source()` ([base.py](file:///e:/add_recommender_v1/backend/api/services/providers/base.py#L140-L195)), `DataOrchestrator._l1_cache` ([orchestrator.py](file:///e:/add_recommender_v1/backend/api/services/providers/orchestrator.py#L110-L190))
- **Evidence:** Each uncached provider call waits up to `1.5s` (`HEAD`) + `1.5s` (`GET` fallback) in `ThreadPoolExecutor`, and `_l1_cache` is an unlocked process-local dict without max-size eviction.
- **Potential Impact:** Slow/blocking publishers can add ~1.5–3s to cold-cache requests; long-lived workers accumulate daily keys until restart.

### 9. [Low] Missing Django View/Serializer Integration Tests & Runtime Verification
- **Evidence:** [views.py](file:///e:/add_recommender_v1/backend/views.py) and [serializer.py](file:///e:/add_recommender_v1/backend/serializer.py) were syntax-checked (`py_compile`) and manually tested via UI screenshots (`test_result.md`, `test_result_2.md`, `test_result_3.md`, `test_result_5.md`), but have no automated Django `APITestCase` suite executing `GenerateStoryView_v2`, `FollowUpGenerateView`, `NarrativeSerializer`, or `FollowUpTurnSerializer` against a test database (host Python lacks Django/pytest).
- **Recommended Correction:** Run `python manage.py test` inside the Docker backend container and add DRF tests for `GenerateStoryView_v2`, `GenerateFollowUpView`, and both serializers.

### 10. [Low] Pre-Existing ESLint Errors in `FinancialCockpit.jsx`
- **File:** [FinancialCockpit.jsx](file:///e:/add_recommender_v1/frontend/src/components/FinancialCockpit/FinancialCockpit.jsx)
- **Evidence:** `npx eslint` reported 6 pre-existing errors (`react-refresh/only-export-components` on `cleanStoryText`/`extractFromStoryText`, plus `no-useless-escape` in regexes); `SourceRadar.jsx` had `0` errors and `vite build` succeeded.
