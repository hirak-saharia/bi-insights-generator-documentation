# Visual Guide: anonId Mismatch Problem & Solution

## The Problem (Before Fix)

### Scenario: User clears cookies and creates a review

```
                            BROWSER 1
    ┌──────────────────────────────────────────┐
    │  Timeline: User clears cookies           │
    └──────────────────────────────────────────┘

    T1: Page opens (after cookie clear)
    ┌─────────────────────────────────┐
    │ Browser Cache                   │
    │ ├─ localStorage: {}              │
    │ └─ cookies: {}                  │
    └─────────────────────────────────┘
                  ↓
         [User clicks "Create Review"]
                  ↓
    ┌─────────────────────────────────┐
    │ Backend gets tracking data:     │
    │ ├─ check cookie: EMPTY          │
    │ ├─ generate new UUID: aaa1      │
    │ └─ save review with aaa1        │
    └─────────────────────────────────┘
         DATABASE: Review(aaa1)
                  ↓
    ┌─────────────────────────────────┐
    │ Backend sets cookie:            │
    │ ├─ anon_id = "aaa1"             │
    │ └─ httponly = true              │
    └─────────────────────────────────┘

    T2: User refreshes page
    ┌─────────────────────────────────┐
    │ Browser Cache                   │
    │ ├─ localStorage: {}             │
    │ └─ cookies: {aaa1}              │
    └─────────────────────────────────┘
                  ↓
      [Page calls init endpoint]
                  ↓
    ┌─────────────────────────────────┐
    │ Backend checks:                 │
    │ ├─ cookie exists: aaa1          │
    │ ├─ returns: {anonId: aaa1}      │ ← Same!
    │ └─ frontend stores in localStorage
    └─────────────────────────────────┘

    Wait, this actually works! Let me show the REAL problem...
```

### Real Problem: localStorage cleared during cookie clear

```
    T0: User opens page fresh
    ┌─────────────────────────────────┐
    │ Browser Cache                   │
    │ ├─ localStorage: {aaa1}          │ ← Old anonId
    │ └─ cookies: {}                  │ ← Cleared!
    └─────────────────────────────────┘
                  ↓
    [Page fetches reviews with aaa1]
              (works fine)

    BUT THEN: User closes ALL browser windows and reopens
    ┌─────────────────────────────────┐
    │ Browser Cache COMPLETELY RESET  │
    │ ├─ localStorage: {}              │ ← CLEARED!
    │ └─ cookies: {}                  │ ← CLEARED!
    └─────────────────────────────────┘
                  ↓
        [Page opens fresh]
        [No anonId in localStorage]
                  ↓
    [Page calls init endpoint]
                  ↓
    ┌─────────────────────────────────┐
    │ Backend generates NEW UUID: bbb1│
    │ ├─ check cookie: EMPTY          │
    │ ├─ generate new: bbb1           │
    │ └─ return: {anonId: bbb1}       │
    └─────────────────────────────────┘

    [User creates review]
    ┌─────────────────────────────────┐
    │ Backend BUT: Uses COOKIE!       │
    │ ├─ check cookie: EMPTY          │
    │ ├─ generate new: ccc1 (WRONG!)  │
    │ └─ save review with ccc1        │
    └─────────────────────────────────┘
         DATABASE: Review(ccc1)
                  ↓
    [Fetch reviews with bbb1]
         No match! → Empty list ❌
```

## The Solution (After Fix)

### Key Change: Frontend SENDS anonId in create payload

```
    T0: User opens page fresh
    ┌─────────────────────────────────┐
    │ Browser Cache                   │
    │ ├─ localStorage: {}              │
    │ └─ cookies: {}                  │
    └─────────────────────────────────┘
                  ↓
    [Page calls GET /review-detail/init/]
                  ↓
    ┌─────────────────────────────────────────┐
    │ Backend: InitAnonUserAPIView            │
    │ ├─ check cookie: empty                  │
    │ ├─ generate UUID: aaa1                  │
    │ ├─ set cookie: aaa1 (httponly)          │
    │ └─ return {anonId: "aaa1"}              │
    └─────────────────────────────────────────┘
                  ↓
    ┌─────────────────────────────────┐
    │ Frontend stores in localStorage │
    │ ├─ localStorage.setItem(        │
    │ │   "anonId", "aaa1")           │
    │ └─ ready for requests!          │
    └─────────────────────────────────┘

    [User creates review]
    ┌─────────────────────────────────────────┐
    │ Frontend builds PAYLOAD:                │
    │ ├─ anon_id: localStorage["anonId"]      │
    │ ├─ anon_id: "aaa1" ✅                   │
    │ ├─ review: "Great!"                     │
    │ └─ rating: 5                            │
    └─────────────────────────────────────────┘
         POST /user/rate-generated-story/
                  ↓
    ┌─────────────────────────────────────────┐
    │ Backend: get_tracking_data()            │
    │ ├─ check payload: "aaa1" ← FOUND! ✅   │
    │ ├─ use payload anonId: "aaa1"           │
    │ └─ save review with aaa1                │
    └─────────────────────────────────────────┘
         DATABASE: Review(aaa1) ✅
                  ↓
    ┌─────────────────────────────────────────┐
    │ Response includes anonId:               │
    │ ├─ {anonId: "aaa1", data: {...}}       │
    │ ├─ Frontend confirms: aaa1              │
    │ └─ stored in localStorage               │
    └─────────────────────────────────────────┘

    [Fetch reviews]
    ┌─────────────────────────────────────────┐
    │ GET /review-list/?anonId=aaa1          │
    │ ↓                                       │
    │ Backend filters: Review.filter(         │
    │   anon_id="aaa1")                       │
    │ ↓                                       │
    │ Found: Review(aaa1) ✅                  │
    └─────────────────────────────────────────┘
                  ↓
    [Review appears in list] ✅
```

## Side-by-Side Comparison

### Before Fix

```
Create:  Backend reads COOKIE
         ├─ cookie empty → generates UUID
         └─ saves with generated UUID

Fetch:   Frontend uses NEW anonId from init
         ├─ different from UUID used to create
         └─ no match → empty list ❌
```

### After Fix

```
Create:  Backend reads PAYLOAD (from frontend)
         ├─ frontend sends: localStorage anonId
         └─ saves with THAT UUID

Fetch:   Frontend uses SAME anonId from localStorage
         ├─ same as UUID used to create
         └─ match found → reviews appear ✅
```

## The Priority Order

### Backend's anonId Decision Tree (After Fix)

```
        GET tracking_data()
              ↓
      Is anonId in payload?
       ↙        ↖
      YES        NO
       ↓          ↓
    Use it!   Is cookie set?
              ↙        ↖
            YES        NO
             ↓          ↓
          Use it!   Generate new UUID
             ↓
          All three → return anonId
```

## Storage Locations

### Where anonId is stored:

```
┌──────────────┐
│   Browser    │
├──────────────┤
│ localStorage │  ← anonId stored here (SURVIVES refresh)
│              │
│ cookies      │  ← anonId stored here (httponly, JS can't read)
│              │
│ sessionStorage│ ← NOT USED for anonId
└──────────────┘
        ↓
┌──────────────┐
│   Backend    │
├──────────────┤
│ Database     │  ← review.anon_id field (for filtering)
└──────────────┘
```

## Flow Diagram

### Complete Request Flow

```
User opens browser
        ↓
localStorage empty?
    ↙        ↖
  YES        NO
   ↓          ↓
Call init → Use stored
endpoint    anonId
   ↓          ↓
Get anonId    ↓
from response ↓
   ↓          ↓
Store in   ━━━┫
localStorage  ↓
   ↓         ↓
User can now:
• Create review (sends anonId in payload)
• Fetch reviews (sends anonId in URL)
• Both use SAME anonId → Match! ✅
```

## Before vs After

### Before (Broken)

```
localStorage: empty
cookie: set by server
init endpoint: generates new UUID
create request: no anonId in payload → server uses cookie → different UUID
fetch request: uses anonId from init (different from create)
result: no match ❌
```

### After (Fixed)

```
localStorage: anonId (from init)
cookie: set by server (httponly)
init endpoint: generates UUID, returns to frontend
create request: anonId in payload ← uses localStorage
fetch request: anonId in URL ← uses localStorage
result: same anonId for both → match! ✅
```
