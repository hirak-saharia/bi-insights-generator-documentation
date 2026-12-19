# 05 — Data Flow

## 1. End-to-End Data Flow Diagram

```mermaid
flowchart LR
    subgraph Inputs ["External Inputs"]
        Q["User Prompt / Follow-Up Question"]
        Img["Uploaded Chart Image (JPEG/PNG/WebP)"]
    end

    subgraph Ephemeral ["Temporary / In-Memory Processing"]
        SafeQ["Sanitized Search Query\n(sanitize_search_query)"]
        FencedQ["Fenced Prompt\n(<UNTRUSTED_USER_QUERY>)"]
        OCRDict["OCR Snapshot Dict\n(symbol, timeframe, exchange, snapshot)"]
        L1[("L1 Dict Cache\nfin_news:SYMBOL:DATE")]
        FencedNews["Fenced Articles\n(<EXTERNAL_NEWS_DATA>)"]
        LLMOut["Remediated Markdown + Guardrail Metadata"]
    end

    subgraph External ["External Services"]
        GemOCR["Gemini OCR / Search Grounding"]
        YF["Yahoo Finance (yfinance)"]
        RSS["Google News RSS"]
        HTTPHead["Target Article HEAD/GET"]
    end

    subgraph Persistent ["Persistent Storage"]
        L2[("Django/Redis L2 Cache\nSerialized GroundedArticle[]")]
        VI[("VisualImage.context_snapshot\nJSONField")]
        Nar[("Narrative / FollowUpTurn\nprompt + story_text")]
    end

    subgraph Response ["Returned to Caller (UI)"]
        API["JSON Payload\n(story_text, cockpit_data, grounded_sources)"]
        UI["FinancialCockpit + SourceRadar"]
    end

    Img --> GemOCR --> OCRDict
    Q --> SafeQ --> GemOCR
    Q --> SafeQ --> YF
    Q --> SafeQ --> RSS
    GemOCR --> L1
    YF --> L1
    RSS --> L1
    L1 -->|verify_article_source| HTTPHead
    L1 --> L2
    L1 --> FencedNews
    Q --> FencedQ
    OCRDict --> FencedNews
    FencedQ --> LLMOut
    FencedNews --> LLMOut
    LLMOut --> Nar
    LLMOut --> VI
    Nar --> API
    VI --> API
    API --> UI
```

## 2. Data Lifecycle & Storage Classification

| Stage | Structure / Shape | Classification |
| :--- | :--- | :--- |
| **Input Validation (`serializer.py`)** | `normalized_prompt_text()` trims whitespace, caps length (`2000` for `prompt`, `500` for `follow_up_question`), blocks `<script`, `javascript:`, `onerror=`, `onload=`. `validate_uploaded_image()` checks MIME, Pillow `img.verify()`, pixel count (`16MP`), and dimensions (`4096x4096`). | Temporary validation |
| **OCR & Market Context (`ocr_service.py`, `market_service.py`, `comparison_service.py`)** | `ocr_data` (`symbol`, `exchange`, `timeframe`, `confidence`, `snapshot`); `market_data` (`price`, `change`, `range`, `liquidity`); `comparison_metrics` (`previous_close`, `open_price`, `current_price`, `day_low`, `day_high`, `volume_conviction`, `volume_ratio`, deltas). | Temporary in-memory; persisted inside `VisualImage.context_snapshot` |
| **External News Retrieval (`base.py`, `orchestrator.py`)** | `GroundedArticle` (`source_id`, `publisher`, `title`, `url`, `published_at`, `snippet`, `relevance_score`, `resolved_url`, `retrieved_at`, `verification_status`). | Sent/received from Google Search Grounding / yfinance / RSS / HTTP `HEAD`+`GET`; cached in L1 (`_l1_cache`, 15m TTL + 10m SWR) and L2 (`django_cache`) |
| **Prompt Payload (`prompt_engine.py`, `utils.py`)** | `system_instruction` (trusted policy) + `contents` containing `STRUCTURED DATA`, `<EXTERNAL_NEWS_DATA>`-fenced articles, `<UNTRUSTED_USER_QUERY>`-fenced user prompt, and PIL image(s). | Sent to Gemini API (`gemini-2.5-flash`) |
| **Database Persistence (`model.py`, `views.py`)** | `Narrative` (`prompt`, `story_text` with footer); `FollowUpTurn` (`visual`, `narrative`, `prompt`, `story_text` with footer); `VisualImage.context_snapshot` (`enrichment.context` for initial story + `follow_up_cockpit_by_turn[turn_id]` for follow-ups). | Persistent PostgreSQL/Django ORM |
| **API Output (`serializer.py`, `views.py`)** | `NarrativeSerializer`: `{..., cockpit_data: {symbol, asset_class, comparison_matrix, grounded_sources}}`; `GenerateFollowUpView` / `FollowUpTurnSerializer`: `{id, prompt, story_text, created_at, cockpit_data: {..., grounded_sources, guardrails}}`. | Returned to React frontend |

## 3. UI Rendering & Filtering (`FinancialCockpit.jsx`, `SourceRadar.jsx`)

1. `NarrativeDetail.jsx` passes `narratives` (and `turn` for each follow-up) into `<FinancialCockpit>`.
2. `FinancialCockpit.jsx` cleans markdown via `cleanStoryText(targetStoryText)`—extracting `Proactive Follow-Up Questions` into `<ProactiveChips>` while preserving the trailing `(Note: I cannot provide personalized buy/sell recommendations...` footer.
3. For initial stories, `FinancialCockpit` reads `narrative.cockpit_data.grounded_sources`; for follow-up turns, it reads `turn.cockpit_data.grounded_sources` (falling back for legacy turns only to parent sources matching `[Publisher]` tags in `turn.story_text`).
4. `rawSources` is filtered to objects with `http(s)` URLs that are not `google.com/search?q=`, and `SourceRadar.jsx` renders `"Verified Source ✓"` exclusively when `src.verification_status === "verified"`.
