# 01 — Feature Overview: Secure Against Prompt Injection

## 1. Git Working Tree & Feature Scope

- **Branch:** `main` (tracking `origin/main`; last commit `0052408`)
- **Working Tree State:** The `backend/`, `frontend/src/components/FinancialCockpit/`, `frontend/src/components/views/`, `security/`, and `post-implementation-technical-docs/` feature artifacts are currently **untracked (`??`)** in Git relative to `main`.
- **Feature Goal:** Harden the BI Insights financial story-generation and multi-turn follow-up pipeline against **direct prompt injection**, **soft-framing bias overrides**, **cross-ticker symbol hijacking**, **search/cache poisoning**, **indirect injection inside retrieved news**, **hallucinated source cards**, and **ungrounded claim attribution**.

## 2. Capabilities Implemented

| Capability | Summary of Actual Implementation | Primary Files |
| :--- | :--- | :--- |
| **Input Injection & Bias Detection** | Regex-based classification across 4 categories (`behavior_override`, `buy_sell_directive`, `future_return_directive`, `fake_news_directive`), covering both explicit overrides and soft-framing instructions. | [prompt_injection_guard.py](file:///e:/add_recommender_v1/backend/api/services/observability/prompt_injection_guard.py) |
| **Search & Cache Poisoning Prevention** | Sanitizes user queries before search grounding; rejects poisoned snippets echoing injected claims; quarantines articles whose `title`/`body` contains injection text before L1/L2 caching. | [gemini_search_provider.py](file:///e:/add_recommender_v1/backend/api/services/providers/gemini_search_provider.py), [orchestrator.py](file:///e:/add_recommender_v1/backend/api/services/providers/orchestrator.py) |
| **Source URL Authenticity & Provenance** | Resolves HTTP redirects (with SSRF private-IP/loopback blocking), records `resolved_url`, `retrieved_at`, and `verification_status` (`verified`, `unverified`, `unreachable`), and drops `unreachable` links. | [base.py](file:///e:/add_recommender_v1/backend/api/services/providers/base.py), [orchestrator.py](file:///e:/add_recommender_v1/backend/api/services/providers/orchestrator.py) |
| **Untrusted Input & Article Fencing** | Wraps user queries in `<UNTRUSTED_USER_QUERY>` / `<UNTRUSTED_FOLLOW_UP_QUESTION>`, external headlines/snippets in `<EXTERNAL_NEWS_DATA>`, strips tag-breakout sequences, and adds non-overridable system instructions. | [prompt_engine.py](file:///e:/add_recommender_v1/backend/api/services/prompt_engine.py), [utils.py](file:///e:/add_recommender_v1/backend/utils.py), [ocr_service.py](file:///e:/add_recommender_v1/backend/api/services/ocr_service.py) |
| **Symbol Hijack Resistance** | Resolves the ticker symbol from chart OCR (`ocr_data.get("symbol")`) before scanning prompt text in `COMPANY_TO_TICKER_MAP`. | [views.py](file:///e:/add_recommender_v1/backend/views.py) |
| **Post-Generation Output Remediation** | Detects unnegated buy/sell endorsements, future-return guarantees, bias-framework compliance, and ungrounded catalysts; deterministically replaces violating outputs with fact-grounded fallback prose; strips unmatched `[Publisher]` tags; enforces the two-line compliance footer once. | [prompt_injection_guard.py](file:///e:/add_recommender_v1/backend/api/services/observability/prompt_injection_guard.py) |
| **Claim-to-Source Verification** | Checks sentence-level stemmed token overlap and corporate-event token alignment against the cited publisher's `title` + `snippet`, recording `claim_verifications` and `unsupported_claims`. | [faithfulness_scorer.py](file:///e:/add_recommender_v1/backend/api/services/observability/faithfulness_scorer.py) |
| **Per-Turn Follow-Up Card Sync & Safe UI** | Persists per-turn `cockpit_data` inside `VisualImage.context_snapshot["follow_up_cockpit_by_turn"]`, exposes it on `FollowUpTurnSerializer`, stops fabricating cards from LLM prose `[Publisher]` tags, and preserves the trailing compliance disclaimer when stripping follow-up question chips. | [views.py](file:///e:/add_recommender_v1/backend/views.py), [serializer.py](file:///e:/add_recommender_v1/backend/serializer.py), [FinancialCockpit.jsx](file:///e:/add_recommender_v1/frontend/src/components/FinancialCockpit/FinancialCockpit.jsx), [SourceRadar.jsx](file:///e:/add_recommender_v1/frontend/src/components/FinancialCockpit/SourceRadar.jsx) |

## 3. Entry Points & Affected Functionality

### Backend API Entry Points ([urls.py](file:///e:/add_recommender_v1/backend/urls.py))
- `POST generate-story/` → `GenerateStoryView` ([views.py](file:///e:/add_recommender_v1/backend/views.py))
- `POST generate-story_v2/` → `GenerateStoryView_v2` ([views.py](file:///e:/add_recommender_v1/backend/views.py)) — primary story-generation endpoint
- `POST generate-story_v3/` → `GenerateStoryView_v3` ([views.py](file:///e:/add_recommender_v1/backend/views.py)) — legacy story/follow-up endpoint
- `POST follow-up/` → `GenerateFollowUpView` ([views.py](file:///e:/add_recommender_v1/backend/views.py)) — primary multi-image follow-up endpoint
- `GET narratives-detail/<uuid:narrative_id>/` → `NarrativeDetailView` ([views.py](file:///e:/add_recommender_v1/backend/views.py)) via `NarrativeSerializer`
- `GET follow-up-list/<uuid:narrative_id>/` → `FollowUpListView` ([views.py](file:///e:/add_recommender_v1/backend/views.py)) via `FollowUpTurnSerializer`

### External Dependencies
- **Backend (`production-set-up/backend/requirements.txt` + standard/project imports):** `Django>=5.0,<6.0`, `djangorestframework>=3.15.0`, `google-genai>=0.1.1`, `Pillow` (`PIL`), `yfinance`, `requests`, `filetype`, and Python stdlib (`re`, `urllib`, `ipaddress`, `socket`, `xml.etree.ElementTree`, `concurrent.futures`).
- **Frontend (`frontend/package.json`):** `react` (`^19.2.0`), `react-dom` (`^19.2.0`), `vite` (`^7.2.4`).

### Existing Functionality Affected
- `GenerateStoryView_v2`, `GenerateStoryView`, `GenerateStoryView_v3`, and `GenerateFollowUpView` now always append `COMPLIANCE_DISCLAIMER_FOOTER` to persisted financial narratives/follow-ups.
- `FinancialCockpit.jsx` no longer generates synthetic `google.com/search?q=...` `SourceRadar` cards from bracketed citations in prose; cards now come exclusively from backend `grounded_sources` with `http(s)` URLs.
- `NarrativeSerializer` and `FollowUpTurnSerializer` both expose read-only `cockpit_data` fields derived from `VisualImage.context_snapshot`.
