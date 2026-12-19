# Testing Guide: anonId Mismatch Fix

## Quick Start Testing

### Setup

```javascript
// Open DevTools console and run:
localStorage.clear();
```

Then either:

- Clear browser cookies manually
- OR close all browser windows and reopen
- OR use DevTools → Application → Cookies → Delete all

### Step-by-Step Test

**Step 1: Fresh Page Load**

```
1. Open application (after clearing localStorage + cookies)
2. Check Console for:
   ✅ "No anonId found - fetching from backend..."
   ✅ "anonId retrieved and stored: [UUID]"
   ✅ localStorage should now have "anonId" key
```

**Step 2: Create a Review**

```
1. Click "Create Review" on any visual
2. Fill out form and submit
3. Check Console for:
   ✅ "Payload check:" should include anon_id field
   ✅ "anonId stored from review creation response: [UUID]"
   ✅ "Review created successfully!" toast
4. Check DevTools → Application → localStorage:
   ✅ "anonId" key should still have same UUID
```

**Step 3: Review Appears**

```
1. Modal closes and page refreshes
2. Check Console for:
   ✅ "9. Number of reviews: 1" (or higher)
3. Check "What our clients say" section:
   ✅ Your review should appear with your name and rating
```

**Step 4: Verify Persistence**

```
1. Refresh page (F5)
2. Check Console:
   ✅ "1. anonId from localStorage: [UUID]" (same UUID as before)
   ✅ "9. Number of reviews: 1" (reviews still visible)
3. DevTools → Application:
   ✅ localStorage still has anonId
   ✅ anon_id cookie exists (httponly)
```

## Console Logs to Watch For

### Initial Page Load (Success Path)

```
=== fetchReviewDetails DEBUG ===
1. anonId from localStorage: null          ← First time, no localStorage
⚠️ No anonId found - fetching from backend...
✅ anonId retrieved and stored: [UUID]     ← Got from init endpoint
4. Request URL: review-list/?anonId=[UUID]...
5. API Response Data: {results: [...], anonId: '[UUID]'}
9. Number of reviews: 0                    ← Empty at first
```

### After Creating a Review

```
Payload check: {..., anon_id: '[UUID]', ...}
✅ anonId stored from review creation response: [UUID]
=== fetchReviewDetails DEBUG ===
1. anonId from localStorage: [UUID]        ← NOW it's here!
4. Request URL: review-list/?anonId=[UUID]...
9. Number of reviews: 1                    ← REVIEW APPEARS!
```

## Network Tab Verification

### Check these requests in DevTools → Network tab:

**1. review-detail/init/ (GET)**

```
Status: 200
Response: {
  "anonId": "d90ee1cf-dcd0-4f16-9ea2-fe670d026924",
  "anon_id": "d90ee1cf-dcd0-4f16-9ea2-fe670d026924"
}
```

**2. user/rate-generated-story/ (POST)**

```
Request Body:
{
  "anon_id": "d90ee1cf-dcd0-4f16-9ea2-fe670d026924",
  "visual": "[UUID]",
  "review": "Great product!",
  "rating": 5,
  "display_name": "John Doe",
  ...
}

Response: 201 Created
{
  "message": "Review created successfully",
  "anonId": "d90ee1cf-dcd0-4f16-9ea2-fe670d026924",
  "data": {...}
}
```

**3. review-list/?anonId=... (GET)**

```
URL: /api/review-list/?anonId=d90ee1cf-dcd0-4f16-9ea2-fe670d026924&...
Status: 200
Response: {
  "results": [
    {
      "id": 1,
      "rating": 5,
      "review": "Great product!",
      "display_name": "John Doe",
      ...
    }
  ],
  "anonId": "d90ee1cf-dcd0-4f16-9ea2-fe670d026924"
}
```

## Troubleshooting

### Issue: Still Getting Empty Reviews

**Check These (in order):**

1. **Console logs show anonId is null**

   ```
   1. anonId from localStorage: null
   ⚠️ No anonId found - fetching from backend...
   ❌ Could not get anonId from backend
   ```

   - **Cause:** init endpoint failed or not called
   - **Fix:** Check Network tab → review-detail/init/ request
   - **If 404:** Add URL route to urls.py
   - **If 500:** Check backend error logs

2. **Reviews appear but wrong count**

   ```
   9. Number of reviews: 0  ← Should be > 0
   ```

   - **Cause:** anonId mismatch or review created with different anonId
   - **Fix:** Clear all storage and start fresh
   - **Check:** Network tab → review-list request URL has correct anonId

3. **Payload doesn't have anon_id**

   ```
   Payload check: {review: "...", rating: 5, anon_id: undefined}
   ```

   - **Cause:** CreateReview not reading localStorage
   - **Fix:** Check if `const anonId = localStorage.getItem("anonId")` line exists
   - **Check:** localStorage has "anonId" key

4. **Response doesn't store anonId**
   ```
   ❌ No "anonId stored from review creation response" message
   ```
   - **Cause:** Backend not returning anonId in response
   - **Fix:** Check backend response wrapping has anonId field
   - **Check:** Network tab → rate-generated-story response includes anonId

### Issue: Different Browsers Show Same Reviews

**Check:**

1. Are you using actual different browsers or incognito windows?

   - Incognito windows don't use localStorage
   - Each browser should get unique anonId

2. Verify localStorage isolation:

   ```javascript
   // In Chrome: localStorage.getItem("anonId")
   // Should be different from Firefox: localStorage.getItem("anonId")
   ```

3. Check cookies are separate:
   - DevTools → Application → Cookies
   - Each browser should have different anon_id cookie

## Success Indicators

✅ **After first setup:**

- localStorage has "anonId" key
- Console shows "anonId retrieved and stored"
- anon_id cookie exists in DevTools

✅ **After creating review:**

- Console shows "anonId stored from review creation response"
- Same anonId in localStorage (didn't change)
- Network → review-list includes that anonId in URL
- Review appears in list

✅ **After refresh:**

- localStorage.getItem("anonId") returns same UUID
- Reviews still visible
- No "fetching from backend" message (because already in localStorage)

✅ **Different browsers:**

- Each has different localStorage anonId
- Each has different anon_id cookie
- Each sees only their own reviews

## Database Verification

If you need to check the database directly:

```sql
-- Check reviews table
SELECT id, anon_id, display_name, rating, review, created_at
FROM api_review
ORDER BY created_at DESC;

-- Check specific anonId
SELECT id, anon_id, display_name, rating
FROM api_review
WHERE anon_id = 'd90ee1cf-dcd0-4f16-9ea2-fe670d026924';
```

## Common Mistakes

❌ **DON'T:**

- Clear localStorage manually and expect reviews to appear (you lose the anonId!)
- Create review with one anonId, fetch with another
- Use cookie-only approach (cookies have httponly flag)

✅ **DO:**

- Use localStorage for anonId persistence
- Send anonId in both create and fetch requests
- Clear cookies, but let localStorage persist
- Test with fresh page after clearing cookies

## Performance Notes

- **First load:** Calls init endpoint (~50ms)
- **Subsequent loads:** Uses localStorage (instant)
- **Creating review:** Stores from response (~100ms)
- **Fetching reviews:** Includes anonId in request (automatic)

No performance issues expected!
