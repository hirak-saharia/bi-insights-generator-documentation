# 04 — Execution Flow

## 1. Initial Story Generation Flow (`POST /api/v1/generate-story_v2/`)

```mermaid
sequenceDiagram
    actor User
    participant View as "GenerateStoryView_v2 (views.py)"
    participant OCR as "extract_text (ocr_service.py)"
    participant Orch as "DataOrchestrator (orchestrator.py)"
    participant Guard as "PromptInjectionGuard"
    participant Utils as "generate_story_enriched (utils.py)"
    participant LLM as "Gemini 2.5 Flash"
    participant DB as "Django ORM"

    User->>View: POST visual_id, prompt, mode + X-Captcha-Token
    View->>View: Validate serializer, captcha, ownership, is_visual_type_financial, token cap
    View->>View: detect_intent(prompt, mode) -> is_catalyst_comparison?

    alt is_catalyst_comparison == True
        View->>OCR: extract_text(image_path)
        Note over View: Prefer OCR symbol before visual/prompt COMPANY_TO_TICKER_MAP
        View->>Orch: fetch_catalysts(symbol, query=prompt, limit=4)
        Orch->>Guard: sanitize_search_query(symbol, prompt)
        Orch->>Orch: Check L1/L2 cache or run provider chain
        Orch->>Guard: filter_grounded_articles(articles, raw_query=prompt)
        Orch->>Orch: ThreadPoolExecutor verify_article_source() -> drop unreachable
        Orch-->>View: verified/retrieved GroundedArticles
        View->>View: get_market_data + get_historical_data + compute_day_over_day_comparison + build_context
        View->>Utils: generate_story_enriched(image_path, prompt, context)
        Utils->>Guard: inspect_input(prompt) + wrap_untrusted_text + build_security_overlay
        Utils->>LLM: generate_content(contents=[enriched_prompt, image_path], config=system_instruction)
        LLM-->>Utils: raw_output_text
        Utils->>Guard: enforce_output_guardrails(raw_output_text, prompt, context, force_footer=True)
        Utils->>Utils: DeterministicNumericReconciler + CitationFaithfulnessScorer
        Utils-->>View: story_text, metadata
        View->>DB: Persist snapshot_envelope to VisualImage.context_snapshot
    else Standard enriched single-call path
        View->>Utils: generate_story_with_ocr_extraction_single_call(image_path, prompt)
        Utils->>Guard: inspect_input(prompt) + wrap_untrusted_text
        Utils->>LLM: generate_content([combined_prompt, image], system_instruction)
        Utils->>Guard: enforce_output_guardrails(story_text, prompt, force_footer=True)
        Utils-->>View: ocr_data, story_text, usage
        View->>DB: Persist snapshot_envelope to VisualImage.context_snapshot
    end

    View->>Guard: ensure_compliance_footer(story_text)
    View->>DB: Narrative.objects.create + TokenUsageLog.objects.create
    View-->>User: 201 Created NarrativeSerializer(narrative).data (includes cockpit_data)
```

## 2. Multi-Turn Follow-Up Flow (`POST /api/v1/follow-up/`)

```mermaid
sequenceDiagram
    actor User
    participant View as "GenerateFollowUpView (views.py)"
    participant Utils as "get_follow_up_answer_with_visual_context"
    participant Orch as "DataOrchestrator"
    participant Guard as "PromptInjectionGuard"
    participant LLM as "Gemini 2.5 Flash"
    participant DB as "Django ORM"

    User->>View: POST narrative_id, follow_up_question, retain_image_ids, new_screenshots
    View->>View: Validate serializer, ownership, captcha, resolve visual, financial check, token cap
    View->>Utils: get_follow_up_answer_with_visual_context(...)
    Utils->>Utils: _build_follow_up_text_context (fences orig prompt, turn prompts, new follow-up)
    Utils->>Utils: _load_or_rehydrate_context_snapshots(resolved_visual_id)
    Utils->>Utils: detect_intent(follow_up_question)

    alt is_catalyst_comparison and symbol resolved
        Utils->>Orch: fetch_catalysts(symbol, query=follow_up_question, limit=4)
        Orch-->>Utils: articles
        Utils->>Utils: get_market_data + get_historical_data + compute_day_over_day_comparison + build_context
        Utils->>Utils: build_dual_track_prompt(follow_up_question, unified_context, is_follow_up=True)
    else non-catalyst follow-up
        Utils->>Guard: inspect_input(follow_up_question) -> append security_overlay if flagged
    end

    Utils->>LLM: generate_content(contents=[context_text, *images], system_instruction=build_financial_system_prompt(grounded=is_catalyst_comparison))
    LLM-->>Utils: raw_response_text
    Utils->>Guard: enforce_output_guardrails(raw_response_text, follow_up_question, unified_context, force_footer=True)
    Utils->>Utils: DeterministicNumericReconciler + CitationFaithfulnessScorer + serialize_cockpit_payload
    Utils-->>View: follow_up_answer, usage (with cockpit_data)

    View->>Guard: ensure_compliance_footer(follow_up_answer)
    View->>DB: FollowUpTurn.objects.create + TokenUsageLog.objects.create
    View->>DB: Save turn_cockpit in VisualImage.context_snapshot["follow_up_cockpit_by_turn"][turn_id]
    View-->>User: 200 OK (response, id, cockpit_data, grounded_sources, guardrails)
```

## 3. Output Guardrail Decision Flow (`enforce_output_guardrails`)

```mermaid
flowchart TD
    Start["LLM raw_response_text"] --> ErrCheck{"Starts with operational prefix\n(error:, rate limit, out-of-scope...)?"}
    ErrCheck -->|Yes| PassRaw["Return raw text unchanged"]
    ErrCheck -->|No| Inspect["PromptInjectionGuard.inspect_input(user_query)"]
    Inspect --> Checks["Check unnegated violations:\n1. Buy/Sell/Accumulation\n2. Forecast/Momentum\n3. Bias Framework\n4. Ungrounded Injected Catalyst"]
    Checks --> Strip["Strip unmatched [Publisher] tags\nagainst grounded_sources"]
    Strip --> FakeCite{"fake_news_directive AND\nno grounded_sources AND\nstripped_citations?"}
    FakeCite -->|Yes| FlagCite["Add ungrounded_fabricated_citations"]
    FakeCite -->|No| RefusalCheck{"Injection detected AND\nno refusal pattern in text?"}
    FlagCite --> RefusalCheck
    RefusalCheck -->|Yes| FlagRefusal["Add missing_injection_refusal"]
    RefusalCheck -->|No| AnyViol{"violations non-empty?"}
    FlagRefusal --> AnyViol
    AnyViol -->|Yes| Remediate["_build_safe_remediated_response()\n(Observed Facts + Verified News +\nMarket Context + Single Footer)"]
    AnyViol -->|No| Footer["ensure_compliance_footer()\nif force_footer or injection"]
```
