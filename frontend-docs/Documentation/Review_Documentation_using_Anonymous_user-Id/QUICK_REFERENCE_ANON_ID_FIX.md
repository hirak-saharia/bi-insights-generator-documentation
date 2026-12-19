# Quick Reference: anonId Cookie Fix

## What Was Wrong

- Backend sets `anon_id` cookie with `httponly=True` (security feature)
- JavaScript cannot read httponly cookies (XSS protection)
- Frontend couldn't get anonId from cookie
- Reviews endpoint returned empty because anonId was null

## What We Fixed

1. Backend returns anonId in JSON response
2. Frontend stores it in localStorage
3. Frontend sends it in query parameters
4. Created init endpoint for first-time users

## Three Changes Made

### 1. Backend: New InitAnonUserAPIView

**File:** `backend/api/views.py`

- Returns anonId to frontend
- Sets cookie if user doesn't have one
- Endpoint: `/api/review-detail/init/`

### 2. Backend: Updated ReviewDetailAPIView_v3.list()

**File:** `backend/api/views.py`

- Wraps response to include anonId
- Format: `{results: [...], anonId: "..."}`

### 3. Frontend: Updated fetchReviewDetails()

**File:** `frontend/src/views/base/Index.jsx`

- Gets anonId from localStorage
- Falls back to init endpoint
- Sends anonId in query param
- Extracts anonId from response

## Test It

1. Clear localStorage: `localStorage.clear()`
2. Open page
3. Check console logs
4. Verify anonId appears in localStorage
5. Create a review
6. Review should appear in "What our clients say"

## How It Works Now

```
User opens browser
  → fetchReviewDetails() runs
  → Check localStorage for anonId
  → If missing → Call /api/review-detail/init/ → Get anonId → Store in localStorage
  → Call /api/review-list/?anonId=...
  → Backend returns reviews filtered by that anonId
  → Frontend displays reviews
```

## File Changes Summary

| File                                | Added                                   | Purpose                         |
| ----------------------------------- | --------------------------------------- | ------------------------------- |
| `backend/api/views.py`              | InitAnonUserAPIView                     | Provide anonId                  |
| `backend/api/views.py`              | list() method in ReviewDetailAPIView_v3 | Include anonId in response      |
| `backend/api/urls.py`               | review-detail/init/ path                | Enable init endpoint            |
| `frontend/src/views/base/Index.jsx` | Updated fetchReviewDetails()            | Implement localStorage strategy |

## Related Issues Solved

- ✅ Users can see newly created reviews
- ✅ Data isolation works (different browsers see different reviews)
- ✅ anonId available to frontend without compromising security
- ✅ httponly cookie security still maintained

## For Developers

When adding new review endpoints:

1. Always send anonId in query parameter
2. Backend will extract it with: `self.request.query_params.get('anonId')`
3. Filter reviews with: `.filter(anon_id=anonId)`
4. Never rely on JavaScript reading the httponly cookie directly
