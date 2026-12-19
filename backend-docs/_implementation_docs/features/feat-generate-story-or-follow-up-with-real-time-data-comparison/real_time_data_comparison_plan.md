# Feature Architecture & Implementation Plan
## `feat/generate-story-or-follow-up-with-real-time-data-comparison`

---

## 1. Executive Summary & Design Vision

### 1.1 The Problem Being Solved (Screenshot 1 Analysis)
* **User Query:** *"Why Silver is up today compared to yesterday trading"*
* **Current Behavior:** The model inspects only static image OCR (`213.57 INR`, `+3.00%`), fails to find real-world catalysts, and apologizes:
  > *"While the chart clearly shows that the stock is up by 3.00% today, the specific underlying reasons why it has risen (...) are not discernible from the provided image. My analysis is limited to the visual and numerical data presented in the charts."*
* **Root Cause:** Total isolation from real-time financial news and macroeconomic feeds, coupled with a lack of period-over-period delta analytics (previous close vs open gap vs intraday volume).

### 1.2 The User-Approved Vision (Screenshot 2 Benchmark + Custom UX)
Rather than a generic Google Gemini clone, we are implementing a **Dual-Perspective Financial Cockpit**:
1. **Hybrid Grounding Engine:** Leverages Gemini Search Grounding combined with Yahoo Finance API & RSS news feeds (targeting **Groww, Angel One, Moneycontrol, Yahoo Finance**) for real-time catalysts and rapid cached lookups.
2. **Visual Delta Matrix:** Clear quantitative delta strip showing:
   $$\text{Previous Close (₹207.35)} \longrightarrow \text{Open Gap (+1.34\%)} \longrightarrow \text{Intraday Run} \longrightarrow \text{Current Price (₹213.57, +3.00\%)}$$
3. **Dual-Track Synthesis:**
   - **Left Column:** Direct Causal Synthesis & Macro Drivers (West Asia safe-haven demand, supply chain strains, domestic Indian ETF premiums).
   - **Right Column (Source Radar):** Interactive cards for cited articles from Groww, Angel One, Moneycontrol, and Yahoo Finance with hoverable verification excerpts.
4. **Proactive Exploration Chips:** Smart, contextual follow-up action buttons (e.g. *[Check MCX Spot Futures]*, *[Compare with GOLDBEES]*, *[Intraday Volume Anomaly]*).

---

## 2. End-to-End System Architecture

```mermaid
flowchart TD
    subgraph UI ["User Experience: Financial Cockpit"]
        PromptInput["Follow-up Query / Story Request\n'Why is Silver up today vs yesterday'"]
        
        subgraph CockpitLayout ["Dual-Perspective Cockpit"]
            DeltaMatrix["Visual Delta Matrix Strip\nPrev Close ➔ Open Gap ➔ Intraday Range ➔ Live Price"]
            SynthesisLeft["Causal Synthesis & Macro Drivers\n• Geopolitical Safe Haven\n• Domestic ETF Premiums\n• Chart Pattern Verification"]
            SourceRight["Interactive Source Radar\n• [Groww] Silver ETF Guide\n• [Angel One] Premium Analysis\n• [Moneycontrol] Commodity Rally\n• [Yahoo Finance] Supply Strains"]
            ChipsBottom["Proactive Exploration Chips\n[Check MCX Futures] [Compare GOLDBEES]"]
        end
    end

    subgraph Backend ["Backend Architecture"]
        Router["Intent Router (Enhanced)\nDetects: catalyst_comparison & period_delta"]

        subgraph Abstraction_Caching ["Layer 1: Data Source Abstraction & Caching"]
            Orchestrator["Data Source Orchestrator\nStrategy & Fallback Manager"]
            CacheLayer["Multi-Tier Cache Manager\n• L1 In-Memory Request Cache\n• L2 Redis Distributed (SWR + Circuit Breaker)"]
            
            subgraph Providers ["Standardized Provider Adapters"]
                GeminiAdapter["GeminiSearchProvider\n(tools=[{'google_search': {}}])"]
                YahooAdapter["YahooFinanceProvider\n(Ticker news & fast_info)"]
                RssAdapter["FinancialRssProvider\n(Groww / Angel One / Moneycontrol)"]
                MockAdapter["MockProvider (Unit Tests)"]
            end
        end

        subgraph Analytics_Engine ["Quantitative Market Engine"]
            OCR["OCR Service\nSymbol, Timeframe, Snapshot"]
            ComparisonSvc["Comparison Analytics Service\nGap Up/Down, Range Position, ETF Premium"]
            MarketSvc["Market Service\nLive Quote, Range, Volume"]
            HistSvc["Historical Service\n52-Week Range & 1Y Trend"]
        end

        ContextBuilder["Enhanced Context Builder\nMerges Snapshot + Market Delta + Grounded Catalysts"]
        PromptEngine["Grounded Financial Prompt Engine\nDual-Track System Prompt & Source Anchoring"]

        subgraph Observability_Eval ["Layer 2: Observability & AI Evaluation"]
            Telemetry["Telemetry & Tracing Collector\nLatencies, Tokens, Cache Hits, Errors"]
            NumericGuard["Deterministic Numeric Reconciler\nCross-checks LLM Output vs Live Matrix"]
            FaithfulnessEval["Faithfulness & Grounding Scorer\nValidates Claims against Source Chunks"]
            ComplianceGuard["Financial Disclaimer & Guardrail Validator"]
        end

        Serializer["Cockpit JSON Serializer\nStory Markdown + Comparison Metrics + Source Metadata"]
    end

    PromptInput --> Router
    Router --> Orchestrator
    Orchestrator --> CacheLayer
    CacheLayer --> Providers
    Providers --> ContextBuilder

    Router --> Analytics_Engine
    Analytics_Engine --> ContextBuilder

    ContextBuilder --> PromptEngine
    PromptEngine --> Observability_Eval
    Observability_Eval --> Serializer
    Serializer --> CockpitLayout

    Telemetry -.-> Observability_Eval
```

---

## 3. The Two Missing Core Architectural Layers

### 3.1 Layer 1: Data Source Abstraction & Caching Layer

To guarantee modularity, eliminate vendor lock-in, and ensure sub-second response times, data fetching is abstracted behind a clean contract and protected by multi-tier caching.

#### A. Provider Interface Specification (`backend/api/services/providers/base.py`)
All financial news and market data providers implement a unified abstract base class:

```python
from abc import ABC, abstractmethod
from typing import Dict, List, Optional
from dataclasses import dataclass

@dataclass
class GroundedArticle:
    source_id: int
    publisher: str          # e.g., 'Groww', 'Angel One', 'Moneycontrol', 'Yahoo Finance'
    title: str
    url: str
    published_at: Optional[str] = None
    snippet: Optional[str] = None
    relevance_score: float = 1.0

class BaseFinancialDataProvider(ABC):
    """Abstract contract for all external market & news providers."""

    @abstractmethod
    def get_provider_name(self) -> str:
        """Returns unique identifier for telemetry (e.g. 'gemini_search', 'yahoo')."""
        pass

    @abstractmethod
    def fetch_catalyst_news(
        self, symbol: str, query: str, target_publishers: List[str], limit: int = 5
    ) -> List[GroundedArticle]:
        """Fetch real-time news and macro catalysts for a ticker."""
        pass

    @abstractmethod
    def is_healthy(self) -> bool:
        """Health-check probe for circuit breaking."""
        pass
```

#### B. Concrete Provider Implementations
1. **`GeminiSearchGroundingAdapter`**:
   - Uses `google.genai.Client` with `tools=[{"google_search": {}}]`.
   - Generates domain-targeted search queries: `f"{symbol} share price rally fall news {session_date} site:groww.in OR site:moneycontrol.com OR site:angelone.in"`.
   - Parses `grounding_metadata` (web search queries, chunks, supports) into normalized `GroundedArticle` instances.
2. **`YahooFinanceAdapter`**:
   - Uses `yf.Ticker(market_symbol).news`.
   - Rapid headline extraction without external search API overhead.
3. **`FinancialRssAdapter`**:
   - Parses RSS feeds from Moneycontrol (Commodities/Stocks) and Angel One market updates for instant Indian market coverage.
4. **`MockDataProvider`**:
   - Serves deterministic fixtures during automated unit tests without internet connectivity.

#### C. Data Source Orchestrator & Fallback Chain (`backend/api/services/providers/orchestrator.py`)
Applies the **Strategy & Fallback Chain** pattern:
```text
Request ➔ Cache Check (Hit? Return)
        ➔ Primary: Gemini Search Grounding (Targeted domains)
        ➔ Fallback 1: Yahoo Finance News + RSS
        ➔ Fallback 2: Quantitative Delta Only (Graceful Degradation)
```

#### D. Multi-Tier Caching Architecture
1. **L1 In-Memory Request Cache (Python `lru_cache` / thread-local)**:
   - Caches parsed OCR and symbol resolution during the current user conversation turn (0ms latency).
2. **L2 Distributed Cache (Redis / Django Cache Backend)**:
   - **Keying Scheme:**
     - News Catalysts: `news:{symbol}:{session_date}:{hour_bucket}` (TTL: 15–30 minutes).
     - Live Comparison Deltas: `quote:{symbol}:{exchange}` (TTL: 60s during trading hours, 12h post-market).
     - Grounded Responses: `grounding:{hash(symbol + prompt)}` (TTL: 1 hour).
   - **Stale-While-Revalidate (SWR):**
     - If a cached article list is slightly expired (e.g. 16 minutes old), serve the cached data immediately to keep UI load under 200ms, while scheduling an asynchronous background worker to refresh the cache.
   - **Circuit Breaker:**
     - Tracks consecutive 5xx errors or timeouts from upstream search APIs.
     - If > 3 consecutive failures occur within 60s, opens the circuit for 120s and routes directly to the Yahoo/RSS fallback without blocking user requests.

---

### 3.2 Layer 2: Observability / AI Evaluation Layer

Financial intelligence demands high factual accuracy and transparency. The Observability and Evaluation Layer operates both in real-time (guardrails) and offline (benchmarking).

#### A. Telemetry & Tracing Pipeline (`backend/api/services/observability/telemetry.py`)
Every generation generates a structured audit log containing:
* `trace_id`: Correlates OCR ➔ Grounding ➔ Comparison ➔ LLM Inference ➔ Serialization.
* `latency_breakdown`:
  - `ocr_ms`: Time taken for visual chart parsing.
  - `data_retrieval_ms`: Time spent in caching/providers.
  - `llm_time_to_first_token_ms`: TTFT from Gemini API.
  - `llm_total_gen_ms`: Total Gemini response generation time.
* `token_accounting`:
  - Input tokens, output tokens, cached tokens, and estimated cost calculated via `TOKEN_COST_PER_1K_USD`.
  - Monthly budget tracking against `MONTHLY_TOKEN_LIMIT`.
* `cache_status`: `L1_HIT`, `L2_HIT`, `SWR_STALE_SERVED`, or `MISS`.

```json
{
  "event": "grounded_story_evaluation",
  "trace_id": "tr_9a8f21c0",
  "symbol": "SILVERBEES",
  "intent": "catalyst_comparison",
  "latencies": {
    "grounding_ms": 340,
    "llm_gen_ms": 1120,
    "total_ms": 1460
  },
  "cache_status": "L2_HIT",
  "eval_metrics": {
    "numeric_accuracy_score": 1.0,
    "citation_faithfulness_score": 0.95,
    "hallucination_flag": false
  }
}
```

#### B. Real-Time Guardrail 1: Deterministic Numeric Reconciler (`backend/api/services/observability/numeric_reconciler.py`)
* **Problem:** LLMs occasionally invert signs (saying "-3%" instead of "+3%") or hallucinate target numbers.
* **Mechanism:**
  - Extracts all percentages (`X.XX%`) and currency amounts (`₹XXX.XX`) from the LLM's generated response using regex.
  - Compares extracted numbers against the verified `comparison_matrix` (Previous Close: `207.35`, Open: `210.13`, Current: `213.57`, Change: `+3.00%`).
  - If a discrepancy > 0.05% is detected, the reconciler automatically corrects the narrative sentence or flags a `MetricDiscrepancyWarning`.

#### C. Real-Time Guardrail 2: Citation Faithfulness & Grounding Scorer
* Validates that every factual assertion tagged with `[Source]` corresponds to text in that source's snippet.
* Computes an **Overlap Faithfulness Score** (0.0 to 1.0):
  - $\text{Score} \ge 0.85$: High Confidence (Render verified green trust badge).
  - $0.60 \le \text{Score} < 0.85$: Medium Confidence.
  - $\text{Score} < 0.60$: Triggers prompt reprompting or strips misleading citation.

#### D. Compliance & Disclaimer Guardrail
* Automatically appends standard statutory financial disclaimer (*"BI-Insights provides analytical synthesis of publicly available news and chart patterns; not SEBI/SEC registered investment advice."*).
* Prohibits unsolicited "BUY" or "SELL" recommendations in follow-up narratives.

#### E. Golden Benchmark Offline Evaluation Suite (`backend/api/services/tests/eval_suite/`)
Automated test suite run on test datasets before deployments:
* **Test Case 1:** `SILVERBEES` 1-Day Rally (Screenshot 1 & 2 test case: geopolitical safe-haven catalyst).
* **Test Case 2:** Equities Earnings Gap-Down (e.g. `INFY` missing quarterly guidance).
* **Test Case 3:** Commodity Spike (e.g. Crude Oil sudden intraday jump).
* **Test Case 4:** Low-Volume / Flat Drift (Verifying model does not invent fake catalysts).
* **Automated KPIs tracked:**
  1. **Causal Explanation Rate**: $\ge 98\%$ (Must answer "why" instead of disclaiming lack of knowledge).
  2. **Numeric Accuracy Rate**: $100\%$ match with live ticker numbers.
  3. **Approved Domain Citation Ratio**: $\ge 90\%$ sources from Groww, Angel One, Moneycontrol, Yahoo Finance.

---

## 4. Analytical Comparison Engine (`comparison_service.py`)

A deterministic calculation layer calculating period-over-period deltas:

| Metric | Formula | Financial Significance |
| :--- | :--- | :--- |
| **Session Gap %** | `((Open - Prev Close) / Prev Close) * 100` | Quantifies pre-market sentiment & overnight gap |
| **Intraday Momentum** | `((Current - Open) / Open) * 100` | Measures morning/afternoon momentum continuation |
| **Range Position** | `(Current - Low) / (High - Low)` | Evaluates proximity to day's high vs low |
| **Volume Conviction** | `Current Volume / 10-Day Avg Volume` | Identifies whether the move is backed by institutional volume |
| **Domestic ETF Premium** | Domestic ETF Price vs International Spot Benchmark | Explains why Indian silver ETFs trade at premiums during shortages |

---

## 5. Frontend Cockpit UI Design

### 5.1 Wireframe Layout: "Dual-Perspective Financial Cockpit"

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│  🟢 SILVERBEES · Nippon India Silver ETF                            [ Today vs 1D Prev ] │
├────────────────────────────────────────────────────────────────────────────────────────┤
│  ⚡ SESSION DELTA MATRIX                                                               │
│  ┌──────────────────┐    ┌──────────────────┐    ┌──────────────────┐    ┌───────────┐ │
│  │ Yesterday Close  │ ➔  │ Opening Gap      │ ➔  │ Intraday Range   │ ➔  │ Live NAV  │ │
│  │ ₹207.35          │    │ ₹210.13 (+1.34%) │    │ ₹210.13 - 214.08 │    │ ₹213.57   │ │
│  │ Benchmark Close  │    │ Pre-market Leap  │    │ Trend: Upward    │    │ (+3.00%)  │ │
│  └──────────────────┘    └──────────────────┘    └──────────────────┘    └───────────┘ │
│  Volume Conviction: 🟢 STRONG (1.45x 10-Day Avg Volume)                                │
├──────────────────────────────────────────┬─────────────────────────────────────────────┤
│  🎯 CAUSAL SYNTHESIS (Why It Is Up)      │  📰 SOURCE RADAR (4 Sources Verified)      │
│                                          │                                             │
│  The Nippon India Silver ETF is up 3.00% │  ┌────────────────────────────────────────┐ │
│  today primarily because global silver   │  │ 🟢 Groww · 2h ago                      │ │
│  spot prices surged on safe-haven demand │  │ Silver ETFs: How Spot Prices & Geopol- │ │
│  following geopolitical escalations in   │  │ itics Drive Indian ETF Demand          │ │
│  West Asia [Groww].                      │  └────────────────────────────────────────┘ │
│                                          │  ┌────────────────────────────────────────┐ │
│  🏛️ Macro Drivers:                       │  │ 🔵 Angel One · 4h ago                  │ │
│  • Geopolitical Safe Haven: Institutional│  │ Why Silver ETFs in India Are Trading   │ │
│    hedging into precious metals [Groww]. │  │ at High Premiums Over Global Spot      │ │
│  • Strait of Hormuz Supply Friction:     │  └────────────────────────────────────────┘ │
│    Disruptions in industrial logistics   │  ┌────────────────────────────────────────┐ │
│    pressuring physical supply [Yahoo].   │  │ 🟠 Moneycontrol · 1h ago               │ │
│  • Domestic ETF Premium Inflows: Local   │  │ Commodity Roundup: Precious Metals Sur-│ │
│    demand driving Indian NAV above spot  │  │ ge on Global Safe Haven Buying         │ │
│    parity [Angel One].                   │  └────────────────────────────────────────┘ │
│                                          │  ┌────────────────────────────────────────┐ │
│  📈 Technical Chart Verification:        │  │ 🟣 Yahoo Finance · 3h ago              │ │
│  • Fund opened directly at ₹210.13, leap-│  │ Silver Spot Surges 3.2% Globally       │ │
│    ing past yesterday close of ₹207.35.  │  └────────────────────────────────────────┘ │
│  • Intraday volume remained elevated,    │                                             │
│    pushing price near daily high ₹214.08.│  [ Show All 8 Sources (External Links ↗) ]  │
├──────────────────────────────────────────┴─────────────────────────────────────────────┤
│  💡 PROACTIVE EXPLORATION CHIPS                                                        │
│  [ Check MCX Spot Futures ]   [ Compare with GOLDBEES ]   [ Examine Volume Anomalies ] │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 6. API Response Data Contract (`POST /api/follow-up/`)

```json
{
  "status": "success",
  "data": {
    "intent": "catalyst_comparison",
    "summary": "SILVERBEES is up 3.00% today primarily due to a global surge in silver spot prices driven by safe-haven demand...",
    "comparison_matrix": {
      "symbol": "SILVERBEES",
      "previous_close": 207.35,
      "open": 210.13,
      "current_price": 213.57,
      "change": 6.22,
      "percent_change": 3.00,
      "day_low": 210.13,
      "day_high": 214.08,
      "conviction": "STRONG",
      "volume_ratio": 1.45
    },
    "macro_drivers": [
      {
        "title": "Escalating Geopolitical Risks",
        "description": "Rising tensions in West Asia triggered safe-haven demand across precious metals.",
        "source_index": 0
      },
      {
        "title": "Supply Chain & Maritime Friction",
        "description": "Disruptions near strategic shipping lanes stressing physical industrial silver logistics.",
        "source_index": 3
      },
      {
        "title": "Domestic Premium Inflows",
        "description": "High local retail demand in India holding domestic ETF NAV at a premium relative to global spot.",
        "source_index": 1
      }
    ],
    "grounded_sources": [
      {
        "id": 0,
        "publisher": "Groww",
        "title": "Silver ETFs: How Spot Prices & Geopolitics Drive Demand",
        "url": "https://groww.in/blog/silver-etfs-explained",
        "time_ago": "2h ago"
      },
      {
        "id": 1,
        "publisher": "Angel One",
        "title": "Why Silver ETFs in India Are Trading at High Premiums Over Global Spot",
        "url": "https://angelone.in/market-news/silver-etf-premium",
        "time_ago": "4h ago"
      },
      {
        "id": 2,
        "publisher": "Moneycontrol",
        "title": "Commodity Roundup: Precious Metals Surge on Global Safe Haven Buying",
        "url": "https://moneycontrol.com/news/commodities/silver-rally",
        "time_ago": "1h ago"
      },
      {
        "id": 3,
        "publisher": "Yahoo Finance",
        "title": "Silver Spot Surges 3.2% Globally Amid Supply Chain Disruption",
        "url": "https://finance.yahoo.com/news/silver-prices-rally",
        "time_ago": "3h ago"
      }
    ],
    "proactive_prompts": [
      "Check MCX spot futures prices for physical silver",
      "Compare Silver ETF premium with Gold ETF today",
      "Examine intraday volume breakdown"
    ],
    "telemetry": {
      "trace_id": "tr_9a8f21c0",
      "total_latency_ms": 1280,
      "cache_hit": true,
      "numeric_reconciled": true
    }
  }
}
```

---

## 7. Phased Implementation Roadmap

```mermaid
gantt
    title Complete Implementation Roadmap
    dateFormat  YYYY-MM-DD
    section Phase 1: Data Abstraction & Caching
    Base Provider Contract & Mock Adapter         :p1_1, 2026-10-15, 2d
    Gemini Search & Yahoo/RSS Adapters            :p1_2, after p1_1, 2d
    Redis L1/L2 Caching, SWR & Circuit Breaker    :p1_3, after p1_2, 2d
    section Phase 2: Analytics & Intent Engine
    Comparison Analytics (Gap, Conviction)        :p2_1, after p1_3, 2d
    Intent Router Upgrade (catalyst_comparison)   :p2_2, after p2_1, 1d
    Context Builder Integration                   :p2_3, after p2_2, 2d
    section Phase 3: Observability & AI Eval
    Telemetry, Tracing & Cost Metrics Collector   :p3_1, after p2_3, 2d
    Numeric Reconciler & Faithfulness Guardrail   :p3_2, after p3_1, 2d
    Golden Evaluation Suite                       :p3_3, after p3_2, 2d
    section Phase 4: Frontend Cockpit UI
    Visual Delta Matrix Component                 :p4_1, after p3_3, 2d
    Dual-Perspective Cockpit (Radar + Synthesis)  :p4_2, after p4_1, 3d
    Proactive Exploration Chips                   :p4_3, after p4_2, 1d
```

### Phase 1: Data Source Abstraction & Caching Layer
* Implement `backend/api/services/providers/base.py` defining the `BaseFinancialDataProvider` contract.
* Build concrete adapters: `GeminiSearchGroundingAdapter`, `YahooFinanceAdapter`, and `FinancialRssAdapter`.
* Build `DataOrchestrator` with L1 in-memory + L2 Redis caching, Stale-While-Revalidate (SWR), and circuit breakers.

### Phase 2: Analytics & Routing Integration
* Implement `backend/api/services/comparison_service.py` (quantifying Gap %, Intraday momentum, Range position, and Volume conviction).
* Extend [intent_router.py](file:///e:/add_recommender_v1/backend/api/services/intent_router.py) with `catalyst_comparison` intent.
* Update [context_builder.py](file:///e:/add_recommender_v1/backend/api/services/context_builder.py) to unify OCR snapshot + live delta + grounded news.

### Phase 3: Observability & AI Evaluation Layer
* Implement `telemetry.py` recording end-to-end latencies, token consumption, and cache hits.
* Implement `numeric_reconciler.py` cross-verifying generated prose against live market delta figures.
* Implement `faithfulness_scorer.py` verifying that cited sources genuinely substantiate the claims.
* Create the offline Golden Eval Benchmark covering `SILVERBEES`, largecap equities, and low-volume drift scenarios.

### Phase 4: Frontend Financial Cockpit
* Build `FinancialCockpit.jsx` adhering to the non-Google-clone aesthetic:
  - Top visual Session Delta Matrix.
  - Left Causal Synthesis column.
  - Right interactive Source Radar with hover highlighting.
  - Bottom Proactive Exploration Chips.
