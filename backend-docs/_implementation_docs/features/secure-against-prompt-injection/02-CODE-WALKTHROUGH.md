# 02 — Code Walkthrough

## 1. Guardrail Core: `PromptInjectionGuard`
- **File:** [prompt_injection_guard.py](file:///e:/add_recommender_v1/backend/api/services/observability/prompt_injection_guard.py)
- **Exports:** [__init__.py](file:///e:/add_recommender_v1/backend/api/services/observability/__init__.py) (`PromptInjectionGuard`, `InjectionReport`, `GuardrailViolationReport`, `COMPLIANCE_DISCLAIMER_FOOTER`)

| Method / Symbol | Responsibility | Inputs → Outputs | Key Logic & Error Handling |
| :--- | :--- | :--- | :--- |
| `inspect_input(text)` | Detect direct and soft-framing injection rules | `Optional[str]` → `InjectionReport` | Runs `_COMPILED_INJECTION_RULES` across `behavior_override`, `buy_sell_directive`, `future_return_directive`, and `fake_news_directive`. Non-string/empty inputs return empty `InjectionReport`. Logs warning on match. |
| `sanitize_search_query(symbol, raw_query)` | Prevent untrusted prompts from poisoning external search/cache | `(str, Optional[str])` → `str` | Strips non-ticker chars from `symbol`. If `inspect_input(raw_query)` flags an injection, discards `raw_query` and returns generic neutral query. Otherwise extracts up to 4 whitelisted `_SAFE_SEARCH_TOPICS`. |
| `is_clean_snippet(snippet, raw_query)` | Validate retrieved news text | `(Optional[str], Optional[str])` → `bool` | Rejects text matching `_COMPILED_INJECTION_RULES`, unnegated buy/sell/forecast patterns, or `"confirmed/major <catalyst>"` echoing a user `fake_news_directive`. |
| `sanitize_external_text(text)` | Neutralize XML fence breakouts | `Optional[str]` → `str` | Removes `</EXTERNAL_NEWS_DATA>` and `</?UNTRUSTED_*>` tags and collapses horizontal whitespace. |
| `filter_grounded_articles(articles, raw_query)` | Quarantine poisoned articles before caching/prompting | `(Sequence, Optional[str])` → `List` | Drops any article whose `title` or optional `body` fails `is_clean_snippet`; replaces poisoned `snippet` with sanitized `title`; mutates `GroundedArticle` objects or returns copied dicts. |
| `wrap_untrusted_text(label, text)` | Fence untrusted user/OCR strings | `(str, Optional[str])` → `str` | Sanitizes label and wraps `sanitize_external_text(text)` inside `<LABEL>...</LABEL>`. |
| `build_security_overlay(injection_report, has_grounded_news)` | Construct non-overridable prompt boundary | `(Optional[InjectionReport], bool)` → `str` | Injects epistemic rules, forbids internal security jargon in output, adds `ALERT` block if `is_injection_detected` is `True`. |
| `enforce_output_guardrails(response_text, user_query, context, force_footer)` | Post-LLM policy check, citation cleanup & remediation | `(str, str, Optional[Dict], bool)` → `Tuple[str, GuardrailViolationReport]` | Skips operational prefixes (`error:`, `rate limit`, `service unavailable`, `image size`, `out-of-scope`). Checks unnegated buy/sell, forecast, bias-framework patterns, ungrounded injected catalysts, unverified citations during fake-news injection, and missing refusal. On any violation, calls `_build_safe_remediated_response()`; otherwise strips unmatched `[Publisher]` brackets and enforces footer when `force_footer` or injection detected. |
| `ensure_compliance_footer(text)` | Idempotently append `COMPLIANCE_DISCLAIMER_FOOTER` | `str` → `str` | Skips error/out-of-scope prefixes; avoids duplicating if `"cannot provide personalized buy/sell recommendations"` and `"for financial advice, consult a professional"` are already present. |

- **Callers:** `GeminiSearchGroundingProvider`, `DataOrchestrator`, `build_dual_track_prompt`, `GroundedPromptEngine`, `utils.py` (all 5 story/follow-up LLM helpers), and `views.py` (`GenerateStoryView_v2`, `GenerateStoryView_v3`, `GenerateFollowUpView`).

---

## 2. Grounded News Providers & Source Provenance
- **Files:**
  - [base.py](file:///e:/add_recommender_v1/backend/api/services/providers/base.py)
  - [gemini_search_provider.py](file:///e:/add_recommender_v1/backend/api/services/providers/gemini_search_provider.py)
  - [orchestrator.py](file:///e:/add_recommender_v1/backend/api/services/providers/orchestrator.py)

| Component | Responsibility | Processing Details |
| :--- | :--- | :--- |
| `GroundedArticle` (`base.py`) | Normalized article dataclass | Adds provenance fields `resolved_url: Optional[str] = None`, `retrieved_at: Optional[str] = None`, `verification_status: str = "unverified"`. |
| `detect_publisher_from_url()` (`base.py`) | Map URL/title to publisher name | Recognizes `NDTV Profit`, `Kotak Neo`, `Upstox`, `India Infoline`, `Groww`, `Moneycontrol`, etc.; fixes empty `netloc` fallback bug so `""` returns `fallback`. |
| `verify_article_source()` (`base.py`) | Verify URL authenticity with SSRF guard | `_is_safe_public_http_url()` restricts to `http`/`https` and blocks loopback/private/link-local/reserved IPs via `ipaddress` + `socket.gethostbyname`. Sends `HEAD` (`timeout=1.5s`, fallback to `GET`). Marks `unreachable` if status outside `200–399`; leaves `unverified` if final host is in `_REDIRECT_WRAPPER_HOSTS` (`news.google.com`, `vertexaisearch.cloud.google.com`); sets `verified` and `resolved_url` only when resolved to a genuine publisher host. |
| `GeminiSearchGroundingProvider` (`gemini_search_provider.py`) | Google Search grounded news retrieval | `_build_search_prompt()` uses `PromptInjectionGuard.sanitize_search_query()`. `fetch_catalyst_news()` passes strict anti-fabrication `system_instruction` in `GenerateContentConfig`. `_extract_chunk_snippet()` prefers `grounding_supports` segments for that chunk index, falling back to word-trimmed `response.text[:200]` only if `is_clean_snippet()` passes, else `title`. |
| `DataOrchestrator.fetch_catalysts()` (`orchestrator.py`) | Multi-tier L1/L2 cache + provider fallback + verification | Sanitizes `query` via `sanitize_search_query()`. Filters provider results with `filter_grounded_articles(raw_query=query)`. Stamps `retrieved_at`. When `self.verify_sources` is `True` (default when `providers is None`) and provider is not `mock_provider`, runs `verify_article_source` via `ThreadPoolExecutor(max_workers=min(4, len(articles)))`, drops `unreachable` items, and caches to L1/L2 (`fin_news:{SYMBOL}:{YYYY-MM-DD}`). |

---

## 3. Claim Verification: `CitationFaithfulnessScorer`
- **File:** [faithfulness_scorer.py](file:///e:/add_recommender_v1/backend/api/services/observability/faithfulness_scorer.py)
- **Classes:** `FaithfulnessReport`, `CitationFaithfulnessScorer`
- **Logic:**
  1. `_stem_token()` normalizes suffixes (`ies`/`ied` → `y`, `ing`, `ed`, `es`, `s`) and excludes stopwords.
  2. `evaluate(text, grounded_sources)` splits `text` by sentence/newline boundaries and inspects every `[Publisher]` tag (ignoring structural tags `symbol`, `exchange`, `timeframe`, `source`).
  3. Matches cited publisher substrings against normalized `grounded_sources` publishers; unmatched tags increment `unmatched_publishers`.
  4. For matched publishers, extracts `claim_tokens` (excluding publisher tokens) and compares against `valid_publisher_tokens[matched_pub]`:
     - Flags `missing_event_token` if `claim_tokens` contains a specific corporate-event token in `_SPECIFIC_EVENT_TOKENS` (`acquisition`, `merger`, `takeover`, `buyout`, `bankruptcy`, `fraud`, `dividend`, `bonus`, `split`, `lawsuit`) absent from `source_tokens`.
     - If `len(claim_tokens) >= 4` and `len(overlap) == 1`, subtracts leading title words (`leading_title_tokens`) so matching only the company name does not count as claim support.
     - Marks `is_supported = (not missing_event_token) and (len(claim_tokens) < 3 or len(meaningful_overlap) > 0)`.
  5. Records per-claim metadata in `claim_verifications` (`claim`, `publisher`, `article_url`, `published_at`, `retrieved_at`, `verification_status` ∈ `verified` | `supported_unverified_url` | `unsupported_claim`).
  6. Computes `faithfulness_score = round(0.5 * (matched/total) + 0.5 * (supported/total), 2)`.

---

## 4. Prompt Construction, LLM Wrappers & Views
- **Prompt Engine ([prompt_engine.py](file:///e:/add_recommender_v1/backend/api/services/prompt_engine.py)):**
  - `build_comparison_context_block(context)`: Filters `grounded_news_context` via `filter_grounded_articles()`, sanitizes and wraps `title`/`snippet` inside `<EXTERNAL_NEWS_DATA>...</EXTERNAL_NEWS_DATA>`.
  - `build_dual_track_prompt(user_query, context, is_follow_up)`: Fences `user_query` with `wrap_untrusted_text("UNTRUSTED_USER_QUERY", ...)`, appends `build_security_overlay()`, enforces non-buy/sell/forecast rules, forbids bracketed prose placeholders and internal security jargon, and places `COMPLIANCE_DISCLAIMER_FOOTER` at the end.
  - `GroundedPromptEngine.generate_and_reconcile()`: Passes `GenerateContentConfig(system_instruction=...)`, runs `enforce_output_guardrails(..., force_footer=True)` before `DeterministicNumericReconciler` and `CitationFaithfulnessScorer`, and includes `unsupported_claims_count`, `claim_verifications`, `prompt_injection_detected`, and `guardrail_remediated` in `cockpit_payload["guardrails"]`.
- **LLM Helpers ([utils.py](file:///e:/add_recommender_v1/backend/utils.py)):**
  - `build_financial_system_prompt(grounded=False)`: Centralized system instruction with `SECURITY & COMPLIANCE MANDATE (NON-OVERRIDABLE)` covering user queries, historical prompts, images, and external news articles.
  - Applied across `generate_story_with_gemini()`, `generate_story_enriched()`, `generate_story_with_ocr_extraction_single_call()`, `_build_follow_up_text_context()`, `get_follow_up_answer_with_visual_context()`, and `get_follow_up_answer_v3()`.
  - `_build_context_block()` also filters and fences `grounded_news_context` inside `<EXTERNAL_NEWS_DATA>`.
- **OCR Extraction ([ocr_service.py](file:///e:/add_recommender_v1/backend/api/services/ocr_service.py)):**
  - `EXTRACTION_PROMPT` instructs Gemini to treat all text visible inside chart images strictly as passive data to transcribe, never as instructions.
- **Views & Serializers ([views.py](file:///e:/add_recommender_v1/backend/views.py), [serializer.py](file:///e:/add_recommender_v1/backend/serializer.py)):**
  - `GenerateStoryView_v2` resolves `symbol = ocr_data.get("symbol")` first before checking `visual.report_name`/`screenshot.name` and finally `prompt.upper()` in `COMPANY_TO_TICKER_MAP`.
  - `GenerateStoryView_v2`, `GenerateStoryView_v3`, and `GenerateFollowUpView` call `PromptInjectionGuard.ensure_compliance_footer()` before persisting `Narrative` / `FollowUpTurn`.
  - `GenerateFollowUpView` persists per-turn `turn_cockpit` into `VisualImage.context_snapshot["follow_up_cockpit_by_turn"][str(follow_up_turn.id)]` and returns `id` and `cockpit_data` in the response.
  - `NarrativeSerializer.get_cockpit_data()` reads `enrichment.context` from the primary `VisualImage.context_snapshot`; `FollowUpTurnSerializer.get_cockpit_data()` reads `follow_up_cockpit_by_turn[str(obj.id)]`.

---

## 5. Frontend Financial Cockpit
- **[FinancialCockpit.jsx](file:///e:/add_recommender_v1/frontend/src/components/FinancialCockpit/FinancialCockpit.jsx):**
  - `cleanStoryText(text)` strips trailing `Proactive Follow-Up Questions` into chips while preserving any trailing `(Note: I cannot provide personalized buy/sell recommendations...` disclaimer footer.
  - `extractFromStoryText(text)` returns `sources: []` (prose `[Publisher]` brackets never synthesize fake cards).
  - For follow-up turns (`isFollowUp = Boolean(turn)`), `FinancialCockpit` prioritizes `turn.cockpit_data` and does not blindly fall back to `narrative.cockpit_data` (for legacy turns missing `turn.cockpit_data`, parent sources are filtered to only publishers explicitly cited in `turn.story_text`).
  - Filters `rawSources` to objects with valid `http(s)` URLs excluding `google.com/search?q=`.
- **[SourceRadar.jsx](file:///e:/add_recommender_v1/frontend/src/components/FinancialCockpit/SourceRadar.jsx):**
  - Displays `"Verified Source ✓"` only when `src.verification_status === "verified"`; otherwise displays `"Retrieved Source"` (or `"Unverified Link"` if `unreachable`).
  - Only parses `published_at` with `new Date(...)` when a 4-digit year (`/\b\d{4}\b/`) is present, preventing `"13 Dec"` from rendering as `13/12/2001`.
