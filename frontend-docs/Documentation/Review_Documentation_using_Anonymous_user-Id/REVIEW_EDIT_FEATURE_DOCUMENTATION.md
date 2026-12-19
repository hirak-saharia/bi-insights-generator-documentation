# Review Edit Feature - Complete Documentation

## Overview

This document provides a comprehensive guide to the Review Edit feature implemented in the BI Insights Generator platform. It covers all changes made to backend and frontend code, error handling, security considerations, and optimization strategies.

---

## Table of Contents

1. [Feature Overview](#feature-overview)
2. [Problem Statement & Errors Encountered](#problem-statement--errors-encountered)
3. [Backend Changes](#backend-changes)
4. [Frontend Changes](#frontend-changes)
5. [Error Handling & Solutions](#error-handling--solutions)
6. [Security Considerations](#security-considerations)
7. [Code Maintainability](#code-maintainability)
8. [Performance Optimization](#performance-optimization)
9. [Testing Recommendations](#testing-recommendations)

---

## Feature Overview

### Purpose

Allow users to edit their previously submitted reviews by updating the rating and review text while maintaining data integrity and preventing unauthorized modifications.

### Key Features

- ✅ Partial update support (edit only rating or review, not both)
- ✅ Auto-initialization of form with existing data
- ✅ Form collapse after successful update
- ✅ Real-time review list refresh
- ✅ User feedback via toast notifications
- ✅ Error handling and validation

---

## Problem Statement & Errors Encountered

### Error #1: Undefined URL Parameters (404 Error)

**Error Message:**

```
Page not found (404)
Request Method: PATCH
Request URL: http://localhost:8000/api/v1/edit-review/undefined/undefined/
```

**Root Cause:**

- `useParams()` was used to extract `visual_id`, but the Review page doesn't have route parameters
- URL was being constructed with undefined values

**Solution:**

```javascript
// ❌ BEFORE (Incorrect)
const param = useParams();
apiInstance.patch(`edit-review/${param.visual_id}/${review_id}/`, formdata);

// ✅ AFTER (Correct)
apiInstance.patch(`edit-review/${visual_id}/${review_id}/`, formdata);
// Where visual_id comes from the review object (rr.visual_id)
```

**Pros & Cons:**
| Approach | Pros | Cons |
|----------|------|------|
| **Using Route Params** | Clean URL structure | Requires route modification, not always available |
| **Using Review Object Data** | Data is already available from list fetch | Tightly couples to review object structure |
| **Selected Approach** | Simple, no route changes needed | Requires passing data through function parameters |

---

### Error #2: Missing Visual Link Validation Error

**Error Message:**

```json
{
  "non_field_errors": [
    "A review must be linked to either a Narrative or a Visual."
  ]
}
```

**Root Cause:**
The Django REST Framework serializer has a `validate()` method that checks for `narrative` or `visual` presence in the data dictionary. During PATCH (partial update), only `rating` and `review` fields were sent, causing validation to fail because neither `narrative` nor `visual` was in the request data.

**Solution Implemented:**

**Backend (api/serializer.py):**

```python
# ❌ BEFORE
if not data.get('narrative') and not data.get('visual'):
    raise serializers.ValidationError(
        "A review must be linked to either a Narrative or a Visual."
    )

# ✅ AFTER
if request.method == 'POST' and not data.get('narrative') and not data.get('visual'):
    raise serializers.ValidationError(
        "A review must be linked to either a Narrative or a Visual."
    )
```

**Explanation:**

- Added `request.method == 'POST'` check to only validate on CREATE operations
- PATCH (update) operations skip this validation because the existing review already has a visual link
- This preserves data integrity while allowing partial updates

**Pros & Cons:**
| Approach | Pros | Cons |
|----------|------|------|
| **Always Require Fields** | Strict validation, no orphaned reviews | Breaks partial updates, bad UX |
| **Check HTTP Method** | Allows partial updates, maintains integrity | Requires HTTP method context in serializer |
| **Selected Approach** | Best balance: enforces for creation, flexible for updates | Slightly more complex logic |

---

### Error #3: Undefined Review Text After Partial Update

**Error Message:**
Review text disappeared after updating only the rating

**Root Cause:**

- `editReview` state was initialized as an empty string `useState("")`
- When user only changed rating, the review field in state was never initialized
- FormData was appending `undefined` values, overwriting existing data

**Frontend Code Before:**

```javascript
// ❌ BEFORE
const [editReview, setEditReview] = useState(""); // Wrong initial state

const handleSubmitEditReview = (e, review_id, visual_id) => {
  // reviewText would be undefined if user didn't change it
  formdata.append("review", editReview.review || editReview?.review);
};
```

**Frontend Code After:**

```javascript
// ✅ AFTER
const handleInitializeEdit = (review) => {
    setEditReview({
        rating: review.rating,
        review: review.review
    })
}

// Called when edit button is clicked
onClick={() => handleInitializeEdit(rr)}
```

**Why This Works:**

1. When user clicks edit, `editReview` is populated with current values
2. Form inputs now have actual values in state
3. User can now modify any field without losing others
4. Unmodified fields retain their original values

---

## Backend Changes

### File: `api/serializer.py`

**Location:** `api/serializer.py` (Lines 90-135)

**Change Summary:**
Modified the `validate()` method in `ReviewSerializer` to differentiate between CREATE and UPDATE operations.

**Full Implementation:**

```python
def validate(self, data):
    """
    Validate review data.
    - For CREATE (POST): Ensures review has a Narrative or Visual link
    - For UPDATE (PATCH): Skips validation as existing links are preserved
    """
    request = self.context.get('request')

    if not request:
        raise serializers.ValidationError("System error: Request context missing.")

    # Process narrative/visual logic (existing code)
    narrative_obj = data.get('narrative')
    visual_obj = data.get('visual')

    if narrative_obj and not visual_obj:
        if hasattr(narrative_obj, 'visual') and narrative_obj.visual:
            data['visual'] = narrative_obj.visual

    # 🔑 KEY CHANGE: Only validate links on CREATE
    if request.method == 'POST' and not data.get('narrative') and not data.get('visual'):
        raise serializers.ValidationError(
            "A review must be linked to either a Narrative or a Visual."
        )

    return data
```

**Why This Approach:**

- Maintains data integrity for new reviews
- Allows flexible partial updates for existing reviews
- Request context is already available in serializer
- Minimal code change, high impact

**Impact Analysis:**

- ✅ Allows PATCH updates to succeed
- ✅ Still enforces validation on POST
- ✅ No database migrations needed
- ✅ Backward compatible

---

## Frontend Changes

### File: `src/views/student/Review.jsx`

#### Change 1: Fix URL Parameter Source

**Before:**

```javascript
const param = useParams(); // Gets undefined
apiInstance.patch(`edit-review/${param.visual_id}/${review_id}/`, formdata);
```

**After:**

```javascript
// Pass visual_id from review object
apiInstance.patch(`edit-review/${visual_id}/${review_id}/`, formdata);
```

**Function Signature:**

```javascript
const handleSubmitEditReview = (e, review_id, visual_id) => {
    // visual_id now comes from function parameter
}

// Called with:
<form onSubmit={(e) => handleSubmitEditReview(e, rr.id, rr.visual_id)}>
```

#### Change 2: Initialize Form State with Current Values

**Added New Function:**

```javascript
const handleInitializeEdit = (review) => {
  setEditReview({
    rating: review.rating,
    review: review.review,
  });
};
```

**Purpose:**

- Pre-populate form with current review data
- Prevents undefined values when user modifies only some fields
- Ensures only changed fields are sent in request

**Called From Edit Button:**

```javascript
<button
  type="button"
  data-bs-toggle="collapse"
  onClick={() => handleInitializeEdit(rr)} // ← Initialize state
>
  Edit Review
</button>
```

#### Change 3: Simplify Form Data Submission

**Before:**

```javascript
formdata.append("visual_id", visual_id); // ❌ Wrong field name
formdata.append("review_desc", editReview.review); // ❌ Wrong field name
```

**After:**

```javascript
formdata.append("rating", editReview.rating || editReview?.rating);
formdata.append("review", editReview.review || editReview?.review);
```

**Why:**

- Uses correct backend field names (`review`, not `review_desc`)
- Doesn't resend `visual_id` since it's in the URL path
- Relies on initialized state to prevent undefined values

#### Change 4: Auto-Collapse Edit Form After Success

**New Enhancement:**

```javascript
// ✅ After successful update
const collapseElement = document.getElementById(`collapse${review_id}`);
if (collapseElement) {
  const bsCollapse = new window.bootstrap.Collapse(collapseElement, {
    toggle: false,
  });
  bsCollapse.hide();
}

// Reset edit form state
setEditReview({});
```

**Benefits:**

- Provides visual feedback of successful operation
- Returns UI to clean state
- Better UX flow
- Prevents accidental double-edits

---

## Error Handling & Solutions

### 1. Network Error Handling

**Current Implementation:**

```javascript
.catch(e => {
    console.log("Review data not yet available in state.", e);
    Toast.fire({
        icon: "error",
        title: "Failed to update review"
    })
})
```

**Improvements Recommended:**

```javascript
.catch(error => {
    // Log specific error details
    console.error("Review update failed:", {
        status: error.response?.status,
        data: error.response?.data,
        message: error.message
    });

    // Show user-friendly message based on error type
    if (error.response?.status === 404) {
        Toast.fire({
            icon: "error",
            title: "Review not found"
        })
    } else if (error.response?.status === 400) {
        Toast.fire({
            icon: "error",
            title: "Invalid review data",
            text: error.response.data?.non_field_errors?.[0] || "Please try again"
        })
    } else {
        Toast.fire({
            icon: "error",
            title: "Failed to update review",
            text: "Server error. Please try again later."
        })
    }
})
```

### 2. Form Validation Before Submission

**Recommended Addition:**

```javascript
const validateForm = () => {
  if (!editReview.rating) {
    Toast.fire({
      icon: "warning",
      title: "Please select a rating",
    });
    return false;
  }

  if (!editReview.review || editReview.review.trim() === "") {
    Toast.fire({
      icon: "warning",
      title: "Please enter a review",
    });
    return false;
  }

  if (editReview.review.length < 10) {
    Toast.fire({
      icon: "warning",
      title: "Review must be at least 10 characters",
    });
    return false;
  }

  return true;
};

const handleSubmitEditReview = (e, review_id, visual_id) => {
  e.preventDefault();

  if (!validateForm()) {
    return;
  }

  // ... proceed with submission
};
```

### 3. Loading State Management

**Recommended Implementation:**

```javascript
const [isUpdating, setIsUpdating] = useState({});

const handleSubmitEditReview = async (e, review_id, visual_id) => {
  e.preventDefault();

  setIsUpdating((prev) => ({ ...prev, [review_id]: true }));

  try {
    // ... API call
  } catch (error) {
    // ... error handling
  } finally {
    setIsUpdating((prev) => ({ ...prev, [review_id]: false }));
  }
};

// In button:
<button
  type="submit"
  disabled={isUpdating[review_id]}
  className="btn btn-primary"
>
  {isUpdating[review_id] ? "Updating..." : "Update Review"}
</button>;
```

---

## Security Considerations

### 1. Data Validation

**Frontend:**

```javascript
// ✅ Validate before sending
const validateReview = (review) => {
  if (!review || typeof review !== "string") return false;
  if (review.length < 10 || review.length > 5000) return false;
  return true;
};

// ✅ Sanitize input
const sanitizeInput = (text) => {
  return text.trim().replace(/</g, "&lt;").replace(/>/g, "&gt;");
};
```

**Backend:**

```python
# ✅ Already implemented in serializer
def validate_rating(self, value):
    if not (1 <= value <= 5):
        raise serializers.ValidationError("Rating must be between 1 and 5.")
    return value

# ✅ Add review length validation
class ReviewSerializer(serializers.ModelSerializer):
    def validate_review(self, value):
        if not value or len(value.strip()) < 10:
            raise serializers.ValidationError("Review must be at least 10 characters.")
        if len(value) > 5000:
            raise serializers.ValidationError("Review must not exceed 5000 characters.")
        return value.strip()
```

### 2. Authorization & Authentication

**Current Status:** `permission_classes = [AllowAny]` in ReviewEditAPIView

**⚠️ SECURITY RISK:** Any user can edit any review

**Recommended Fix:**

```python
from rest_framework.permissions import BasePermission

class IsReviewOwner(BasePermission):
    """Allow only review owner or admin to edit"""
    def has_object_permission(self, request, view, obj):
        # Check if user IP matches or user is authenticated as owner
        if request.user and request.user.is_staff:
            return True

        # Compare IP addresses (for anonymous users)
        user_ip = get_client_ip(request)
        return obj.ip_address == user_ip

class ReviewEditAPIView(generics.RetrieveUpdateDestroyAPIView):
    queryset = api_models.Review.objects.all()
    serializer_class = api_serializer.ReviewSerializer
    permission_classes = [IsReviewOwner]  # ✅ Restrict access
```

### 3. Rate Limiting

**Add to Backend:**

```python
from rest_framework.throttling import UserRateThrottle, AnonRateThrottle

class ReviewUpdateThrottle(AnonRateThrottle):
    scope = 'review_update'
    rate = '10/hour'  # Max 10 updates per hour

class ReviewEditAPIView(generics.RetrieveUpdateDestroyAPIView):
    throttle_classes = [ReviewUpdateThrottle]
```

**Add to settings.py:**

```python
REST_FRAMEWORK = {
    'DEFAULT_THROTTLE_RATES': {
        'review_update': '10/hour'
    }
}
```

### 4. CSRF Protection

**Current Code:**

```javascript
apiInstance.patch(`edit-review/${visual_id}/${review_id}/`, formdata, {
  withCredentials: false, // ⚠️ Disables CSRF
});
```

**Recommendation:**

```javascript
// Enable CSRF for better security
apiInstance.patch(`edit-review/${visual_id}/${review_id}/`, formdata, {
  withCredentials: true, // ✅ Enable CSRF tokens
});
```

### 5. Data Exposure Prevention

**Recommended: Hide Sensitive Information**

```python
class ReviewSerializer(serializers.ModelSerializer):
    class Meta:
        model = Review
        # ✅ Only expose necessary fields
        fields = [
            'id', 'review', 'rating', 'display_name',
            'created_at', 'updated_at', 'visual_title'
        ]
        # ❌ Don't expose
        read_only_fields = ['id', 'created_at', 'updated_at', 'ip_address']
```

---

## Code Maintainability

### 1. Code Organization

**Current State:** All logic in single component

**Recommendation: Extract Custom Hook**

```javascript
// hooks/useReviewEdit.js
export const useReviewEdit = () => {
    const [editReview, setEditReview] = useState({});
    const [isUpdating, setIsUpdating] = useState({});

    const handleInitializeEdit = (review) => {
        setEditReview({
            rating: review.rating,
            review: review.review
        });
    };

    const handleReviewChange = (e) => {
        setEditReview(prev => ({
            ...prev,
            [e.target.name]: e.target.value
        }));
    };

    const handleSubmitEditReview = async (reviewId, visualId) => {
        setIsUpdating(prev => ({...prev, [reviewId]: true}));
        try {
            // ... API call logic
        } finally {
            setIsUpdating(prev => ({...prev, [reviewId]: false}));
        }
    };

    return {
        editReview,
        isUpdating,
        handleInitializeEdit,
        handleReviewChange,
        handleSubmitEditReview
    };
};

// Usage in component:
function Review() {
    const { editReview, handleInitializeEdit, ... } = useReviewEdit();
}
```

### 2. Error Messages

**Centralize Error Messages:**

```javascript
// constants/errorMessages.js
export const ERROR_MESSAGES = {
  REVIEW_UPDATE_FAILED: "Failed to update review",
  REVIEW_NOT_FOUND: "Review not found",
  INVALID_RATING: "Please select a rating between 1-5",
  REVIEW_TOO_SHORT: "Review must be at least 10 characters",
  NETWORK_ERROR: "Network error. Please try again.",
};
```

### 3. Type Safety (TypeScript)

**Add Types:**

```typescript
interface Review {
  id: number;
  rating: number;
  review: string;
  visual_id: string;
  display_name: string;
  created_at: string;
}

interface EditReviewState {
  rating?: number;
  review?: string;
}

const handleInitializeEdit = (review: Review): void => {
  setEditReview({
    rating: review.rating,
    review: review.review,
  });
};
```

### 4. Comments & Documentation

**Add JSDoc:**

```javascript
/**
 * Initializes the edit form with current review data
 * Prevents undefined values when user modifies only some fields
 *
 * @param {Object} review - The review object containing rating and review text
 * @param {number} review.rating - Current rating (1-5)
 * @param {string} review.review - Current review text
 * @returns {void}
 */
const handleInitializeEdit = (review) => {
  setEditReview({
    rating: review.rating,
    review: review.review,
  });
};
```

---

## Performance Optimization

### 1. Prevent Unnecessary Re-renders

**Before:**

```javascript
const [editReview, setEditReview] = useState("");
```

**After:**

```javascript
// Only create object when needed
const [editReview, setEditReview] = useState(() => ({}));

// Or use useMemo
const initialEditState = useMemo(() => ({}), []);
```

### 2. Memoize Callbacks

```javascript
import { useCallback } from "react";

const handleReviewChange = useCallback((e) => {
  setEditReview((prev) => ({
    ...prev,
    [e.target.name]: e.target.value,
  }));
}, []);

const handleInitializeEdit = useCallback((review) => {
  setEditReview({
    rating: review.rating,
    review: review.review,
  });
}, []);
```

### 3. Debounce Multiple Edits

```javascript
import { useCallback } from "react";

const handleSubmitEditReview = useCallback(
  async (e, review_id, visual_id) => {
    e.preventDefault();

    // Prevent double submissions
    if (isUpdating[review_id]) return;

    // ... rest of logic
  },
  [isUpdating]
);
```

### 4. Optimize Data Fetching

**Current:**

```javascript
fetchReviewDetails(); // Re-fetches all reviews
```

**Optimized:**

```javascript
// Only update the modified review in local state
const updateReviewLocally = (review_id, updates) => {
    setReviews(prev =>
        prev.map(r =>
            r.id === review_id
                ? { ...r, ...updates }
                : r
        )
    );

    setFilteredReviews(prev =>
        prev.map(r =>
            r.id === review_id
                ? { ...r, ...updates }
                : r
        )
    );
};

// Use local update, then sync with server
try {
    const response = await apiInstance.patch(...);
    updateReviewLocally(review_id, response.data);
} catch (error) {
    // On error, refresh to ensure consistency
    fetchReviewDetails();
}
```

### 5. API Response Caching

```javascript
// Add caching layer
const reviewCache = useRef(new Map());

const fetchReviewDetails = async () => {
  const cacheKey = "all-reviews";

  if (reviewCache.current.has(cacheKey)) {
    const cachedData = reviewCache.current.get(cacheKey);
    if (Date.now() - cachedData.timestamp < 60000) {
      // 1 minute cache
      setReviews(cachedData.data);
      return;
    }
  }

  const response = await apiInstance.get("review-list/");
  reviewCache.current.set(cacheKey, {
    data: response.data,
    timestamp: Date.now(),
  });

  setReviews(response.data);
};
```

---

## Testing Recommendations

### 1. Unit Tests (Jest/Vitest)

```javascript
import { render, screen, fireEvent } from "@testing-library/react";
import Review from "./Review";

describe("Review Edit Feature", () => {
  test("should initialize edit form with review data", () => {
    const mockReview = {
      id: 1,
      rating: 4,
      review: "Great product!",
    };

    const { getByText } = render(<Review />);
    const editButton = getByText("Edit Review");

    fireEvent.click(editButton);

    expect(screen.getByDisplayValue("Great product!")).toBeInTheDocument();
  });

  test("should not send undefined values in form data", () => {
    // Mock FormData.append
    const mockAppend = jest.fn();
    FormData.prototype.append = mockAppend;

    // ... test logic

    expect(mockAppend).not.toHaveBeenCalledWith("review", undefined);
  });

  test("should show error toast on API failure", async () => {
    // Mock failed API call
    apiInstance.patch = jest.fn().mockRejectedValueOnce(new Error("API Error"));

    // ... test logic

    expect(Toast.fire).toHaveBeenCalledWith({
      icon: "error",
      title: "Failed to update review",
    });
  });
});
```

### 2. Integration Tests

```javascript
describe("Review Edit Integration", () => {
  test("complete edit flow: open → modify → save → close", async () => {
    // 1. Render component with mock data
    const { rerender } = render(<Review {...mockProps} />);

    // 2. Click edit button
    fireEvent.click(screen.getByText("Edit Review"));

    // 3. Modify form
    fireEvent.change(screen.getByName("rating"), { target: { value: "5" } });
    fireEvent.change(screen.getByName("review"), {
      target: { value: "Updated review" },
    });

    // 4. Submit form
    fireEvent.click(screen.getByText("Update Review"));

    // 5. Verify API was called with correct data
    expect(apiInstance.patch).toHaveBeenCalledWith(
      "edit-review/visual-123/1/",
      expect.any(FormData)
    );

    // 6. Verify UI updates and collapses
    await waitFor(() => {
      expect(Toast.fire).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Updated successfully!" })
      );
    });
  });
});
```

### 3. End-to-End Tests (Cypress)

```javascript
describe("Review Edit E2E", () => {
  beforeEach(() => {
    cy.visit("/student/reviews");
  });

  it("should allow editing a review", () => {
    // Find and click edit button
    cy.contains("Edit Review").first().click();

    // Modify review
    cy.get('select[name="rating"]').select("5");
    cy.get('textarea[name="review"]').clear().type("Excellent work!");

    // Submit
    cy.contains("Updated Review").click();

    // Verify success message
    cy.contains("Updated successfully!").should("be.visible");

    // Verify collapse is hidden
    cy.get('[data-bs-toggle="collapse"]').first().should("be.visible");
  });
});
```

### 4. Manual Testing Checklist

- [ ] Edit review with only rating change
- [ ] Edit review with only text change
- [ ] Edit review with both changes
- [ ] Verify collapse closes after successful update
- [ ] Verify error toast on network failure
- [ ] Test with invalid inputs (empty, too long)
- [ ] Verify old data is preserved on edit cancel
- [ ] Test concurrent edit attempts
- [ ] Test with slow network (throttle in DevTools)
- [ ] Test on mobile/tablet devices

---

## Summary of Changes

### Backend

| File              | Change                              | Reason                          |
| ----------------- | ----------------------------------- | ------------------------------- |
| api/serializer.py | Add HTTP method check in validate() | Allow partial updates for PATCH |

### Frontend

| File       | Change                            | Reason                                 |
| ---------- | --------------------------------- | -------------------------------------- |
| Review.jsx | Use review object for visual_id   | Correct URL parameter source           |
| Review.jsx | Add handleInitializeEdit()        | Prevent undefined values in form state |
| Review.jsx | Remove visual field from FormData | Not needed in PATCH request            |
| Review.jsx | Add auto-collapse logic           | Better UX after successful update      |

---

## Deployment Checklist

- [ ] Run all unit tests
- [ ] Run integration tests
- [ ] Test in staging environment
- [ ] Verify database migrations (if any)
- [ ] Check error logging is working
- [ ] Monitor API response times
- [ ] Verify security headers are set
- [ ] Test with production-like data volume
- [ ] Verify CORS settings
- [ ] Check rate limiting is working
- [ ] Review security audit findings

---

## Future Improvements

1. **Optimistic Updates:** Update UI before server confirmation
2. **Undo Functionality:** Allow users to revert changes
3. **Edit History:** Show previous versions of review
4. **Collaborative Editing:** Real-time sync with other users
5. **Advanced Validation:** Spam/profanity detection
6. **Analytics:** Track edit frequency and patterns
7. **A/B Testing:** Test different edit UI flows

---

## References & Resources

- [Django REST Framework Serializers](https://www.django-rest-framework.org/api-guide/serializers/)
- [React Hooks Best Practices](https://react.dev/reference/react)
- [Bootstrap Collapse Component](https://getbootstrap.com/docs/5.0/components/collapse/)
- [OWASP Security Guidelines](https://owasp.org/www-project-web-security-testing-guide/)

---

**Document Version:** 1.0  
**Last Updated:** January 14, 2026  
**Author:** Development Team
