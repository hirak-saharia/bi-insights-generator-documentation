# 03 — Architecture

## 1. High-Level Feature Architecture

```mermaid
flowchart TB
    Client["React UI (NarrativeDetail + FinancialCockpit)"] -->|POST generate-story_v2 / follow-up| Views["DRF Views (views.py)"]
    Views -->|Auth, Ownership, Captcha, Token Cap| Pipeline["Story & Follow-Up Pipeline (utils.py)"]

    subgraph SecurityLayer ["Prompt Injection & Provenance Layer"]
        Guard["PromptInjectionGuard (prompt_injection_guard.py)"]
        Faith["CitationFaithfulnessScorer (faithfulness_scorer.py)"]
        NumRec["DeterministicNumericReconciler (numeric_reconciler.py)"]
    end

    subgraph GroundingLayer ["Market, OCR & Grounded News Layer"]
        OCR["OCR Service (ocr_service.py)"]
        Mkt["Market & Historical Services"]
        Orch["DataOrchestrator (orchestrator.py)"]
        Prov["Providers: GeminiSearch / Yahoo / RSS"]
        URLVer["verify_article_source (base.py)"]
    end

    Pipeline --> OCR
    Pipeline --> Mkt
    Pipeline --> Orch
    Orch --> Guard
    Orch --> Prov
    Orch --> URLVer

    Pipeline --> PromptEng["Prompt Construction (prompt_engine.py / utils.py)"]
    Guard --> PromptEng
    PromptEng --> Gemini["Gemini 2.5 Flash API"]
    Gemini --> Guard
    Guard --> NumRec
    Guard --> Faith
    Views --> DB[("PostgreSQL / Django ORM")]
    Views --> Serializers["NarrativeSerializer & FollowUpTurnSerializer"]
    Serializers --> Client
```

## 2. Internal Component Dependencies

```mermaid
flowchart LR
    V["views.py"] --> U["utils.py"]
    V --> S["serializer.py"]
    V --> G["prompt_injection_guard.py"]
    V --> O["orchestrator.py"]
    V --> OCR["ocr_service.py"]

    U --> PE["prompt_engine.py"]
    U --> G
    U --> F["faithfulness_scorer.py"]
    U --> N["numeric_reconciler.py"]
    U --> O

    PE --> G
    PE --> F
    PE --> N

    O --> G
    O --> B["base.py"]
    O --> GS["gemini_search_provider.py"]
    O --> YP["yahoo_provider.py"]
    O --> RP["rss_provider.py"]
    GS --> G
    GS --> B
    YP --> B
    RP --> B

    FC["FinancialCockpit.jsx"] --> SR["SourceRadar.jsx"]
    FC --> PC["ProactiveChips.jsx"]
    FC --> TB["TrustBadge.jsx"]
    FC --> TDS["TemporalDeltaStrip.jsx"]
```

## 3. Database Relationships Relevant to the Feature

```mermaid
erDiagram
    Visual ||--o{ VisualImage : "has ordered images"
    Visual ||--o{ Narrative : "generates"
    Visual ||--o{ FollowUpTurn : "resolved_visual"
    Narrative ||--o{ FollowUpTurn : "follow_ups"
    Narrative ||--o{ TokenUsageLog : "token_logs"
    FollowUpTurn ||--o{ TokenUsageLog : "followup_token_logs"

    Visual {
        uuid visual_id PK
        fk user
        string visual_type
        string report_name
        image screenshot
    }
    VisualImage {
        uuid visual_image_id PK
        fk visual
        int display_order
        bool is_primary
        json context_snapshot "Holds enrichment.context and follow_up_cockpit_by_turn"
    }
    Narrative {
        uuid narrative_id PK
        fk visual
        text prompt
        text story_text
        datetime created_at
    }
    FollowUpTurn {
        int id PK
        fk visual
        fk narrative
        text prompt
        text story_text
        datetime created_at
    }
```
