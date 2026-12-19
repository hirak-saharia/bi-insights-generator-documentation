# 🧪 Quick Test Commands

## Start Backend

```bash
cd e:\bi_insigths_generator\backend
python manage.py runserver 8000
```

## Start Frontend

```bash
cd e:\bi_insigths_generator\frontend
npm run dev
```

## Test the Fix

### Test 1: Open DevTools Console & Network

1. Open app → http://localhost:5173
2. Open DevTools → Network + Console tabs
3. Login with valid credentials
4. Verify in console: Session restored? Or no logs?

### Test 2: Check No Double Requests

1. Click "Fetch Protected Data"
2. In Network tab, look for POST /token/refresh/
3. Should see exactly 1 request (not 2)
4. Request should succeed with 200 status

### Test 3: The Critical Test - Manual Refresh

1. After login, click "Fetch Protected Data" → should work ✅
2. Press F5 (manual page refresh)
3. Watch console in DevTools
4. Click "Fetch Protected Data" again
5. Should work WITHOUT requiring login again ✅

If it works: **All fixes are successful!** 🎉

If "Token is blacklisted" error:

- Make sure backend.settings SIMPLE_JWT is updated
- Check if Django is using the new settings (might need restart)
- Try clearing browser cookies and login again

### Test 4: Verify Settings Changed

```bash
# Windows PowerShell
cd e:\bi_insigths_generator\backend
findstr "ROTATE_REFRESH_TOKENS" backend\settings.py
```

Expected output:

```
"ROTATE_REFRESH_TOKENS": False if DEBUG else True,
```

## Console Logs You Should See

### After successful login:

```
🔐 Auth Context initialized
✅ Session restored from httpOnly cookie
```

### After page refresh:

```
🔄 Attempting to restore session from httpOnly cookie...
✅ Token refreshed! Session restored from cookie
```

### When clicking API button after refresh:

```
🔄 Token still valid (expires in 4:50)
Sending authorized request...
✅ Request successful
```

## No More Errors Like:

```
❌ Token is blacklisted
❌ Got 401: Authentication credentials not provided
```

These should be gone! (or very rare in dev)

---

**All fixes implemented. Ready to test!** 🚀
