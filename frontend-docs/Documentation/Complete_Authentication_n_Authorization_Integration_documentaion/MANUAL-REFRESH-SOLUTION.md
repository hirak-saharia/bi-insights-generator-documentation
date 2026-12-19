# Manual Refresh Issue - Root Cause & Solutions

## 🔴 The Problem

After manual page refresh (F5), you see:

```
❌ Got 401: Token is blacklisted
❌ Token is blacklisted. Cannot recover
```

## 🔍 Root Cause Analysis

```
Timeline of the issue:

1. LOGIN (First time)
   └─ AccessToken A issued
   └─ RefreshToken 1 issued (stored in httpOnly cookie)

2. FIRST API REQUEST
   └─ Token A valid, request succeeds
   └─ Nothing happens to refresh token

3. MOUNT REFRESH (App restart or page refresh)
   └─ Browser sends cookie with RefreshToken 1
   └─ Backend: "Refresh token rotates"
   └─ New RefreshToken 2 issued
   └─ Old RefreshToken 1 BLACKLISTED (for security)
   └─ Frontend gets new AccessToken B
   └─ BUT: Cookie jar STILL HAS old RefreshToken 1

4. MANUAL PAGE REFRESH (F5)
   └─ JavaScript state cleared
   └─ React state: { accessToken: null }
   └─ Browser cookie: { refresh_token: 1 (OLD, BLACKLISTED) }

5. useEffect tries to restore session
   └─ Sends old RefreshToken 1 to backend
   └─ Backend: "Token 1 is blacklisted!"
   └─ Returns 401
   └─ dispatch(AUTH_FAILURE) - user logged out

6. USER CLICKS "Fetch Protected Data"
   └─ No access token in state
   └─ Request sent without authorization
   └─ Backend: 401 "No credentials"
   └─ Response interceptor tries to recover
   └─ Calls refresh with blacklisted RefreshToken 1 again
   └─ Backend: 401 "Token is blacklisted"
   └─ Cannot recover → User must login
```

## ✅ Solutions

### Solution 1: Prevent Token Rotation in Development (RECOMMENDED)

In `backend/settings.py`, change:

```python
SIMPLE_JWT = {
    ...
    'ROTATE_REFRESH_TOKENS': False,  # ← Disable rotation in dev
    'BLACKLIST_AFTER_ROTATION': False,
    ...
}
```

**Result:**

- Same refresh token used forever
- No blacklisting on rotation
- Manual refresh works perfectly
- More convenient for development
- Still secure enough for dev

**Note:** Keep rotation ON in production!

```python
# For production:
'ROTATE_REFRESH_TOKENS': True,
'BLACKLIST_AFTER_ROTATION': True,
```

### Solution 2: Accept Page Refresh Requires Login

This is the SECURE way (production standard):

- Page refresh clears tokens
- User must log in again
- Very secure but less convenient

**Implementation:** No code changes needed. Just accept this behavior.

### Solution 3: Store Refresh Token in State (DEV ONLY)

If you want seamless refresh without changing backend settings:

```javascript
// In auth.jsx login() action:
dispatch({
  type: "AUTH_SUCCESS",
  payload: {
    user: userData,
    token: token,
    refreshToken: refreshToken, // ← Keep in state
  },
});

// In useAxios response interceptor:
if (errorDetail.includes("blacklist")) {
  // Still have refreshToken in state
  // Try to send it in body instead of cookie
  const recovery = await axios.post(
    `${API_BASE_URL}user/auth/token/refresh/`,
    { refresh: refreshToken }, // ← Use state, not cookie
    { withCredentials: true },
  );
}
```

## 🎯 Recommended: Use Solution 1

**Disable token rotation in development:**

```python
# backend/settings.py

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=5),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    'ROTATE_REFRESH_TOKENS': False,  # ← Change this to False for dev
    'BLACKLIST_AFTER_ROTATION': False,  # ← Change this to False for dev
    ...
}
```

**Then test:**

```
1. Login ✅
2. Manual page refresh (F5) ✅
3. Click "Fetch Protected Data"
4. Should work without requiring login again! ✅
```

## 📊 Comparison of Solutions

| Solution               | Dev Experience | Security      | Effort   |
| ---------------------- | -------------- | ------------- | -------- |
| Disable rotation (Dev) | ✅ Perfect     | ✅ Acceptable | 1 line   |
| Accept re-login        | ⚠️ Annoying    | ✅✅ Best     | 0 lines  |
| Store refresh in state | ✅ Good        | ⚠️ Acceptable | 10 lines |

## 🔐 Security Note

**Why token rotation exists:**

- Every time you use refresh token, it rotates
- Old token immediately blacklisted
- If refresh token is stolen, attacker can't use it twice
- Very secure against token theft

**In development:**

- Token theft unlikely (localhost)
- Rotation just makes debugging annoying
- Safe to disable for dev convenience
- RE-ENABLE in production!

## ✅ What We Changed in Frontend

Added checks to not retry on blacklist errors:

```javascript
if (errorDetail.toLowerCase().includes("blacklist")) {
  console.error("❌ Token is blacklisted.");
  // Don't call logout() - it will fail anyway
  // Just return error
  return Promise.reject(error);
}
```

This prevents infinite loops trying to recover from unrecoverable errors.

## 🚀 Next Steps

### Quick Fix (Recommended):

1. Open `backend/settings.py`
2. Find `SIMPLE_JWT` section
3. Change:
   ```python
   'ROTATE_REFRESH_TOKENS': False,  # Dev only!
   'BLACKLIST_AFTER_ROTATION': False,  # Dev only!
   ```
4. Save and test

### Before Production:

1. Change back to:
   ```python
   'ROTATE_REFRESH_TOKENS': True,
   'BLACKLIST_AFTER_ROTATION': True,
   ```
2. Accept that page refresh requires re-login
3. Or store refresh token in secure way

## 📝 Production Behavior

In production with token rotation enabled:

```
Best practice: Page refresh = require login again
Reasoning:
- Refresh tokens are long-lived
- If user hasn't interacted in 5+ minutes, re-login is reasonable
- Much more secure than allowing stale tokens
- Mobile apps handle this naturally
```

## ✅ Summary

**Your issue is SOLVED by:**

1. Disabling token rotation in development (recommended)
2. OR accepting page refresh requires login (secure)
3. Frontend now handles blacklist errors gracefully

Choose your preferred solution based on your needs!
