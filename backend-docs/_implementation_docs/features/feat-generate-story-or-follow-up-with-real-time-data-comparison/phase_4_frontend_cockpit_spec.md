# Phase 4 Detailed Architectural Specification
## Frontend Financial Cockpit UI & Component Architecture

---

## 1. Design Vision: Financial Cockpit vs Google Gemini Clone

> [!IMPORTANT]
> **User Requirement:** *"I am not gonna fully copy like google anaylysis but somewhat similar to it with different user friendly way"*

| Google Gemini Style (Screenshot 2) | Our "Financial Cockpit" Style (Phase 4) |
| :--- | :--- |
| Generic single-column chat bubble with text list | **Structured Trading Intelligence Dashboard** |
| Numbers buried inside long paragraphs | **Top Visual Session Delta Matrix Strip** (Yesterday ➔ Open Gap ➔ Intraday Range ➔ Current Price) |
| Static link cards on the far right | **Interactive Source Radar** with bi-directional hover linking (hovering a source highlights the exact supporting sentence in the report) |
| Plain text follow-up questions at the bottom | **One-Click Action Chips** that execute follow-up queries instantly |
| Generic consumer AI aesthetic | **Institutional Financial Cockpit** (tabular figures, volume conviction meters, asset class badges) |

---

## 2. Component Hierarchy & File Structure

```text
frontend/src/components/FinancialCockpit/
├── FinancialCockpit.jsx           # Main container & state coordinator
├── FinancialCockpit.css           # Encapsulated styles & animations
├── components/
│   ├── SessionDeltaMatrix.jsx     # Top horizontal price/gap progression strip
│   ├── CausalSynthesis.jsx        # Left column: Executive verdict & macro drivers
│   ├── MacroDriverCard.jsx        # Individual expandable driver with citation tag
│   ├── SourceRadar.jsx            # Right column: Verified publishers (Groww, etc.)
│   ├── SourceCard.jsx             # Individual interactive article card
│   └── ProactiveChips.jsx         # Bottom one-click exploration triggers
```

---

## 3. Visual Layout Wireframe & User Flow

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│  🟢 SILVERBEES · Nippon India Silver ETF                      [ 1-Day vs Previous Day ] │
├────────────────────────────────────────────────────────────────────────────────────────┤
│  ⚡ SESSION DELTA MATRIX                                                               │
│  ┌──────────────────┐    ┌──────────────────┐    ┌──────────────────┐    ┌───────────┐ │
│  │ Yesterday Close  │ ➔  │ Opening Gap      │ ➔  │ Intraday Range   │ ➔  │ Live NAV  │ │
│  │ ₹207.35          │    │ ₹210.13 (+1.34%) │    │ ₹210.13 - 214.08 │    │ ₹213.57   │ │
│  │ Benchmark Close  │    │ Pre-market Leap  │    │ Trend: Upward    │    │ (+3.00%)  │ │
│  └──────────────────┘    └──────────────────┘    └──────────────────┘    └───────────┘ │
│                                                                                        │
│  Day Range: [₹210.13 ──────────────────────●── ₹214.08]                                │
│  Volume Conviction: 🟢 STRONG (1.45x 10-day moving average) · Institutional Accumulation│
├──────────────────────────────────────────┬─────────────────────────────────────────────┤
│  🎯 CAUSAL SYNTHESIS (Why It Is Up)      │  📰 SOURCE RADAR (4 Verified Articles)     │
│                                          │                                             │
│  [EXECUTIVE VERDICT]                     │  ┌────────────────────────────────────────┐ │
│  The Nippon India Silver ETF is up 3.00% │  │ 🟢 Groww · 2h ago                      │ │
│  today primarily because global silver   │  │ Silver ETFs: How Spot Prices & Geopol- │ │
│  spot prices surged on safe-haven demand │  │ itics Drive Indian ETF Demand          │ │
│  following geopolitical conflict in West │  │ ↗ View original article                │ │
│  Asia [Groww].                           │  └────────────────────────────────────────┘ │
│                                          │  ┌────────────────────────────────────────┐ │
│  🏛️ MACRO DRIVERS                        │  │ 🔵 Angel One · 4h ago                  │ │
│  ┌─────────────────────────────────────┐ │  │ Why Silver ETFs in India Are Trading   │ │
│  │ 1. Geopolitical Safe Haven [Groww]  │ │  │ at High Premiums Over Global Spot      │ │
│  │ Rising regional tensions in West    │ │  │ ↗ View original article                │ │
│  │ Asia triggered institutional buying │ │  └────────────────────────────────────────┘ │
│  │ across precious metals.             │ │  ┌────────────────────────────────────────┐ │
│  ├─────────────────────────────────────┤ │  │ 🟠 Moneycontrol · 1h ago               │ │
│  │ 2. Supply Logistics Strain [Yahoo]  │ │  │ Commodity Roundup: Precious Metals Sur-│ │
│  │ Standoffs near Strait of Hormuz     │ │  │ ge on Global Safe Haven Buying         │ │
│  │ disrupted industrial silver flows.  │ │  │ ↗ View original article                │ │
│  ├─────────────────────────────────────┤ │  └────────────────────────────────────────┘ │
│  │ 3. Domestic Premium Inflows [Angel] │ │  ┌────────────────────────────────────────┐ │
│  │ High retail demand in India forced  │ │  │ 🟣 Yahoo Finance · 3h ago              │ │
│  │ domestic ETF NAV to trade at a      │ │  │ Silver Spot Surges 3.2% Globally       │ │
│  │ premium relative to global spot.    │ │  │ ↗ View original article                │ │
│  └─────────────────────────────────────┘ │  └────────────────────────────────────────┘ │
│                                          │                                             │
│  📈 TECHNICAL RECONCILER                 │  [ 🔍 Show All 8 Grounded Sites (Drawer) ] │
│  • Gap-Up Open: Fund opened cleanly at   │                                             │
│    ₹210.13, leapfrogging ₹207.35 close.  │                                             │
│  • Intraday Run: Continuous volume push- │                                             │
│    ed price toward daily high ₹214.08.   │                                             │
├──────────────────────────────────────────┴─────────────────────────────────────────────┤
│  💡 PROACTIVE EXPLORATION CHIPS                                                        │
│  [ Check MCX Spot Futures ]   [ Compare with GOLDBEES ]   [ Examine Volume Anomalies ] │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Key Interactive Micro-Experiences

### 4.1 Bi-Directional Hover Linking (Source Radar ↔ Synthesis Text)
* When a user hovers over the **Groww** card on the right:
  * The Groww card highlights with an emerald border.
  * The corresponding sentence in the Executive Verdict and Driver #1 highlights with a gentle yellow/emerald background pulse (`background: rgba(16, 185, 129, 0.15)`).
* When a user hovers over citation badge `[Groww]` inside the text:
  * The Groww source card on the right gently elevates with a drop-shadow.
* **Benefit:** Builds immediate trust and transparency—users know exactly where each claim originated.

### 4.2 Expandable Macro Drivers (`MacroDriverCard.jsx`)
* Each macro driver card has a concise 1-sentence headline visible by default.
* Clicking anywhere on the card smoothly expands full institutional details (commodity logistics, supply data, currency impacts).

### 4.3 Interactive Action Chips (`ProactiveChips.jsx`)
* Rendered as interactive pills at the bottom.
* Clicking a chip:
  1. Instantly sets the prompt input in the follow-up bar.
  2. Submits the query automatically with a subtle spinner indicator.
  3. No need for the user to type repetitive follow-up text.

---

## 5. Styling Tokens & CSS Design System (`FinancialCockpit.css`)

```css
/* Color Palette: Sleek Financial Dark Mode */
:root {
  --cockpit-bg: #0f172a;               /* Slate 900 */
  --cockpit-card-bg: #1e293b;          /* Slate 800 */
  --cockpit-card-border: #334155;      /* Slate 700 */
  --cockpit-card-hover: #475569;       /* Slate 600 */
  
  --bullish-green: #10b981;            /* Emerald 500 */
  --bullish-bg: rgba(16, 185, 129, 0.12);
  --bearish-red: #ef4444;              /* Red 500 */
  --bearish-bg: rgba(239, 68, 68, 0.12);

  --gap-cyan: #06b6d4;                 /* Cyan 500 */
  --driver-purple: #8b5cf6;            /* Violet 500 */
  --chip-bg: #273549;
  
  --font-mono-numbers: "JetBrains Mono", "Fira Code", monospace;
}

/* Tabular Financial Numbers (prevents layout jitter) */
.stat-number {
  font-family: var(--font-mono-numbers);
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
}
```

---

## 6. Responsive Breakpoints

| Viewport | Layout Adjustment |
| :--- | :--- |
| **Desktop ($\ge 1024$px)** | Side-by-side dual columns (Synthesis 65% width, Source Radar 35% width). |
| **Tablet ($768$px – $1023$px)** | Stacked layout. Source Radar appears below Synthesis with a horizontal swipeable carousel for source cards. |
| **Mobile ($< 768$px)** | Sticky top Delta Matrix with simplified compact badges. Sources accessible via a floating `[4 Sources 📰]` bottom drawer button. |

---

## 7. Component State & Props Contract

```typescript
interface FinancialCockpitProps {
  data: {
    symbol: string;
    companyName: string;
    comparisonMatrix: {
      previousClose: number;
      openPrice: number;
      currentPrice: number;
      dayLow: number;
      dayHigh: number;
      overnightGapPct: number;
      intradayRunPct: number;
      totalChangePct: number;
      conviction: "STRONG" | "NORMAL" | "WEAK";
      volumeRatio: number;
    };
    causalSynthesis: {
      executiveVerdict: string;
      macroDrivers: Array<{
        id: string;
        title: string;
        description: string;
        sourceIndex: number;
      }>;
      technicalReconciler: string[];
    };
    sources: Array<{
      id: number;
      publisher: "Groww" | "Angel One" | "Moneycontrol" | "Yahoo Finance" | string;
      title: string;
      url: string;
      timeAgo: string;
      snippet: string;
    }>;
    proactiveChips: string[];
  };
  onChipClick: (promptText: string) => void;
}
```

---

## 8. Phase 4 Verification & Testing Plan

1. **Rendering Test:** Verify `FinancialCockpit` renders correctly with mock data without breaking when fields like `dayLow` or `overnightGapPct` are missing.
2. **Interaction Test:** Assert that hovering over `SourceCard` applies the `.highlighted-source` class to the corresponding `MacroDriverCard`.
3. **Chip Action Test:** Assert that clicking an exploration chip invokes `onChipClick` with the expected prompt string.
4. **Responsive Layout Test:** Verify grid collapses gracefully to single-column on mobile viewports.
