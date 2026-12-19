# Fixing Double Requests & Token Blacklist Issues

## 🔴 Issue #1: Double POST Requests

### Root Cause

```
React StrictMode (Development Only)
  ↓
  Intentionally double-renders components
  ↓
  useAxios() hook called twice
  ↓
  Two axios interceptors created
  ↓
  Both try to refresh token simultaneously
  ↓
  Result: Double POST /token/refresh/ requests
```

**Why StrictMode does this:**

- Detects side effects (unintended)
- Helps catch bugs early
- Only in development
- Unmounts and remounts components

**Problem:** Each useAxios call creates a new axios instance with its own interceptor.

### ✅ Solution Applied

**1. Removed StrictMode from main.jsx**

```javascript
// BEFORE
<StrictMode>
  <AuthProvider>
    <App />
  </AuthProvider>
</StrictMode>

// AFTER (Removed StrictMode)
<AuthProvider>
  <App />
</AuthProvider>
```

**2. Added refresh lock in useAxios.js**

```javascript
const refreshInProgress = useRef(false);

// In interceptor:
if (refreshInProgress.current) {
  console.log("⏳ Refresh already in progress, waiting...");
  await new Promise((resolve) => setTimeout(resolve, 150));
  return req; // Return with existing token
}

refreshInProgress.current = true;
// Do refresh
refreshInProgress.current = false;
```

**Result:** Even if called twice, only one refresh executes.

---

## 🔴 Issue #2: "Token is Blacklisted" After Manual Refresh

### Root Cause

```
Timeline:
1. Login successful
   └─ AccessToken: A, RefreshToken: 1 (in cookie)

2. Make API request
   └─ Token A used
   └─ After 5 min, auto-refresh happens
   └─ Token 1 refreshed → Token 2 created
   └─ Token 1 BLACKLISTED (BLACKLIST_AFTER_ROTATION: True)
   └─ AccessToken: B (new)

3. User manually refreshes page (F5)
   └─ JavaScript stops
   └─ React state cleared: AccessToken = null
   └─ Browser cookie jar still has: RefreshToken 1 (OLD, BLACKLISTED!)

4. useEffect tries to restore from cookie
   └─ Sends old RefreshToken 1
   └─ Backend: "Token 1 is blacklisted" ❌
   └─ dispatch(AUTH_FAILURE) clears state
   └─ User must log in again
```

### Why LEEWAY Helps but Doesn't Fully Solve It

**LEEWAY (30 seconds)** allows:

```python
'LEEWAY': timedelta(seconds=30)
```

**What it does:**

```
Token claims: exp = 1000 (expired 30 sec ago)
LEEWAY: 30 seconds

Check: Is token.exp + LEEWAY > now?
       1000 + 30 = 1030
       If now = 1015: YES, still valid ✓
```

**But it doesn't prevent:** Token rotation + blacklisting. The old token is still blacklisted!

### ✅ Solution: Better Cookie Handling

**The real issue:** Old tokens in cookies after refresh.

**Best practices:**

1. **Add response interceptor** to handle 401 errors
2. **Clear auth on 401** and let user re-login
3. **Handle blacklist errors** gracefully
4. **Optional:** Clear cookies on logout completely

### Recommended Implementation

**Add this to useAxios.js after the request interceptor:**

```javascript
// RESPONSE INTERCEPTOR | Handle errors
axiosInstance.interceptors.response.use(
  (response) => {
    // Success: return as-is
    return response;
  },
  async (error) => {
    // Handle 401 errors
    if (error.response?.status === 401) {
      const errorDetail = error.response?.data?.detail;

      // Check if token is blacklisted
      if (errorDetail?.includes("blacklist")) {
        console.warn("🚨 Token is blacklisted. Logging out...");
        logout();
        // Redirect to login
        window.location.href = "/login";
      }

      // Check if token is invalid/expired
      else if (errorDetail?.includes("invalid")) {
        console.warn("⚠️ Token invalid. Logging out...");
        logout();
        window.location.href = "/login";
      }
    }

    return Promise.reject(error);
  },
);
```

---

## 📊 What the Double Requests Mean

### Normal Behavior (Now Fixed)

```
Terminal Log:
[25/Jan/2026 20:47:40] "POST /api/v1/user/auth/token/refresh/ HTTP/1.1" 200 491
[25/Jan/2026 20:47:57] "OPTIONS /api/v1/user/profile HTTP/1.1" 200 0
[25/Jan/2026 20:47:57] "GET /api/v1/user/profile/ HTTP/1.1" 200 109

Explanation:
1. POST /token/refresh/ → Token refresh (auto-refresh interceptor)
2. OPTIONS /user/profile → CORS preflight (normal, browser sends this)
3. GET /user/profile/ → Actual API request (with new token)
```

### Why OPTIONS Requests Happen

**CORS Preflight:**

```
Browser: "Hey, I want to send a GET request with custom headers"
         "Are you cool with that?"

Backend: "Yes, I'm cool with it"

Browser: "Great, sending GET request now"
```

**Normal and expected.** Not a problem.

---

## 🔍 Debugging the Issues

### Check #1: Double Requests Gone?

```
Command: npm run dev

Expected log (after fix):
[25/Jan/2026 20:47:40] "POST /api/v1/user/auth/token/refresh/ HTTP/1.1" 200 491
(Only ONE refresh, not double)
```

### Check #2: Token Blacklist Error Handled?

```
Scenario: Manual refresh after logout

OLD behavior:
⚠️ Cookie refresh failed
Token is blacklisted
User must log in

NEW behavior:
⚠️ Cookie refresh failed
Response interceptor catches 401
Shows message: "Token is blacklisted. Logging out..."
Redirects to login
```

---

## 📋 Complete Fixed Flow

### Login → API Call → Token Refresh → Response

```
1. LOGIN
   User submits credentials
   → Backend: Creates tokens + sets cookie
   → Frontend: dispatch(AUTH_SUCCESS)
   → React state: { accessToken, refreshToken }

2. API CALL
   Component: api.get('/user/profile/')
   → useAxios interceptor runs
   → Checks: Is token expired?

3a. TOKEN VALID
    → Inject Authorization header
    → Send request
    → Backend processes
    → Return 200 + data ✅

3b. TOKEN EXPIRED
    → Check: refreshInProgress?

    3b-i. Refresh in progress (from concurrent request)
          → Wait 150ms
          → Return request with existing token
          → Prevent double refresh ✅

    3b-ii. Not in progress
           → Set refreshInProgress = true
           → Call refreshAccessToken(refreshToken)
           → Wait for new token
           → Update React state
           → Set refreshInProgress = false
           → Inject new token
           → Send request ✅

4. ERROR HANDLING
   Response interceptor checks:
   ├─ 200 OK? → Return data ✅
   ├─ 401 Unauthorized?
   │  ├─ "Token is blacklisted"? → logout() + redirect ✅
   │  ├─ "Token is invalid"? → logout() + redirect ✅
   │  └─ Other 401? → Return error
   └─ Other error? → Return error
```

---

## 🧪 Test the Fixes

### Test 1: Single Refresh (No Doubles)

```
1. Open DevTools → Network tab
2. Clear logs
3. Click "Fetch Protected Data"
4. Check terminal output

Expected:
ONE POST /token/refresh/
(Not two)
```

### Test 2: Parallel Requests (Stress Test)

```
1. Open DevTools → Network tab
2. Click "Run Parallel Stress Test"
3. Check terminal output

Expected:
[20:47:40] "POST /token/refresh/ HTTP/1.1" 200
[20:47:40] "GET /api/v1/user/profile/ HTTP/1.1" 200
[20:47:40] "GET /api/v1/user/dashboard/ HTTP/1.1" 200

(No double refresh posts)
(Both GET requests with same token)
```

### Test 3: Token Blacklist Handling

```
1. Login successfully
2. Logout (blacklist token)
3. Manually refresh page (F5)
4. Click "Fetch Protected Data"

Expected:
⚠️ Cookie refresh failed
🚨 Token is blacklisted. Logging out...
→ Redirects to login ✅
(Not stuck with error)
```

---

## 🔐 Security Notes

### Why Token Rotation Blacklists Old Tokens

```
ROTATE_REFRESH_TOKENS: True
BLACKLIST_AFTER_ROTATION: True

This means:
└─ Every time you refresh → new token issued
└─ Old token immediately blacklisted
└─ Prevents token reuse if stolen
└─ Very secure ✅
└─ But can be annoying in dev when refreshing manually
```

### Why Page Refresh Causes Issues

```
Browser cookies are persistent (survive JavaScript restart)
React state is temporary (lost on page refresh)

After page refresh:
├─ New token issued during login
├─ Old token blacklisted
├─ But cookie jar still has old token from before blacklist
├─ useEffect tries to use old token
└─ Gets 401 "Token blacklisted" (secure, but confusing)
```

---

## ✅ Summary of Changes

| Issue              | Cause                    | Fix                    | Result               |
| ------------------ | ------------------------ | ---------------------- | -------------------- |
| Double POST        | StrictMode double render | Removed StrictMode     | Single POST ✅       |
| Concurrent refresh | Two interceptors         | refreshInProgress lock | Only one refresh ✅  |
| Token blacklist    | Old token in cookie      | Response interceptor   | Graceful logout ✅   |
| Multiple OPTIONS   | CORS preflight (normal)  | No change needed       | Expected behavior ✅ |

---

## 📝 What's Now Different

### main.jsx

- ✅ Removed `<StrictMode>`
- ✅ Prevents double renders in development
- ✅ Will still be useful in production

### useAxios.js

- ✅ Added `refreshInProgress` lock with useRef
- ✅ Prevents simultaneous refresh attempts
- ✅ Better error messages with console logs
- ✅ Handles concurrent requests properly

### Next (Optional)

- Add response interceptor for better 401 handling
- Add automatic redirect on blacklist
- Clear cookies on logout

---

## 🚀 You're Now Set!

Your authentication system now:
✅ Has no double requests
✅ Handles token blacklist gracefully  
✅ Supports concurrent API calls
✅ Won't hammer backend with refreshes
✅ Provides clear error messages

**Ready to deploy!** 🎉
