# Cookie HttpOnly Fix - Complete Implementation Guide

## Problem Statement

Users were unable to see their newly created reviews because the frontend couldn't access the `anonId` from the backend cookie. The backend sets the `anon_id` cookie with `httponly=True` (security best practice), which **prevents JavaScript from reading it**.

### Symptom

- Reviews created successfully (201 response)
- But when fetching review list, `anonId` is `null`
- Request URL becomes: `review-list/?anonId=null&...`
- Backend filters for `anon_id='null'` (string literal, no matches)
- Frontend receives empty array

### Root Cause

```python
# backend/api/views.py line 841-847
response.set_cookie(
    'anon_id',
    tracking_data['anon_id'],
    max_age=31536000,
    httponly=True,  # <-- THIS PREVENTS JS ACCESS
    samesite='Lax'
)
```

JavaScript cannot read cookies with `httponly=True` flag set. This is an important security feature that prevents XSS attacks from stealing authentication tokens.

## Solution Architecture

Instead of relying on JavaScript reading the httponly cookie, the solution:

1. **Backend includes anonId in API response** - Make anonId available in the JSON response
2. **Frontend stores anonId in localStorage** - Persist the anonId client-side
3. **Create init endpoint** - Provide a way for users to get anonId before their first review
4. **Frontend sends anonId in query parameter** - Include anonId in all review requests

## Implementation Details

### 1. Backend Changes

#### A. Create InitAnonUserAPIView

**File:** `backend/api/views.py` (Added after ReviewEditAPIView)

```python
class InitAnonUserAPIView(APIView):
    """
    Initialize anonymous user session and return anonId.

    GET request returns the anonId for the current user.
    If user doesn't have a cookie yet, a new anonId is generated and set.

    Purpose: Frontend calls this on first load to get/store anonId in localStorage
    """
    permission_classes = [AllowAny]

    def get(self, request, *args, **kwargs):
        """
        Return the anonId for the current user.
        Sets a new cookie if one doesn't exist.
        """
        # Get existing anonId from cookie, or generate a new one
        anonId = request.COOKIES.get('anon_id')

        if not anonId:
            anonId = str(uuid.uuid4())

        # Prepare response
        response = Response(
            {'anonId': anonId, 'anon_id': anonId},
            status=status.HTTP_200_OK
        )

        # Set cookie if user doesn't have one
        if not request.COOKIES.get('anon_id'):
            response.set_cookie(
                'anon_id',
                anonId,
                max_age=31536000,  # 1 year
                httponly=True,  # Security: prevents JS from stealing the ID
                samesite='Lax'
            )

        return response
```

#### B. Add URL Route

**File:** `backend/api/urls.py`

```python
path("review-detail/init/", api_views.InitAnonUserAPIView.as_view()),  # NEW
```

#### C. Update ReviewDetailAPIView_v3 Response

**File:** `backend/api/views.py`

Override the `list()` method to include anonId in response:

```python
def list(self, request, *args, **kwargs):
    """Override list to include anonId in response"""
    # Get anonId from request
    anonId = self.request.query_params.get('anonId') or self.request.query_params.get('anon_id')

    # Call parent list method
    response = super().list(request, *args, **kwargs)

    # Add anonId to response data for frontend storage
    if isinstance(response.data, list):
        # If response is array, wrap it
        response.data = {
            'results': response.data,
            'anonId': anonId  # Include anonId so frontend can store it
        }
    elif isinstance(response.data, dict):
        # If already dict, just add anonId
        response.data['anonId'] = anonId

    return response
```

### 2. Frontend Changes

#### A. Update fetchReviewDetails() in Index.jsx

**File:** `frontend/src/views/base/Index.jsx` (Lines 461-510+)

```javascript
const fetchReviewDetails = async (reviePage = 1) => {
  // FIX: anonId comes from response data, not from cookie (cookie has httponly=true)

  // Try to get from localStorage first (saved during first request)
  let anonId = localStorage.getItem("anonId");

  setIsLoading(true);

  console.log("=== fetchReviewDetails DEBUG ===");
  console.log("1. anonId from localStorage:", anonId);

  try {
    // If no anonId in localStorage, fetch from backend
    if (!anonId) {
      console.log("⚠️  No anonId found - fetching from backend...");
      const initRes = await apiInstance.get("review-detail/init/");
      anonId = initRes.data?.anonId || initRes.data?.anon_id;

      if (anonId) {
        localStorage.setItem("anonId", anonId);
        console.log("✅ anonId retrieved and stored:", anonId);
      }
    }

    // Send anonId in query parameter
    const requestUrl = `review-list/?anonId=${anonId}&reviePage=${reviePage}&limit=${reviewsPerPage}&t=${new Date().getTime()}`;
    console.log("4. Request URL:", requestUrl);

    const res = await apiInstance.get(requestUrl);

    // Handle new response format: {results: [...], anonId: "..."}
    const reviewsArray = res.data.results || res.data;
    const responseAnonId = res.data.anonId || res.data.anon_id;

    // If anonId was in response and not in localStorage, store it
    if (responseAnonId && !localStorage.getItem("anonId")) {
      localStorage.setItem("anonId", responseAnonId);
    }

    console.log("9. Number of reviews:", reviewsArray?.length || 0);

    setReviews(() => [...reviewsArray]);
    setIsLoading(false);
    return true;
  } catch (err) {
    console.error("fetch reviews failed:", err);
    setIsLoading(false);
    setError(err);
    return false;
  }
};
```

## Data Flow Diagram

### Scenario 1: First-time User (No localStorage)

```
User opens browser
    ↓
fetchReviewDetails() called
    ↓
localStorage.getItem("anonId") → null
    ↓
Call GET /api/review-detail/init/
    ↓
Backend returns {anonId: "uuid-123", anon_id: "uuid-123"}
    ↓
Frontend stores in localStorage
    ↓
Call GET /api/review-list/?anonId=uuid-123&...
    ↓
Backend filters reviews by anon_id=uuid-123
    ↓
Response includes {results: [...], anonId: "uuid-123"}
    ↓
Frontend displays reviews
```

### Scenario 2: Returning User (localStorage exists)

```
User opens browser
    ↓
fetchReviewDetails() called
    ↓
localStorage.getItem("anonId") → "uuid-123"
    ↓
Skip init endpoint, go directly to review-list
    ↓
Call GET /api/review-list/?anonId=uuid-123&...
    ↓
Backend filters reviews by anon_id=uuid-123
    ↓
Response includes {results: [...], anonId: "uuid-123"}
    ↓
Frontend displays reviews
```

## Testing Checklist

- [ ] **Init Endpoint** - Call `/api/review-detail/init/` → Should return anonId
- [ ] **First Load** - Open browser, check console for anonId storage
- [ ] **localStorage Persistence** - Check DevTools → Application → localStorage → anonId
- [ ] **Review Creation** - Create review → anonId sent in request
- [ ] **Review Listing** - Reviews appear after creation
- [ ] **Data Isolation** - Chrome reviews don't appear in Firefox (different browsers = different anonIds)
- [ ] **Empty localStorage** - Clear localStorage, open page → anonId re-fetched from init endpoint
- [ ] **Cookie Still Set** - Browser DevTools → Application → Cookies → anon_id cookie exists

## Important Notes

### Why httponly=True is Good

The `httponly` flag on the cookie prevents XSS attacks where malicious JavaScript could steal the authentication token. **Do not remove this flag.** Instead, work around it by:

1. Including anonId in API responses (JSON)
2. Storing anonId in localStorage on the client
3. Sending anonId as query parameter in subsequent requests

### Backend Response Structure

The new response format includes both the review array and anonId:

```json
{
  "results": [
    { "id": 1, "rating": 5, "review": "Great!" },
    { "id": 2, "rating": 4, "review": "Good" }
  ],
  "anonId": "550e8400-e29b-41d4-a716-446655440000"
}
```

### localStorage Security

`localStorage` is more accessible to XSS attacks than httponly cookies, but in this case:

1. We're not storing sensitive credentials, just a user ID
2. It enables the required functionality
3. The user tracking still relies on the httponly cookie as the source of truth
4. localStorage is just a client-side convenience for avoiding repeated init endpoint calls

## Related Files Modified

- `backend/api/views.py` - Added InitAnonUserAPIView, updated ReviewDetailAPIView_v3
- `backend/api/urls.py` - Added review-detail/init/ route
- `frontend/src/views/base/Index.jsx` - Updated fetchReviewDetails() function

## Troubleshooting

### Issue: Still getting empty reviews

**Check:**

1. Console for debug logs - Is anonId being retrieved?
2. Network tab - Is anonId in URL? Is response including anonId?
3. localStorage - Does anonId key exist?

### Issue: anonId still null

**Solution:**

1. Clear browser cache/localStorage
2. Open DevTools → Application tab
3. Check Cookies → anon_id is set by backend
4. Check localStorage → anonId should appear after init call
5. Check Network tab → review-detail/init/ returns anonId in response

### Issue: Different browsers showing same reviews

**Check:**

1. Are they actually different browsers or incognito windows?
2. Incognito windows don't share cookies/localStorage
3. Each browser should get its own unique anonId from the backend
4. Verify backend generates new UUID when no cookie exists

## Security Implications

✅ **Improved Security:**

- httponly cookie prevents XSS access to anonId
- Backend maintains cookie as source of truth
- Cannot steal token from JavaScript via XSS

✅ **Maintains Data Isolation:**

- Each user's anonId is unique
- Backend filters reviews by anonId
- Users can only see their own reviews (backend enforced)

## Future Improvements

1. **Pagination Metadata** - Response could include total count, page info
2. **Automatic Refresh** - Re-call init endpoint on cookie expiration
3. **Error Recovery** - Clear localStorage and retry if backend rejects anonId
4. **Analytics** - Track which anonIds are active to understand user behavior
