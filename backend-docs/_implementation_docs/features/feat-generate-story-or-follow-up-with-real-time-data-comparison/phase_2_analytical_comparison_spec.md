# Phase 2 Detailed Architectural Specification
## Analytical Comparison Engine & Intent Router Evolution

---

## 1. Root Cause Discovery in Current Codebase

When we inspect [backend/api/services/intent_router.py](file:///e:/add_recommender_v1/backend/api/services/intent_router.py):
```python
ENRICHED_KEYWORDS = ["price","trend","stock","market","support","resistance","target","buy","sell"]
HYBRID_KEYWORDS = {"after", "since", "change", "moved", "trend after", "what happened"}
```
And look at the query from **Screenshot 1**:
> *"Why Silver is up today compared to yesterday trading"*

* The query text does **not** contain any `HYBRID_KEYWORDS` (`after`, `since`, `change`, `moved`, etc.).
* The query text does **not** contain any `ENRICHED_KEYWORDS` (`price`, `stock`, `support`, etc.).
* **Result:** `detect_intent()` falls through to line 95:
  ```python
  return {
      "intent": "image_only",
      "source": "default",
      "confidence": 0.7
  }
  ```
Because the system categorized this query as `image_only`, **no market data, no news, and no comparison logic were ever invoked**. The LLM was given only the image and answered defensively that it cannot know why Silver is up!

---

## 2. Intent Router Taxonomy & Multi-Dimensional Classification

Instead of a flat keyword list, we upgrade `detect_intent()` into a **multi-dimensional classifier** that evaluates both:
1. **Causal Intent (Why did it move?)**
2. **Temporal Comparison Scope (Today vs Yesterday? Chart vs Live?)**

```mermaid
flowchart TD
    Query["User Query Text\n'Why Silver is up today compared to yesterday trading'"]
    
    subgraph Dimension1 ["Dimension 1: Causal Goal"]
        CausalDetect{"Contains Causal Tokens?\n('why', 'what caused', 'reason', 'driver')"}
        CausalTrue["Goal: EXPLANATORY_CATALYST"]
        CausalFalse["Goal: DESCRIPTIVE / GENERAL"]
    end

    subgraph Dimension2 ["Dimension 2: Comparison Period"]
        CompDetect{"Contains Comparison Tokens?\n('compared to yesterday', 'vs prev close', 'today vs 1D')"}
        CompDay["Scope: DAY_OVER_DAY"]
        CompIntra["Scope: INTRADAY_MOMENTUM"]
        CompLive["Scope: SNAPSHOT_VS_LIVE"]
        CompNone["Scope: ABSOLUTE / NONE"]
    end

    Query --> CausalDetect
    CausalDetect -- Yes --> CausalTrue
    CausalDetect -- No --> CausalFalse

    Query --> CompDetect
    CompDetect -- 'yesterday / prev close' --> CompDay
    CompDetect -- 'since open / morning' --> CompIntra
    CompDetect -- 'after / since image' --> CompLive
    CompDetect -- No match --> CompNone

    subgraph RouterOutput ["Resolved Route"]
        CatalystRoute["Intent: catalyst_comparison\n(Triggers Grounding Engine + Delta Matrix)"]
        HybridRoute["Intent: hybrid\n(Triggers Snapshot vs Live Delta)"]
        EnrichedRoute["Intent: enriched\n(Triggers Live Market Data)"]
        ImageOnlyRoute["Intent: image_only\n(Legacy Visual Only)"]
    end

    CausalTrue --> CatalystRoute
    CompDay --> CatalystRoute
    CompLive --> HybridRoute
    CompNone & CausalFalse --> EnrichedRoute
```

### 2.1 Keyword & Semantic Pattern Dictionary
```python
# Causal Drivers (User wants to understand the 'why')
CAUSAL_KEYWORDS = {
    "why is", "why it is", "why did", "what caused", "reason for",
    "reasons for", "what drove", "driver behind", "news on",
    "why up", "why down", "rally reason", "crash reason", "why surge"
}

# Day-over-Day Comparison (Today vs Previous Trading Session)
DAY_OVER_DAY_KEYWORDS = {
    "compared to yesterday", "vs yesterday", "previous trading",
    "yesterday trading", "vs previous close", "day over day",
    "dod", "yesterday close", "from yesterday", "past day"
}

# Intraday Momentum Comparison (Today's Open vs Current)
INTRADAY_KEYWORDS = {
    "from open", "since open", "intraday run", "morning session",
    "opened at", "gap up", "gap down", "intraday trend"
}

# Snapshot vs Live (What happened after the chart screenshot)
SNAPSHOT_VS_LIVE_KEYWORDS = {
    "after this", "since this chart", "what happened after",
    "now compared to image", "current vs screenshot"
}
```

### 2.2 Output Contract of `detect_intent()`
```json
{
  "intent": "catalyst_comparison",
  "causal_goal": "EXPLANATORY_CATALYST",
  "comparison_scope": "DAY_OVER_DAY",
  "source": "keyword_hybrid",
  "confidence": 0.95,
  "requires_grounding": true,
  "requires_delta_matrix": true
}
```

---

## 3. Mathematical & Financial Comparison Engine (`comparison_service.py`)

This engine computes verified metrics so the LLM does not need to do mental arithmetic (which leads to hallucinations).

### 3.1 Mathematical Formulations

```
  Yesterday Close                 Today Open               Today High (₹214.08)
     (₹207.35)                    (₹210.13)                      ▲
         │                            │                          │
         └─── Overnight Gap (+1.34%) ─┴── Intraday Run (+1.64%) ─┴── Live Price (₹213.57)
         │                                                       │
         └──────────────── Total Net Day Change (+3.00%) ────────┘
```

#### 1. Overnight Session Gap %
$$\Delta_{\text{gap}} = P_{\text{open}} - P_{\text{prev}}$$
$$\%\Delta_{\text{gap}} = \left(\frac{P_{\text{open}} - P_{\text{prev}}}{P_{\text{prev}}}\right) \times 100$$
* $\%\Delta_{\text{gap}} \ge +0.50\% \implies \text{GAP\_UP}$ (Strong overnight sentiment)
* $\%\Delta_{\text{gap}} \le -0.50\% \implies \text{GAP\_DOWN}$ (Negative overnight sentiment)
* $-0.50\% < \%\Delta_{\text{gap}} < +0.50\% \implies \text{FLAT\_OPEN}$

#### 2. Intraday Momentum Continuation %
$$\Delta_{\text{intraday}} = P_{\text{live}} - P_{\text{open}}$$
$$\%\Delta_{\text{intraday}} = \left(\frac{P_{\text{live}} - P_{\text{open}}}{P_{\text{open}}}\right) \times 100$$
* Indicates whether buying continued *after* the opening gap or if it was an open-high fade.

#### 3. Total Net Day Change %
$$\Delta_{\text{total}} = P_{\text{live}} - P_{\text{prev}}$$
$$\%\Delta_{\text{total}} = \left(\frac{P_{\text{live}} - P_{\text{prev}}}{P_{\text{prev}}}\right) \times 100$$

#### 4. Intraday Range Span & Relative Price Position
$$\text{Range Position Ratio} = \frac{P_{\text{live}} - P_{\text{low}}}{P_{\text{high}} - P_{\text{low}}}$$
* $\ge 0.80 \implies \text{NEAR\_DAY\_HIGH}$ (Dominant buyers into the close)
* $\le 0.20 \implies \text{NEAR\_DAY\_LOW}$ (Heavy selloff / weakness)
* $0.20 < \text{Ratio} < 0.80 \implies \text{MID\_RANGE}$

#### 5. Institutional Volume Conviction
$$\text{Volume Ratio} = \frac{\text{Traded Volume Today}}{\text{10-Day Average Traded Volume}}$$
* $\text{Ratio} \ge 1.30 \implies \text{STRONG\_CONVICTION}$ (Institutional participation)
* $0.75 \le \text{Ratio} < 1.30 \implies \text{NORMAL\_CONVICTION}$
* $\text{Ratio} < 0.75 \implies \text{WEAK\_CONVICTION}$ (Retail or low-liquidity drift)

---

### 3.2 Asset-Class Specific Intelligence (Commodities & ETFs vs Equities)

The system automatically detects asset classification from ticker and OCR cues:
* **Asset Type: Physical Commodity ETF (e.g. `SILVERBEES`, `GOLDBEES`)**:
  * Tracks international spot prices (LBMA Silver Spot in USD converted to INR at USDINR exchange rate).
  * **Domestic Premium Inflow Dynamics:**
    * In India, silver ETFs frequently trade at a **1%–4% premium** over international physical parity during domestic supply shortages or import duty fluctuations.
    * The comparison engine calculates whether the move was driven by **spot price expansion** vs **domestic ETF premium expansion**.
* **Asset Type: Equity / Stock (e.g. `RELIANCE`, `TCS`)**:
  * Compares move against Sectoral Benchmark (e.g. Nifty IT, Nifty Bank).
  * Distinguishes between company-specific earnings vs broad market beta.

---

## 4. OCR vs Live Market Reconciliation Strategy

When comparing an uploaded chart with live market data, three situations arise:

| Scenario | Situation | Engine Behavior |
| :--- | :--- | :--- |
| **A. Historical Chart Image** | Chart shows August 5th (past date); live market is today's date. | **Anchor to Chart Session:** Compare August 5th close with August 4th previous close. Do not mix August 5th chart numbers with today's live price. |
| **B. Today's Intraday Screenshot** | Chart was captured 2 hours ago; live price has moved slightly since. | **Dual Snapshot Presentation:** Present *Chart Snapshot at 12:35 PM* (₹213.57) and *Live NAV Now* (₹214.10) with explicit time badges. |
| **C. Discrepancy / OCR Noise** | OCR reads ₹213.57, but market API previous close is ₹207.35. | **Cross-Validation:** If OCR detected previous close matches market data within $\pm 0.2\%$, use verified market data to eliminate OCR font blur. |

---

## 5. Enhanced Context Builder Schema (`context_builder.py`)

The unified dictionary emitted by `build_context()` will be structured as follows:

```json
{
  "image_context": {
    "symbol": "SILVERBEES",
    "exchange": "NSE",
    "timeframe": "1D",
    "confidence": 0.92,
    "snapshot": {
      "price": 213.57,
      "change": 6.22,
      "percent_change": 3.00,
      "previous_close": 207.35,
      "open": 210.13,
      "high": 214.08,
      "low": 210.13
    }
  },
  "comparison_context": {
    "scope": "DAY_OVER_DAY",
    "asset_class": "COMMODITY_ETF",
    "metrics": {
      "previous_close": 207.35,
      "open": 210.13,
      "current_price": 213.57,
      "day_low": 210.13,
      "day_high": 214.08,
      "overnight_gap_pct": 1.34,
      "gap_type": "GAP_UP",
      "intraday_momentum_pct": 1.64,
      "total_change_pct": 3.00,
      "range_position": "NEAR_DAY_HIGH",
      "volume_conviction": "STRONG",
      "volume_ratio": 1.45
    }
  },
  "grounded_news_context": [
    {
      "source_id": 0,
      "publisher": "Groww",
      "title": "Silver ETFs: How Spot Prices & Geopolitics Drive Demand",
      "url": "https://groww.in/blog/silver-etfs-explained",
      "snippet": "Global silver spot surged over 3% driven by safe-haven buying amid rising geopolitical uncertainties in West Asia.",
      "published_at": "2 hours ago"
    },
    {
      "source_id": 1,
      "publisher": "Angel One",
      "title": "Why Silver ETFs in India Are Trading at High Premiums Over Global Spot",
      "url": "https://angelone.in/market-news/silver-etf-premium",
      "snippet": "Physical shortages inside India combined with local retail demand often force Indian silver ETFs to trade at a premium relative to global spot.",
      "published_at": "4 hours ago"
    }
  ],
  "meta": {
    "intent": "catalyst_comparison",
    "causal_goal": "EXPLANATORY_CATALYST",
    "ready_for_enrichment": true
  }
}
```

---

## 6. Phase 2 Verification Checklist (Test Coverage)

```python
# Test cases to be implemented in test_intent_router.py & test_comparison_service.py:
1. test_intent_router_detects_catalyst_comparison_from_why_up_query()
2. test_intent_router_detects_day_over_day_scope()
3. test_comparison_service_calculates_correct_gap_up_and_intraday_run()
4. test_comparison_service_identifies_strong_volume_conviction()
5. test_comparison_service_handles_etf_commodity_asset_class()
6. test_context_builder_assembles_unified_comparison_payload()
7. test_graceful_handling_when_previous_close_is_zero_or_none()
```
