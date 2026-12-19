# Fix: Add anonId to Review Edit Request

## Problem

When trying to edit a review from the `/users/reviews` page, the update request was returning 404:

```
PATCH http://localhost:8000/api/v1/edit-review/d662ae34-9ddf-450e-8cff-9157efa17232/63/ 404 (Not Found)
```

Error shown: "Review data not yet available in state."

## Root Cause

The backend's `ReviewEditAPIView.get_queryset()` filters reviews by anonId:

```python
def get_queryset(self):
    anonId = self.request.query_params.get('anonId') or self.request.query_params.get('anon_id')
    if not anonId:
        return api_models.Review.objects.none()
    return api_models.Review.objects.filter(anon_id=anonId)
```

Without anonId parameter, the queryset is empty → Review not found → 404

## Solution

Updated `handleSubmitEditReview()` in `Review.jsx` to include anonId in the edit request URL.

**File:** `frontend/src/views/student/Review.jsx` (Lines 197-242)

**Changes:**

1. Get anonId from localStorage: `const anonId = localStorage.getItem("anonId");`
2. Build URL with anonId: `const editUrl = `edit-review/${visual_id}/${review_id}/?anonId=${anonId}`;`
3. Use this URL in PATCH request
4. Log the URL for debugging

**Before:**

```jsx
await apiInstance.patch(`edit-review/${visual_id}/${review_id}/`, formdata, {
  withCredentials: false,
});
```

**After:**

```jsx
const anonId = localStorage.getItem("anonId");
const editUrl = `edit-review/${visual_id}/${review_id}/?anonId=${anonId}`;
console.log("Edit URL:", editUrl);
await apiInstance.patch(editUrl, formdata, { withCredentials: false });
```

## How It Works Now

### Before (Broken)

```
1. Click "Edit Review"
2. Submit edit form
3. PATCH /edit-review/[visual_id]/[id]/ ← No anonId
4. Backend filters by anonId=undefined
5. Review not found in filtered queryset
6. 404 error ❌
```

### After (Fixed)

```
1. Click "Edit Review"
2. Submit edit form
3. PATCH /edit-review/[visual_id]/[id]/?anonId=[UUID] ← anonId included!
4. Backend filters by anonId=[UUID]
5. Review found in queryset
6. Update succeeds ✅
```

## Testing

### Test: Edit Review

1. Navigate to `/users/reviews`
2. Click "Edit Review" button on your review
3. Change rating or review text
4. Click "Update"
5. Check console: Should see "Edit URL: edit-review/[uuid]/[id]/?anonId=[uuid]"
6. Review should update successfully
7. Toast shows: "Updated successfully!" ✅

### Test: Verify Isolation

1. Different browser shouldn't be able to edit your reviews
   - Different anonId → different filtered queryset
   - 404 when trying to edit other user's reviews ✅

## Files Modified

✅ `frontend/src/views/student/Review.jsx` (Lines 197-242)

## Related Changes

This is part of the anonId data isolation implementation:

- ✅ Review creation includes anonId
- ✅ Review fetching includes anonId
- ✅ Review editing includes anonId (NEW)

All review operations now properly filter by anonId for security and data isolation.
