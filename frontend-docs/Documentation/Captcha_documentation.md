# CAPTCHA Component Documentation

## Overview

This document covers the core functions, edge cases, and recommended maintenance practices for the custom CAPTCHA modal/component, including all critical logic for refresh, attempt, lockout, and error handling.

---

## fetchImageCaptcha

Handles all async captcha image fetches, ref management, and refresh count logic.

### Edge Cases and Best Practices

- **Initial Load (first mount):** Call with `fetchImageCaptcha(true)` so the initial challenge does **not** decrement user refreshes. Use a `useRef` guard to avoid double-load in StrictMode.
- **Refresh Limit Guard:** All refreshes (manual/auto) after initial load check `refreshCount < REFRESH_LIMIT` before fetching.
- **Aborted & Overlapping Requests:** Only increments count for non-aborted, latest requests. All stale requests revoke URL objects to clean memory.
- **In-flight Request Management:** Aborts currently running fetches before starting a new one. Uses `fetchInProgressRef` to prevent duplicates.
- **StrictMode:** Guard with `useRef` to prevent race/double-increment on dev double-render.
- **Functional State Updates:** Always use updater forms, e.g., `setRefreshCount(count => count + 1)`.

### Initial Load useEffect Example

const initialLoadDoneRef = useRef(false);
useEffect(() => {
if (!initialLoadDoneRef.current) {
initialLoadDoneRef.current = true;
fetchImageCaptcha(true); // skipIncrement=true
}
}, [fetchImageCaptcha]);

---

---

## handleRefresh

Triggers a new user-initiated captcha challenge.

### Edge Cases and Best Practices

- **Refresh Limit Enforcement**: Checks `refreshCount < REFRESH_LIMIT`; disables UI and blocks fetch if limit reached.
- **Cooldown Timer**: Disables button/color for a cooldown period after refresh, resolves correctly on unmount/remount.
- **Error Handling**: If refresh fails, does **not** increment count. Shows clear error message.
- **UI Feedback**: Last refresh triggers color change ("orange").

### Example Cooldown useEffect

useEffect(() => {
if (cooldownSecondsLeft <= 0) {
setRefreshDisabled(false);
return;
}
const timerId = setTimeout(() => setCooldownSecondsLeft(cooldownSecondsLeft - 1), 1000);
return () => clearTimeout(timerId);
}, [cooldownSecondsLeft]);

---

## handleSubmit

Handles user attempts for verification and all lockout/error state management.

### Edge Cases and Best Practices

- **Immediate Lockout on Final Attempt/Refresh**: If both attempts _and_ refreshes are exhausted when a failed attempt is submitted, hard lockout message and disables happen instantly.
- **Cooldown Lockout**: If only attempts are used up, but refreshes remain, sets timer lockout (e.g., 60s) and disables UI.
- **Blank Input Block**: Prevents submission if input value is empty.
- **Functional Updater**: Always use functional updater for `setAttemptCount` to reliably compute new value.
- **Error/Success Handling**: Success resets attempt/lockout; network/backend errors are surfaced clearly.

### Example Failure Handling Block

setAttemptCount(prevAttempt => {
const newAttempt = prevAttempt + 1;
const attemptsLeft = ATTEMPT_LIMIT - newAttempt;
const refreshesLeft = REFRESH_LIMIT - refreshCount;
if (attemptsLeft === 0 && refreshesLeft === 0) {
setMessage("Too many attempts. You are locked out. Please refresh the page to try again.");
setLockout(true);
setLockoutSecondsLeft(0);
setRefreshDisabled(true);
setSubmitDisabled(true);
setInputDisabled(true);
if (captchaImageUrl) URL.revokeObjectURL(captchaImageUrl);
setCaptchaImageUrl(null);
return newAttempt;
}
// Cooldown block if attempts exhausted but refresh remains...
return newAttempt;
});

---

## When backend is not connected or network error:

    * Edge Cases Handled
         - Backend unavailable, server down, network error:
            - Shows "Cannot connect to the server. Please check your network or backend connection."

         - Timeout:
            - Shows "Request timed out. Please check your internet connection or try again later."

         - 429 Too Many Requests:
            - Shows backend rate limiting error.

         - Unknown error:
            - Shows "Server is unavailable or an unknown error occurred. Please try again later."

## Additional Notes

- **Memory/Cleanup**: Always revoke object URLs and clear timeouts on unmount for all fetch/request/URL logic.
- **Accessibility**: Ensure all input/buttons support keyboard nav and screen reader labeling.
- **Future Improvements**: Consider analytics, i18n, better state modularity, and visual/haptic feedback for cooldown/lockout states.

---

## Maintenance Checklist

- Audit for any direct refresh/increment outside `fetchImageCaptcha`.
- Check all UI disables against both backend logic and security.
- Confirm all error states and UX feedback messages.
- Review async/race protections every update.

---
