> Authentication & Authorization Folder Structure:

    |-----File------------|------- Purpose / Role--------|-----------Recommendations------------------------------------------------|
    |   store/auth.js     | Zustand Store / Auth Context | Keep. This should hold user data and allUserData (profile info).         |
    |   utils/axios.js    | Base Axios Instance          | Keep. Define your baseURL and headers here.                              |
    |   utils/useAxios.js | Interceptor Hook             | Crucial. This is where the "magic" happens. It should check if a token is|
    |                     |                              | expired and refresh it before making a request.
    |   utils/auth.js     | Auth Helper Logic            | Keep. Use this for manual functions like setTokenm,isTokenExpired,       |
    |                     |                              | or logout.                                                               |
    |   views/auth/       | UI Components                | Final Step. These will consume the hooks and stores you build above.     |
    -----------------------------------------------------------------------------------------------------------------------------------

    - Expected Folder Structure in the code base:

        ```text
            .
            ├── store/
            │   ├── auth.js
            │
            ├── utils/
            │   ├── auth.js
            │   └── axios.js
            │   └── constants.js
            │   └── useAxios.js -> Dont use useAxios for Login/Register: For actual login call, use the basic axios instance (utils/
            |                      axios.js).
            |                       - No need an interceptor to check a token when we are trying to get the token for the first
            |                       time.
            ├── views/ auth /
            |           ├── CreateNewPassword.js
            |           └── ForgotPassword.js
            |           └── Login.js
            |           └── Logout.js


        ```

> Phase 1: Authentication Context (store/auth.js)----------------

    - Since you want to avoid Zustand for now, the production-grade way to handle this in vanilla React is using the Context API combined with useReducer. This allows you to centralize your state (like a store) while keeping it maintainable and secure.

    - For a "production-grade" setup, we need to handle four states: user data, loading (to prevent flickering), authTokens (if not using HttpOnly cookies), and an initialized check.

    - Objective: store/auth.js
        - This is the "brain" of the authentication system, designed to handle the secure HttpOnly cookie handshake.

    - Checklist:

        [x] AuthContext created.

        [x] useReducer managing user, accessToken, and loading.

        [x] useEffect hitting /token/refresh/ on mount.

        [x] main.jsx wrapped in AuthProvider.

    - The Lifecycle Flow:
        - 1. Application Initialization (App Mount):

            - The AuthProvider loads.
            - State is initialized with isInitialLoading: true. This prevents the UI from showing anything until we know the user's status.

        - 2. The Silent Refresh Request:
            - A useEffect triggers an immediate call to the django /"user/auth/token/refresh/" endpoint.
            - Because withCredientials: true is set, the browser automatically attaches the HttpOnly Refresh Cookie to this request.

        - 3. The Backend Handshake:
            - Scenario A (Valid Cookie): Django validates the cookie and returns a 200 OK with a new Access Token (short-lived) and User Data.
            - Scenario B (No/Invalid Cookie): Django returns a 401 Unauthorized.

        - 4. The State Update (The Reducer):
            - If 200 OK: The reducer fires AUTH_SUCCESS. The accessToken is stored in React State (Memory)—not LocalStorage. isAuthenticated becomes true.
            - If 401 Error: The reducer fires AUTH_FAILURE. isAuthenticated stays false.

        - 5. UI Unlock:
            - isInitialLoading is set to false.
            - The DebugAuth component (or the future router) now sees the final status and renders the correct view.



    - A secure approach?:
        - XSS Protection: Since the accessToken is only in React state and the refreshToken is in an HttpOnly cookie, a malicious script cannot "steal" your session.

        - Reliability: Even if the user closes the tab and reopens it, the useEffect re-runs the "Silent Refresh," keeping the user logged in without requiring them to re-type their password.


    - TESTING ----------------------
        - Since we are using HttpOnly cookies, we can't just check localStorage to see if it worked. We need to verify the network handshake and the React state transitions.

        - Test Steps:
            - 1. Create a "Debug Component": To see if the Context is actually working without building a full Login page, create a temporary file views/auth/DebugAuth.jsx and drop it into the App.js
            - Main.jsx: Wrap the App with the Auth Provider

            - 2. The "Network Tab" Test
                - Hit the login api endpoint > http://localhost:8000/api/v1/user/auth/login/
                    - Check for the accees_token and refresh_token in Cookies

                - Hiting the frontend > http://localhost:5173/debug-auth-context
                    - Ensure to get result as > Auth Status: ✅ Logged In fliped
                    - Ensure the have the refresh_token in the cookies
                    - It means code is working as expected and able to match the tokens from backend.

                - Hitting the "Logout (Clear session) button
                    - It should flipped to > Auth Status: ❌ Logged Out
                    - Following are the results should be shown in the console

                        🚪 LOGOUT: Calling backend to blacklist refresh token
                        ✅ Logout successful. Token blacklisted and cookie cleared.
                        🧹 Clearing auth state
                    - Now, the refresh_token should removed from the Cookies,



        - TEST FAILED AND OVESERVATION WHILE HITTING THE http://localhost:5173/debug-auth-context:

            - Failed in testing the "Silent Refresh" Flow
                - The "Flash": If you see the "Logged Out" state for a split second before "Logged In," it means your isInitialLoading logic isn't being checked correctly in your main layout.

                - *** The frontend was receiving **401 Unauthorized** errors when attempting to refresh sessions using httpOnly cookies across different ports (`localhost:5173` → `localhost:8000`). The refresh token was being set in the httpOnly cookie but was never being received by the backend on refresh requests.

            - Fixed:
                - Please refer to the following documentation for backend and frontend code updated:

                    - Debug-Auth-Context-backend.md
                    - Debug-Auth-Context-frotend.md

    - Summary completion of Phase 1 checklist:

        - ✅ Login works (Login stores both accessToken and refreshToken in state)
        - ✅ Session restore works
        - ✅ Auth context stores tokens in React state only (memory, not localStorage)
        - ✅ On app mount: Attempts cookie-based refresh, gracefully handles failure
        - ✅ Custom useAuthenticatedApi() hook automatically includes access token in Authorization header

        - ✅ Logout works (token blacklisted, cookie cleared)
            - ✅ Send access token in Authorization header (for authentication)
            - ✅ Send refresh token in body (for token blacklist)
            - ✅ Clear httpOnly cookie on backend
            - ✅ Clear auth state on frontend

        - ✅ Security is maintained

    ---------------------------- We are all set----------------------------------------------

> Phase 2: The Infrastructure for Authenticated Requests------------------------------

    - Preparation Strategy:

        - The goal of Phase 2 is to create a "Smart Client." You shouldn't have to manually attach headers or check for expiry every time you want to fetch a user's profile or post data.

    - The Architecture Flow:

        - 1.Storage Layer (utils/auth.js): Logic to decode JWTs and check if they are expired mathematically (comparing the exp claim to Date.now()).

        - 2.The Base Client (utils/axios.js): A standard Axios instance configured with your baseURL and withCredentials: true.

        - 3.The Interceptor Hook (utils/useAxios.js): A custom hook that "wraps" the base client. It listens to every outgoing request and:

            - Checks the accessToken in your Reducer.

            - If expired, it calls /token/refresh/ first.

            - Updates the Store with the new token.

            - Attaches the valid token to the header and lets the request go through.


    - How Phase 2 interacts with Phase 1:

        - Think of it as a Security Guard (Phase 1) talking to a Personal Assistant (Phase 2).

        - In Phase 1, we built the "Source of Truth." In Phase 2, we are building the "Active Worker" that uses that truth to get things done.

        - The Interaction Flow:

            |-----Feature------|-------Phase 1: The Store(auth.jsx)--------|-----------Phase 2: Ihe Interceptor (useAxios.js)---------------- |
            |   Role           | The Vault: Holds the tokens and user info.| The Courier: Carried the tokens to the server.                   |
            |                  |                                           |                                                                  |
            |   Responsibility | Decides if an user are logged in          | Makes sure the token is valid before every single request        |
            |                  |                                           |                                                                  |
            |   Communication  | Provides the accessToken to the hook      | Updates the Vault if it has to get a fresh token                 |
            -----------------------------------------------------------------------------------------------------------------------------------


        - Step-by-Step Logic strategy:

            - When we try to fetch data from django backend (e.g., viweing a profile), here is how they talk to each other:

                - 1. The Request: The React component asks the Phase 2 Interceptor to fetch data.
                - 2. The Check: The Interceptor reaches into the Phase 1 Store and grabs the accessToken.
                - 3. The Validation: The Interceptor uses a helper from Phase 2 (isTokenExpired) to check if that token is still good.
                - 4. The Decision:
                    - If valid: The Interceptor attaches the token and sends the request.
                    - If expired: The Interceptor "pauses" the request. It calls the Django refresh endpoint. Once it gets a new token, it tells the Phase 1 Store to update itself (dispatch AUTH_SUCCESS).

                - 5. The Result: The request is completed with a valid token, and the Phase 1 Store now reflects the brand-new session data.

        - Summary of the "Handshake":
            - Phase 1 is Passive: It just sits there holding the state and waiting to be told what to do.
            - Phase 2 is Active: It is the middleware that constantly checks the state in Phase 1, ensures it's fresh, and uses it to communicate with the Django API.

            ** Without Phase 1, Phase 2 has no tokens to send. Without Phase 2, Phase 1 is just a list of data that never actually gets used to authorize the API calls.



        - Step 1: JWT Helpers (utils/auth.js):------------

            - Objective: We need a way to look "inside" the token without sending it to the server.
            - Expected results:

                - Ensure to add the jwt-decode library because it handles the Base64 parsing for us safely.
                    -> Installation: yarn add jwt-decode
                    -> Import: import { jwtDecode } from "jwt-decode";

                - Decoded User Info from Token using the DebugAuthJWT.jsx test code:
                {
                    "user_id": 1,
                    "email": "test@example.com",
                    "iat": 1706065200,
                    "exp": 1706065500,
                    ...
                }
                - To get the details about the test process, please refer -> src > utls > tests > DebugAuthJWT.jsx

            - What to Look For from Test:
                - Decoding Success: If userInfo shows the user_id, email, and username, the helper is successfully talking to the Django-generated JWT.

                - Expiration Logic: If the accessToken is fresh, expiredStatus should be false.

            - Why this test matters:
                - If these helpers can't decode the token, Phase 2 (the Interceptor) will think the token is always expired and will keep calling the "/api/v1/user/auth/token/refresh/" endpoint in an infinte loop. We need these to be 100 % accurate first.

            - Conclusion: This output confirms that the Step 1 Helpers are working perfectly!


        - Step 2: The Base Instance (utils/axios.js):---------

            - Objective: This is the "dumb" client used for things that don't need a token (like Login or Register).

            - As we have already exist the apiInstance configuration for the baseURL so we skip this step.
            - A cofiguration format if not already exist:

                import axios from 'axios';

                // Pull from your constants
                export const API_BASE_URL = `http://localhost:8000/api/v1/`;

                const apiInstance = axios.create({
                    baseURL: API_BASE_URL,
                    withCredentials: true, // MANDATORY for the HttpOnly cookies
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                    },
                });

                export default apiInstance;


        - Step 3: The Authenticated Hook (utils/useAxios.js):-------

            - Objective:
                - This is the "Smart Client" we will use for 90% in the app.
                - This is where the Phase 1 Store and Phase 2 Helpers shake hands.

            - "Production Standard" strategy:

                - User Experience: The user never sees a "Session Expired" message while they are actively using the app. The "Silent Refresh" happens in the background.

                - Clean Components: The JSX files won't be cluttered with token logic. We just call const api = useAxios() and api.get('/data').

                - Security: The accessToken stays in memory, and the refreshToken stays in a cookie. Even if a hacker injects a script, they can't easily read the memory or the HttpOnly cookies.


            - Frontend Components that are being leveraged during Phase 2 implementation:

                - ✅ `src/store/auth.jsx` - Authentication context & reducers
                - ✅ `src/utils/useAxios.js` - Smart axios with interceptors
                - ✅ `src/utils/auth.js` - JWT helper functions
                - ✅ `src/main.jsx` - App entry with AuthProvider
                - ✅ `src/app.jsx` - added test components

            - Backend Components that are being modified/refactored during Phase 2 implementation:

                - ✅ `userauths/views.py` - LoginView_v3, LogoutView, token endpoints
                - ✅ `backend/settings.py` - SIMPLE_JWT configuration
                - ✅ `userauths/serializers.py` - CookieTokenRefreshSerializer

            - Test components that are implemented:

                - ✅ `src/views/auth/tests/TestInterceptor.jsx` - Test component with navigation
                - ✅ `src/store/tests/DebugAuthContext.jsx` - Debug component with navigation

                - Keep in mind while testing:

                    - Do not open two diffrents tabs for testing
                        Tab 1: localhost:5173/debug-auth-context
                        Tab 2: localhost:5173/test-use-axios

                    - These are TWO SEPARATE REACT APP INSTANCES - each with their own AuthProvider!

                    - 🧪 Proper Test (Same React App Instance):

                        - Open ONE tab: localhost:5173/debug-auth-context
                        - Click a link to go to test-use-axios (using - React Router navigation, not opening new tab)
                        - Go back to debug-auth-context (using browser back button or link, not switching tabs)
                        - Click Logout
                        - Go forward to test-use-axios (using browser forward or link)
                        - Check if it shows "❌ No"

                        - So, navigate WITHIN the same tab using React Router links.

                    - RESULTS:

                        1️⃣ INITIAL STATE (empty)
                            user: null
                            accessToken: null
                            refreshToken: null
                            isAuthenticated: false
                            isInitialLoading: true

                        2️⃣ USEEFFECT RUNS (on page refresh)
                            🔄 Attempting to restore session from httpOnly cookie...
                            ✅ Session restored from cookie! Access token refreshed.

                        3️⃣ FETCHES USER DATA
                            🔍 Fetching user data...
                            ✅ User data fetched successfully.

                        4️⃣ FINAL STATE (fully restored!)
                            user: {id: 25, email: 'developer7@gmail.com', username: 'developer7', role: 'customer', profile: {...}}
                            ✅ accessToken: 'eyJhbGci0lJlUzI1...'
                            ✅ isAuthenticated: true
                            ✅ isInitialLoading: false

                    - Summarized results:

                        ✅ Manual page refresh (F5) doesn't require re-login
                        ✅ httpOnly cookie is used to restore session
                        ✅ New access token obtained automatically
                        ✅ User data fetched and stored in state
                        ✅ All state variables properly populated
                        ✅ Authentication state maintained across refresh


            - Please refer to the following documentation with all the steps, updated codes, issues and solutions:

                - Folder > frontend > Complete_Authentication_n_Authorization_Integration_documentaion

                - ✅ `Debug-Auth-Context-frontend.md` - Frontend implementation details
                - ✅ `Debug-Auth-Context-backend.md` - Backend implementation details
                - ✅ `Hybrid-Auth-Implementation.md` - Architecture overview
                - ✅ `HYBRID-AUTH-QUICK-REFERENCE.md` - Quick reference guide
                - ✅ `MANUAL-REFRESH-SOLUTION.md` - Page refresh solution
                - ✅ `AUTH-SYSTEM-COMPLETE-OPTIMIZATION-GUIDE.md` - Complete guide
                - ✅ `Phase_2_Final_Test_Authentication_Refactored_Docs.md` - THIS DOCUMENT


        - FINAL SUMMARY: PRODUCTION READY HYBRID AUTHENTICATION SYSTEM:

            - TIER 1: Access Token (In-Memory State)
                ✅ Stored in React state (memory only)
                ✅ Short-lived (5 minutes)
                ✅ Auto-injected in Authorization header
                ✅ Automatically refreshed when expired
                ✅ XSS-proof (JavaScript can't access)

            - TIER 2: Refresh Token (httpOnly Cookie)
                ✅ Stored in httpOnly cookie (XSS-proof)
                ✅ Long-lived (7 days)
                ✅ Auto-sent by browser
                ✅ Rotated on each refresh
                ✅ Blacklisted on logout
                ✅ Persists across page refresh

            - TIER 3: Security Features
                ✅ XSS Protection (httpOnly + memory)
                ✅ CSRF Protection (SameSite flag)
                ✅ Token Rotation (prevents reuse)
                ✅ Token Blacklisting (prevents stolen token use)
                ✅ Automatic Token Refresh (transparent)
                ✅ Session Persistence (cross-refresh)

        - 🚀 READY TO PRODUCTIONIZED:

            ✅ Deploy to production with HTTPS
            ✅ Build authenticated features using useAxios() hook
            ✅ Handle token expiration transparently
            ✅ Protect against XSS/CSRF/token theft attacks
            ✅ Scale to millions of users (stateless JWT)
            ✅ Integrate mobile apps (send tokens in body)
            ✅ Monitor authentication flows
            ✅ Debug issues with test components

        - 📋 Quick Verification:
             Current implementation:
            ✅ No localStorage for tokens
            ✅ Access token in React state (memory)
            ✅ Refresh token in httpOnly cookie
            ✅ Request interceptor working
            ✅ Auto-refresh on expiry
            ✅ Session restore on mount
            ✅ Proper logout & blacklisting
            ✅ Test components available

> Phase 3: The Route Guarding and Navigation---------------

    - feature/phase_3_route_guarding_and_navigation

    - The Gatekeeper -> Protected Routes:
        - In a Single Page Application (SPA), "protecting" a route doesn't mean the code is physically hidden from a hacker (since all JS is sent to the browser), but it ensures the User Experience is gated and, more importantly, that no sensitive data is fetched from the backend without a valid token.

    - Objectives:
        - Prevent Unauthorized Access: Redirect users who are not logged in back to the /login page.

        - Handle "In-Between" States: Show a loading state while Phase 1 (Silent Refresh) is still verifying the user's session.

        - Preserve Intent: (Optional but Pro) Save the page the user was trying to visit so you can send them back there after they log in.

    - LOGIC STEPS:

        - Check Loading:
            - If isInitialLoading is true, return a Spinner. Do not redirect yet, or you'll kick a valid user to the login page before the refresh call finishes.

        - Verify Auth:
            - Check the isAuthenticated state from your store.

        - Conditional Render:

            - If isAuthenticated, render the children (the private component).

            - If not, use the <Navigate /> component to force them to the login screen.


    - Industry Standard Implementation:

        - 1. Create a new file: src/routes/ProtectedRoute.jsx

            - A Wrapper component that gates access to private routes.
            - It waits for the AuthProvider's initial check to finish before making a decision.

            - Import the following:
                import React from 'react';
                import { Navigate, useLocation } from 'react-router-dom';
                import { useAuth } from '../store/auth';

            - STEP 1: Wait for the Silent Refresh (Phase 1) to finish | If we don't wait, F5 will always redirect to /login for a split second.

            - STEP 2: If we are NOT authenticated, redirect to login | We pass 'location' in state so we can redirect back here later.

            - STEP 3: If authenticated, render the actual page content.


        - 2. Integration in App.jsx:

            - Now, wrap any sensitive routes in the App.jsx. Notice how we dont't need a separate route for every check; we just wrap the element.

        - 3. TESTING "dummy page"---------------

            - Create Simple Test Pages:
                - Create these two small files (or add them to a src/views/test/ folder) to serve as our "Private" areas.

                    src/views/Dashboard.jsx
                    src/views/Profile.jsx
                    src/views/TestLogin.jsx

            - Update App.jsx for Testing:
                - Add these routes to the existing App.jsx. We will leave the other routes alone so they don't get messed up.

                - Keep the Dashboard and Profile pages inside the ProtectedRoute and keep the TestLogin in the public routes.

            - Master Test Plan (Validation Matrix):

                _______________________________________________________________________________________________________________________
                Test Case,              Scenario,                               Expected Result,                            Verified?
                _______________________________________________________________________________________________________________________
                Cold Entry,         User visits /dashboard directly             "App shows ""Loading..."",                      [ ]
                                    while logged out.,                           then redirects to /login.",

                Seamless Refresh,   User is on /dashboard and hits F5.,         "App shows ""Loading..."",                      [ ]
                                                                                refreshes token, and stays on /dashboard.",

                The Back-Button,    "User logs out, then clicks the             App attempts to load page but ProtectedRoute    [ ]
                                    browser ""Back"" button."                   redirects forward to /login.,

                Token Rotation,     Leave the app open until the                The useAxios interceptor silently refreshes     [ ]
                                    Access Token expires.,                      it without the user noticing.,

                Logout Cleanup,     "User clicks ""Logout"".",                  State is cleared AND refresh_token cookie       [ ]
                                                                                is removed/invalidated in DevTools.,
                ______________________________________________________________________________________________________________________


        - 4. Production Standard Suggestions:

            -Optimization (User Experience):

                - Loading UI: Instead of a blank screen, use a Skeleton Screen or a branded Spinner during the isInitialLoading phase to reduce perceived wait time.
                - Redirect Memory: In your ProtectedRoute, pass the current location to the login page.
                    - Code: <Navigate to="/login" state={{ from: location }} />
                    - Benefit: After login, the user is sent back to exactly where they were trying to go.

            - Maintaniability:
                - Centralized Actions: Keep login, logout, and refresh logic inside the AuthProvider. Components should only call these functions, never manipulate tokens directly.

                - Minimized Interceptor Logic: Ensure the useAxios interceptor is lightweight. It runs on every single request, so avoid heavy computations inside it.

> Phase 4: Registration Feature Page Components-------------------------------

    - Full guide to refer: https://gemini.google.com/app/866243ad1112ea04
    - High-Level Architecture Overview
        - This diagram illustrates the interaction between the User, your React Frontend, the Django REST API, and SendGrid.

        - Flow Chart: Detailed Logical Flow: Registration to Verification
        |-----Component-----------|------- Action / Decision----------|-----------Outcome--------------------------------
        |1   Frontend             | User submits Email & Password     | POST request to /user/auth/register_v3/
        |2   Backend(Serializer)  | Is Email in DB?                   | No: Proceed to Step 3. Yes: Proceed to Step 4.
        |3   Backend(Create Path) | Create new User(is_active=False)  | Move to Step 5
        |                         |                                   |
        |4   Backend(Update Path) | Is is_active == True?             | Yes: Return 400(Error).
        |                         |                                   | No: Update exisiting record (soft clean up)
        |5   Backend(OTP)         | Generate 6-digit code + set otp_created_at | Prepare SendGrid payload
        |5   SendGrid API         | API receives request from backend | SendGrid delivers OTP email to user
        |5   Frontend             | Receives 201/200 Success          | Redirect User to OTP Modal/Verification Page.
        |5   Backend(Verify)      | User submits OTP                  | Match code + check if expired
        |5   Finalize             | Set is_active= True               | Registration Complete
        ------------------------------------------------------------------------------------------------------------------

    - Edge Case Handling (Throttle Logic):

        - Registration Throttle (5/hour): Prevents script-based account creation spam.
        - Resend OTP Throttle (3/hour): Prevents exhausting SendGrid credits and protects domain reputation.
        - Frontend Sync: If the backend returns a 429 (Too Many Requests), the frontend UI displays the available_in countdown and disables the button.

            - Reviewer Note: The "Soft Cleanup" approach avoids IntegrityErrors by recycling inactive accounts. This ensures users who fail to verify on the first attempt can "re-register" without manual admin intervention.

    - Solution Design Summary:

        - Frontend: React (Handles UI state, timers, and dynamic error toasts)

            - File: Register.jsx
            - File: src/store/auth.jsx
                - handles register, verify-account and resent-otp apis:
                    - http://localhost:8000/api/v1/user/auth/register_v3/
                    - http://localhost:8000/api/v1/user/auth/verify-account-v2/
                    - http://127.0.0.1:8000/api/v1/user/password-reset/resend-otp/

            - File: VerifyOTPModal.jsx -> handles OTP pop up window
            - File: TestLogin.jsx -> To test login after successfull registration

            - Implementation: Email Masking Function (mask the email address (e.g., sahar*******@gmail.com).)
                - Objective:
                    - Showing the full email address is a minor security risk known as Information Enumeration. If an attacker or a nosy person is looking over a user's shoulder, they shouldn't be able to see the full, private email address linked to the account.

                - VerifyOTPModal.jsx: code format sample-

                    const maskEmail = (email) => {
                        if (!email) return "";
                        const [name, domain] = email.split("@");
                        if (name.length <= 3) {
                            return `${name[0]}***@${domain}`;
                        }
                        // Keeps first 3 letters and masks the rest
                        return `${name.substring(0, 3)}*******@${domain}`;
                    };

                    // Use it in your component:
                    <p>We sent a 6-digit code to <strong>{maskEmail(email)}</strong></p>


        - Backend: Django REST Framework (Handles database logic, OTP generation, and custom throttling).

            - Updated and added new views:
            - File: userauths/views.py
                - RegisterView_v3
                - VerfiyAccountView_v2
                - ResendOTPAPIView (modified the exisitig code as per the edge case test)

            - Files: serializers.py
                - UserRegisterSerializer (added soft-cleanup process)

            - Files: userauths - helper function for resend-otp handler
                - send_verification_email_resend_otp.py

            - Files: settings.py
                - Updated DEFAULT_THROTTLE_RATES counts for
                    anon, register, verify-account, resend-otp

                - Configure a Cache: to ensure Django has a place to store the "count" of requests.

                - Modified TIME_ZONE = "Asia/Kolkata" for testing purpose

                - Configured SENDGRID MAIL SETUP | Email Provider: SendGrid (Reliable SMTP delivery for verification codes).

                - Disabled old smtp send email for Report Story and need to enable

    -

> Phase 5: Login Feature Page Component------------------------------------

    - Backend changes:
        - File: userauths/LoginView_v3 API View
            - MODIFIED VALIDATION AS PER FRONTEND COMPATIBILITY
                - To make "Missing Field" logic work with the existing Login.jsx setup, we should return the errors mapped to the specific fields. This is more "DRF-standard" and makes the frontend logic much cleaner.

            - Explicitly check the user's is_active status during the login process. If they are inactive, we must stop the login and return the not_verified flag.

                - check if the user is active (Soft Cleanup State)
                - If active, proceed with token generation

                - Code sample:
                if user is not None:
                # 2. Check if the user is active (Soft Cleanup State)
                if not user.is_active:
                    return Response(
                        {"not_verified": True, "detail": "Account not verified."},
                        status=status.HTTP_401_UNAUTHORIZED
                    )

                # 3. If active, proceed with token generation
                # ... success token logic here ...
                return Response(login_data, status=status.HTTP_200_OK)


    - Frontend changes:
        - File: Login.jsx
            - Added SOFT CLEANUP HANDLER (Inactive User) with the other authentication logics and failures

            - Fixes: Navigating to the /login page, after successfully verifyied with the Soft-Clean up email id(which was left without verified by the user)

                - The Logic Flow: When the OTP is successfully verified, the modal should-

                    - Close itself
                    - Clear previous "Account Not Verified" error state
                    - Prompt the user to log in again (since they are now active) or automatically log them in if you have the tokens.

                - Update the VerifyOtpModal Call -> Login.jsx

                    - Code format:
                        {showOtpModal && (
                            <VerifyOtpModal
                                email={email}
                                onSuccess={() => {
                                setShowOtpModal(false); // Close the modal
                                setFieldErrors({});     // Clear any old "Not Verified" errors
                                Toast.fire({
                                    icon: "success",
                                    title: "Account Verified!",
                                    text: "You can now sign in with your password."
                                });
                                // Optional: If you want to force a refresh of the login view state
                                setPassword("");
                                }}
                                onClose={() => setShowOtpModal(false)}
                            />
                        )}

                - Check the VerifyOtpModal Component(VerifyOtpModal.jsx):
                    - make sure we are actually calling that onSuccess prop after the API returns a 200.
                    - All good in our case (as registration already working)



                - The Inactive User Logic:
                    - Admin: http://127.0.0.1:8000/admin/userauths/user/109/change/

                    - When admin uncheck "Active" in the Admin panel, Django's authenticate() function will still verify the password is correct, but it won't automatically trigger an OTP. Since the OTP is not present in the terminal or Admin, it’s because the Login View isn't told to generate one for existing users.

                    - To fix this so that an admin-deactivated user gets a new OTP upon trying to login, update the Django Login View:

                    - Code sample: [Note: Modify the code accordingly]

                        user = authenticate(email=email, password=password)

                        if user is not None:
                            if not user.is_active:
                                # 1. Regenerate the OTP
                                user.otp = generate_otp()
                                user.save()

                                # 2. Send the email so it appears in your terminal/SendGrid
                                send_verification_email(user, user.otp)

                                # 3. Return the flag your React frontend is looking for
                                return Response(
                                    {"not_verified": True, "detail": "Account inactive. New OTP sent."},
                                    status=status.HTTP_401_UNAUTHORIZED
                                )

                    - Admin: After user try to log in with that inactive user, refresh the Admin page; we should now see a new value in the "OTP" field for that user.


        - File BaseHeader.jsx:
            - Flip from "Login" to "Logout" immediately after valid sign in
            - Since we don't have a specific isLoggedIn boolean, React is likely evaluating the truthiness of your user object or the access token. In JavaScript, if user is an object, it evaluates to true; if it is null, it evaluates to false.

            - Code sample:
                // 1. Destructure using curly braces {} because useAuth returns an object
                cconst {user,isAuthenticated, isInitialLoading} = useAuth()

                // 2. Use the 'isAuthenticated' object as your boolean check
                return (
                    <nav>
                        {isAuthenticated ? (
                            <>
                                {/* Only shows if user is logged in (not null) */}
                                <Link to="/logout/" className="btn btn-primary ms-2">
                                    Logout <i className="fas fa-sign-out-alt"></i>
                                </Link>
                            </>
                        ) : (
                            <>
                                {/* Shows if user is null */}
                                <Link to="/login/" className="btn btn-primary ms-2">
                                    Login <i className="fas fa-sign-in-alt"></i>
                                </Link>
                                <Link to="/register/" className="btn btn-primary ms-2">
                                    Register <i className="fas fa-user-plus"></i>
                                </Link>
                            </>
                        )}
                    </nav>
                );

            - Note:
                - If the useAuth hook is named login for the function and try to use a variable named login for the state, you will have a naming conflict. It is best to use user for the check and login for the function.


        - FIXING AUTO LOGOUT AFTER MANUAL REFRESH THE PAGE:

            - Issue description:
                - When we refresh the browser(Home page) after successfull Sign In, the "Logout" button flipped back to "Login" instead of staying in Logout mode (authenticated mode).
                - Also, the refresh_token is automatically cleared from cookies, causing the user state to reset to null and triggering the AuthContext to treat the user as logged out.

            - Issue root casue:
                - Refresh Token is disappearing: the refresh_token cookie is clearing automatically on refresh, it is almost certainly a Cookie Attribute issue

            - Approaces:
                - Checked -> "Silent Refresh" logic
                    - Yes, working fine
                    - Tested files:
                        - DebugAuthContext.jsx

                - Checked Cookie Configuration:
                    - Expires/Max-Age
                        - Cookies.set()
                    - All works fine.

                - Checked "Loading State" issue
                    - Since React memory is wiped on refresh, your state will temporarily be user: null. To prevent the UI from flipping to the "Login" button prematurely, you must introduce an isLoading flag to the initial state.

                    - File: Store/Auth.jsx -> initialState
                        - already initialized user to null and isInitialLoading to true

                - Checked the Header UI:
                    - Prevent the "Login" button from showing while checking cookies
                        if (isInitialLoading) return null;
                    - Also make sure to use flag like this
                        if (isInitialLoading) return null; // Wait for Silent Refresh to finish

                        return (
                        <>
                            {isAuthenticated ? <LogoutButton /> : <LoginButton />}
                        </>
                        );

                - Checked API endpoint while the Login
                    - Updated the api from `` to : 'http://localhost:8000/api/v1/user/auth/login/'

                    - Modified the catch block with proper error handling



        - FIXING TOO MANY REQUESTS(HTTP 429) WHILE REFRESHINH THE PAGE:

            - Experiencing with the "Too Many Requests" (HTTP 429) flipping users back to the Login mode is a classic case of the Silent Refresh hitting the Django Rate Limits.

            - Root cause:
                - When we refresh the page rapidly, the useEffect triggers the Silent Refresh API call every single time.

                    - The Trigger: Rapid refreshes hit the backend's AnonRateThrottle or UserRateThrottle.
                    - The Failure: Django returns a 429 Too Many Requests error.
                    - The Catch Block: Code sees an error and assumes the session is dead, so it dispatches an "Unauthorized" action that sets isAuthenticated to false.
                    - The Recovery: Once the throttle "cools down" (usually after a minute or based on your burst rate), the next refresh succeeds and logs you back in.

            - Solution: Better UI Practice: The "429 Exception"--------

                - Modify the Silent Refresh logic to not log the user out if the error is a 429. If the server is just busy, we should keep the current session active in the UI.

                - Update the Silent Refresh (Auth Handshake) logic:

                    try {
                        const response = await api.get('/api/v1/user/refresh-token/');
                        // Handle success...
                    } catch (error) {
                        // Check if the error is a Rate Limit (429)
                        if (error.response && error.response.status === 429) {
                            console.warn("Rate limit hit, but keeping existing session active.");
                            return; // DO NOT dispatch a logout/failure action here
                        }

                        // Only log out if the error is 401 (Unauthorized)
                        dispatch({ type: 'AUTH_FAILURE' });
                    }


                - Performance Optimization: Debouncing Refreshes:
                    - Check Timestamp: Before calling the Refresh API, check a timestamp in sessionStorage
                    - Skip if Recent: If the last check was less than 10 seconds ago, skip the API call and just trust the current state

                    - settings.py: adjust the Throttles for the Refresh endpoint specifically to allow for "burst" refreshes:

                        REST_FRAMEWORK = {
                            'DEFAULT_THROTTLE_RATES': {
                                // other properties
                                'burst': '10/minute',  # This helps with rapid refreshes
                            }
                        }
        - Now the Auth flow is now officially "battle-tested" and refresh-proof...............
        - feature/phase-5_login_component


    -

> Phase 6: Forgot Password Page Component----------------------------------

    - Branch: 'feature/phase-6_forgot_password_component'

    - File: ResetPasswordConfirmEmailSentPopUpModal.jsx -
        - Observation:
            - Should i keep the Resend Now or keep the Resend Now otp in the OTP Modal iteslef (as it already has) ?
            - Also, once the user verfified and reset the new password, does this page go away or automatically refresh to login mode since the reset link will opened in a new tab to perform the verfification process and reset password. But the initial /forgot-password/ page will be in ideal mode .
            - What would you recommend for user friendly perspective?

        - Approach: Keep it only in the OTP modal to reduce confusion and duplicated behavior.

            - Since the reset link opens in a new tab and the actual reset happens there:
                - It’s perfectly fine if /forgot-password/ just “sits there” in the background; security-wise it’s harmless.
                - But UX-wise, it’s nicer to “close the loop” and avoid the feeling that something is still pending.

            - Simple, user-friendly options:
                - After the email is sent and the “Reset Password” confirmation modal is shown:

                    - When the user closes that modal or clicks a button, navigate them to /login (already doing onSuccess={() => navigate("/login")}).

                    - Optionally, auto-redirect to /login after 5–10 seconds with a small message:
                    “You Close this page. We’ve sent you a reset link to reg***@gmail.com. After resetting your password, use the login form.”

        - Final solution: Auto-redirect to /login is now wired into the reset confirmation modal -
            - Props now include onSuccess:
                const ResetPasswordConfirmEmailSentModal = ({email, onCancel, onSuccess}) => { ... }
            - Added an effect that runs when the modal opens:
                After 8 seconds, it calls onSuccess() if provided.

            - The text tells the user:
                You will be redirected to the login page shortly
            - In ForgotPassword.jsx, already passed:
                onSuccess={() => navigate("/login")}

                - So after the email is sent and the modal appears, it will automatically redirect the user to /login after the delay, while still allowing them to click “Sign In” immediately.


    - File: ForgotPassword.jsx--------------
        - Purpose:
            - /forgot-password/ only sends the reset email; OTP handling lives in the /create-new-password flow.

        - Refactored/Removed unused/Confusing OTP logic:
            - Removed:
                - useSearchParams import and usage.
                - VerifyOTPModal import.
                - showOtpModal state and the effect that watched action=verify-reset.

            - Keeping dead OTP code here is confusing and harder to maintain, and could encourage future misuse of this page for verification.

        - Tightened auth usage and props:
            - Now only pulls resendOTP from the auth context:
                const { resendOTP } = useAuth()

            - ResetPasswordConfirmEmailSentModal is still called with onSuccess={() => navigate("/login")} and onCancel, and the extra resendOTP prop is no longer passed (and not needed).

        - Simplified and hardened the submit handler:
            - Reworked handleEmailSubmit to a clean async/await flow with proper try/catch/finally:

                - setIsLoading(true) and setFormError(null) at the top.

                - Single await apiInstance.post('/user/password-reset/', { email }, { withCredentials: false }).

                - On success:
                    - Logs response.
                    - Shows ResetPasswordConfirmEmailSentModal via setShowRestEmailSentModal(true).

        - Added comprehensive error handling:
            - New state: formError to show non-field errors.

            - In the catch block:

                - If !error.response:
                    - Network/CORS error → formError = "Network error. Please check your connection and try again."

                    - status === 400 with error.response.data.email:

                        - Treat as field validation → setFieldErrors(error.response.data) so the email field can show the backend-provided message.

                    - status === 429:
                        - Rate limiting → generic but clear message or backend detail:
                            - “Too many requests. Please wait a moment before trying again.”

                    - status >= 500:
                        - Server error → “Server error. Please try again later.”
                Else:
                    Fallback to error.response.data.detail or “Something went wrong. Please try again.”

            - formError is rendered just under the button:
                - Shows as a small red message when present:
                    - Good for generic errors without leaking backend internals.

        - Security & UX implications:
            - Security:
                - You still never reveal whether an email exists; backend always returns a generic message when the user is missing.
                - Frontend doesn’t expose backend stack traces or internal details—only user-safe messages.

            - UX:
                - Clear inline email field errors (for 400-level validation).
                - Clear top-level error for network/rate-limit/server issues.
                - Loader state is consistent and never “stuck”.

        -TODO: Same structured error-handling pattern to other auth views (e.g., login, register) so the UX and security posture stay consistent across flows.


        - Very Important: User Does not exist:
            - When the email does exist, it still returns 200 with the same kind of detail message.
            - Do not and should not add a special case like “user not found” on the frontend, because the backend deliberately hides that distinction.
            - Adding such a check (e.g., by inspecting a different message) would re‑introduce email enumeration.


    - File: CreateNewPassword.jsx-----------

        - Overall Purpose: CreateNewPassword.jsx is the password reset landing page used after a user clicks the reset link from their email.

        - It is responsible for:
            - Validating the reset link/OTP.
            - Letting the user enter the OTP (via modal).
            - Letting the user choose a new password and submitting it securely.

        - 1. How it gets and protects reset data:

            - Reads email, otp, uuidb64 from the URL query on first load.
            - Stores them in sessionStorage("reset_data") so they survive:
                - UTL cleanup
                - Page refresh
            - If  URL has already been cleaned on a later visit, it reloads resetData from sessionStorage.

        - 2. URL cleanup and guarding access:

            - useEffect:
                - If resetData.email, resetData.otp, and resetData.uuidb64 exist:
                    - Removes query params by navigating to /create-new-password with replace: true.
                - If any piece is missing:
                    - Redirects back to /forgot-password.

            - This ensures:
                - No sensitive data remains in the address bar.
                - Users can't "geuss" the route without a valid reset link.

        - 3. Soft OTP/link validity check(auth.jsx + backend):

            - On mount, calls checkOTPValidity(resetData.email, resetData.otp) from useAuth:
                - This hits backend CheckOTPOnlyView (/api/v1/user/check-otp/).
                - If success → linkStatus = 'valid'.
                - If failure → linkStatus = 'expired'.

            - While checking, shows a spinner; if expired, renders ExpiredLinkCard with a button back to /forgot-password.


        - 4. OTP modal flow (VerifyOTPModal + auth.jsx + backend):

            - When linkStatus === 'valid' and no OTP has been confirmed yet:

                - Renders VerifyOTPModal with:

                    - email={resetData.email}
                    - verifyOTP={(e, o) => verifyOTP(e, o, 'password_reset')}
                    - resendOTP={resendOTP}
                    - onSuccess={handleVerifySuccess}

            - VerifyOTP comes from auth.jsx:

                - Calls /api/v1/user/auth/verify-account-v2/ → VerfiyAccountView_v3 with purpose='password_reset'.

                - Backend:
                    - Confirms OTP matches and is not expired.
                    - For password reser: does not clear OTP (so /password-reset-confirm/ can still verify it later.)

            - On Successfull OTP entry:

                - handleVerySuccess sets showOtpModal = true, which:
                    - Hides the OTP modal.
                    - “Unlocks” the form (inputs and submit button become enabled).

        - 5. New password submission (apiInstance + backend serializer):

            - handlePasswordSubmit:
                - Client-side checks:
                    - Both password fields filled.
                    - Password match.
                - Sends { password, otp: resetData.otp, uuidb64: resetData.uuidb64 } to /user/password-reset-confirm/.

            - Backend:
                - PasswordChangeAPIView → PasswordChangeSerializer:

                    - Decods uuidb64, finds the user.
                    - Checks OTP against user.otp and expiry
                    - Runs Django password validators.
                    - If valid:
                        - Sets new password.
                        - Clears user.otp and otp_created_at.

            - Frontend on Success:
                - Clears sessionStorage("reset_data")
                - Shows a success Toast.
                - Redirects to /login

        - 6.Error handling and UX:

            - Uses Toast for immediate feedback and formError for inline messages:
                - Network issues, 400 validation (password/otp/detail), 429 (too many attempts), 5xx server errors, and generic failures.

            - Form is disabled until OTP is verified, preventing bypassing the OTP step.

            - The entire flow is coordinated with:

                - auth.jsx (verifyOTP, checkOTPValidity, resendOTP).

                - Backend views:

                    - ResetPasswordVerifyEmailView_v2 (sends initial email link).

                    - CheckOTPOnlyView (soft link validity).

                    - VerfiyAccountView_v3 (hard OTP check without clearing for password reset).

                    - PasswordChangeAPIView/PasswordChangeSerializer (final reset and OTP clear).



        - This gives a clean chain: /forgot-password → email link → CreateNewPassword (soft check) → OTP modal (hard check) → new password form (final reset).



    - Refine the resend OTP flow inside VerifyOTPModal to fully align with this pattern------

        - Problem Statement:
            - The “Invalid or expired OTP” at the final /password-reset-confirm/ step was happening because the backend was validating against the newest OTP, but the frontend was still sending the original OTP from the link.

        - How flow behaves:

            - User clicks reset link -> CreateNewPassword loads initial resetData from URL.

            - VerifyOTPModal apears; user:
                - May request a Resend OTP (backend sets a new user.otp and timestamp).
                - Enters the new code.

            - VerifyOTP(email, otp, 'password_reset') confirms the new OTP but does not clear it.

            - VerifyOTPModal calls onSuccess(verifiedOtp) with this final OTP.

            - CreateNewPassword saves that verifiedOtp into resetData and sessionStorage.

            - /user/password-reset-confirm/ recevives {password, otp: <latest vertfied OTP>, uuidb64}:
                - Matches user.otp and passes the serializer's OTP check.

        - This removes the mismatch that caused { "otp": ["Invalid or expired OTP."] } after resends. You can now resend OTP, verify with the new code, and then create the new password without errors.


        - Modified VerifyOTPModal.jsx for {otp: ["Invalid or expired OTP]} while creating a new password

            - onSuccess()
            // Pass the verified OTP back up so password reset can use it
            if (onSuccess) onSuccess(finalOtp);

            - if (otpValue.length > 6){}
              if (otpValue.length < 6){}

            - const result = verifyOTP(email, otpValue);
                const result = await verifyOTP(email, otpValue);

            - onSuccess()
                if (onSuccess) onSuccess(otpValue); // Parent can ignore or use the OTP

        - Modified CreateNewPassword.jsx

            - Old:
                const handleVerifySuccess = () => {}
            - New:
                const handleVerifySuccess = (verifiedOtp) => {
                    setShowOtpModal(true);

                    // If VerifyOTPModal passes back a verified OTP (including after resend),
                    // store it so password-reset-confirm uses the correct, latest code.
                    if (verifiedOtp) {
                    setResetData((prev) => {
                        const updated = { ...prev, otp: verifiedOtp };
                        sessionStorage.setItem('reset_data', JSON.stringify(updated));
                        return updated;
                    });
                    }
                }



    - OBSERVATION:

        - When re-click an old reset link and user unable to land on the “Link has expired” card, with the button there taking agin to the verify otp modal window.

        - However, once it is verified in the first attempt, user unable to verify it with the same otp (which is correct) again but need to stopping the verify modal apears.

        - BACKEND:
            - models.py--------------------

                - Added new fields on User
                    - password_reset_verified = models.BooleanField(default=False)
                    - password_reset_verified_at = models.DateTimeField(null=True, blank=True)

                - Why needed them (old behavior):

                    - Previously, the final password reset step (PasswordChangeSerializer) depended directly on:
                        - user.otp
                        - user.otp_created_at

                    - That forced users to keep the OTP alive in the DB until the very last step:
                        - If user cleared OTP immediately after verification, the final reset failed ("Invalid or expired OTP.").
                        - If user did not clear OTP, the same link/OTP could be reused or retried in multiple tabs/windows.

                - What the new fileds solve (new behavior):
                    - The decouple "OTP correctly verified" from "OTP still stored":

                        - After successfull OTP verification for password reset, we:
                            - Set password_reset_verified = True
                            - Set password_reset_verified_at = now
                            - Clear otp and otp_created_at
                        - This actual password change now checks this verification flag instead of re-checking the OTP.

                    - Security:
                        - OTP is truly one‑time: we don’t need it around in the DB to finish the reset.
                        - Verification session is time‑bounded (15 minutes) and cleared after success.

                    - Maintainability:
                        - Clear separation:
                            - OTP -> just for proving control of the email.
                            - password_reset_verified -> state for the short "you can now set new password" window.

            - serializers.py: PasswordChangeSerializer-----------

                - Old logic issues:
                    - It always:
                        - Used user.otp_created_at to compute a 15-min expiry.
                        - Checked user.otp == data['otp']
                    - Problems:
                        - If OTP was cleared (after a previous successful reset), user.otp_created_at could be None → we had to hack around that.

                        - Even for a correctly verified OTP (with a separate verify step), the serializer still insisted on seeing the OTP again:
                            - After we fixed “clear OTP early,” this caused "Invalid or expired OTP." when the OTP was consumed.

                - New logic:
                    - Primary path: user verification flags first:

                        - If password_reset_verified is True and password_reset_verified_at is set:
                            - Allow password change if now <= verified_at + 15 minutes.
                            - Skip any OTP checks; attach user to validated_data and return.

                    - Fallback path(legacy):
                        - Only if there's no verification flag, fall back to the old OTP+uuidb64 behavior.
                            - Recompute expiry from otp_created_at
                            - check user.otp == data['otp'] and expiry

                    - Security + maintainability:
                        - Avoids fragile None timestamp workarounds.
                        - Makes the OTP truly transient—used once, then replaced with a high‑level “verified” state.
                        - Keeps backward compatibility if some older flow still posts otp and hasn’t used the verification flag.


            - views.py: password reset related views--------------------

                - Key changes:
                    - 1. VerfiyAccountView_v3 (password_reset branch)
                        - Old behavior:
                            - For purpose='password_reset':
                                - Only validated OTP + expiry.
                                - Did not clear OTP.
                                - Meant the same OTP in the link stayed valid and could be reused.

                        - New behavior:
                            - For valid, non‑expired OTP and purpose='password_reset':
                                - Set password_reset_verified = True
                                - Set password_reset_verified_at = now
                                - Clear otp and otp_created_at
                                - Return "OTP verified for password reset."

                        - Why:
                            - Makes OTP strictly one-time use.
                            - Leaves a short, clearly defined window(via the serializer) for the final password change.

                    - 2. ResetPasswordVerifyEmailView_v2
                        - When issuing a new reset link:
                            - Now also resets any old reset state:
                                - password_reset_verified = False
                                - password_reset_verified_at = None
                        - Why:
                            - Each email link represents its own independent reset flow.
                            - Old verification state cannot “bleed into” a new link.

                    - 3. PasswordChangeAPIView:
                        - Old behavior:
                            - After setting the new password, it:
                                - Cleared user.otp and otp_created_at.
                        - New behavior:
                            - After successful reset:
                                - Clears:
                                    - otp
                                    - otp_created_at
                                    - password_reset_verified
                                    - password_reset_verified_at

                        - Why:
                            - Once the password is changed, the reset session is fully consumed.
                            - Link and any intermediate state are unusable afterward.


                    - 4. CheckOTPOnlyView (soft check for link validity):
                        - Old behavior:
                            - Several iterations:
                                - First version: just checked user.otp and basic expiry.
                                - Later we briefly tried to treat password_reset_verified as “still valid” to keep the page from expiring after verification.
                                - That made it harder to enforce “this link is dead if you re-click it.”

                            - Final behavior (current):
                                - Very strict:
                                    - Returns 400 if:
                                        - user missing, or
                                        - otp missing, or
                                        - user.otp empty, or
                                        - user.otp != otp from the link, or
                                        - otp_created_at older than 2 minutes.

                                    - Returns 200 only if the stored OTP:
                                        - Exists,
                                        - Matches the link,
                                        - Is still within the short expiry.

                            - Why:
                                - This endpoint purely answers: “Is this email+OTP link itself still valid?”
                                - After verification, we clear user.otp, so any later /check-otp/ with that link fails (correct “expired” behavior for re-clicks).
                                - The open tab doesn’t rely on this endpoint anymore after initial load, so it isn’t affected.


        - Frontend:
            - Refactored File: CreateNewPassword.jsx-----------
                - 1. Initialization of resetData:

                    - Reads email, otp, uuidb64 from:
                        - URL query (first load from email link).
                        - Or sessionStorage("reset_data") (refresh / same tab).
                    - Why:
                        - Ensures the page survives refreshes without losing the reset context.
                        - Avoids depending on query params that we later strip out.

                - 2. URL cleanup + guard effect:

                    - Effect:
                        - If resetData.email && resetData.otp && resetData.uuidb64:
                            - If URL still has search params, do navigate("/create-new-password", { replace: true }) to clean query.
                        - Else:
                            - If linkStatus !== 'expired' → navigate("/forgot-password").
                            - If linkStatus === 'expired' → stay and show ExpiredLinkCard.

                    - Old issue:
                        - It always redirected to /forgot-password when resetData was empty, even for an expired link, so you never saw the “Link expired” UI.

                    - New behavior:
                        - Legit link with missing data (manual URL typing) → redirect.
                        - Expired link (after soft check fails and we clear resetData) → show ExpiredLinkCard.


                - 3. Soft OTP check (checkOTPValidity):

                    - Now runs only once on initial mount:
                        - Uses the initial resetData snapshot.

                    - If valid:
                        - linkStatus = 'valid'.
                    - If invalid:
                        - linkStatus = 'expired', clear sessionStorage("reset_data") and local resetData.

                    - Old issue:
                        - When the effect depended on resetData, any later update (e.g., after OTP verification or resend) could re-trigger the check and suddenly mark the session expired.

                    - New benefit:
                        - One decision per page load:
                            - Fresh click of the link → run soft check.
                            - Already-open verified tab → no re-check after OTP verification.
                            - Second click of the same link (new tab/mount) → soft check fails (OTP cleared) → immediate “expired link” UI.

                - 4. handleVerifySuccess + showOtpModal

                    - When OTP is successfully verified:
                        - setShowOtpModal(true) → unlocks the password form.
                        - If verifiedOtp is provided, update resetData.otp and persist it in sessionStorage.

                    - Why:
                        - Keeps a clear “OTP verified, now you can change your password” state.
                        - The final reset step still sends an otp (for backward compatibility), but the real gating is now on the backend flag.


        - Security, maintainability, optimization summary

            - Security
                - OTP is:
                    - Time-bound (short window).
                    - Single-use (cleared immediately after verification for password reset).

                - Reset links:
                    - Cannot be reused after OTP verification or password change.
                    - Correctly show “expired” when re-clicked.

                - No user existence leakage:
                    - Reset email and OTP checks use generic errors.

                - Final password change:

                    - Requires a verified reset session (password_reset_verified) within a clear time window.

            - Maintainability
                - Clear responsibilities:
                    - Models: hold durable state (password_reset_verified, timestamps).

                    - Views:
                        - Verify OTP and set/clear flags.
                        - Soft-check just answers “is this link (email+OTP) still valid?”
                        - Final reset uses serializer and then clears everything.

                    - Frontend:
                        - Single soft-check per mount.
                        - Guards separate “expired link” vs “invalid access” vs “normal flow.”

                    - Less fragile logic around None timestamps and reusing OTP.

            Optimization / UX
                - Minimal backend calls:
                    - One soft-check on page open.
                    - One verify OTP call.
                    - One final reset call.

                - Stable behavior on:
                    - Refresh.
                    - Link re-click after verification.
                    - Resend OTP flows.

    - Password Reset – Full Lifecycle (Happy Path + Expired/Re‑click)-----------

        - Actors:

            User
            Browser (React app)
            Backend (Django/DRF)
            DB (User table)

        - 1. Request reset link

        -----------------------
            User -> Browser: Open /forgot-password
            User -> Browser: Enter email, submit form
            Browser -> Backend: POST /api/v1/user/password-reset/ { email }


        - Backend:

            - Look up User by email (non-enumerating)
            - Generate otp, set:
                user.otp
                user.otp_created_at = now
                user.password_reset_verified = False
                user.password_reset_verified_at = None

            - Build link:

                /create-new-password?action=verify-reset
                &email=...
                &otp=...
                &uuidb64=...

            - Send reset email
            - Return 200 generic message


        - Backend -> Browser: 200 { detail: "If an account exists..." }
        - Browser -> User: Show "Reset email sent" confirmation

        - 2. User clicks link (first time)
        ---------------------------------

            - User -> Browser: Click link in email
            - Browser: Load /create-new-password with query (email, otp, uuidb64)

            - Browser (CreateNewPassword.jsx):

                - Initialize resetData from URL and sessionStorage
                - Clean URL (navigate to /create-new-password without query)
                - Soft-check link:

        - Browser -> Backend: POST /api/v1/user/check-otp/ { email, otp }

        - Backend (CheckOTPOnlyView):

            - Look up user by email

            - Validate:
                user.otp exists
                user.otp == otp from link
                now - user.otp_created_at <= 2 min

            - If all OK: return 200 "OTP is valid."
            - Else: return 400 "Invalid or expired OTP."

        - Backend -> Browser:

            - 200 -> linkStatus = "valid"
            - 400 -> linkStatus = "expired", clear resetData/sessionStorage

        - [linkStatus == "expired"]
            - Browser -> User: Show ExpiredLinkCard (button -> /forgot-password)
            (flow ends here for expired/invalid link)

        - [linkStatus == "valid"]
            - Browser -> User: Show VerifyOTPModal (email shown, form locked)

        - 3. OTP verification step

        --------------------------
            - User -> Browser: Enter 6-digit OTP in modal, submit
            - Browser -> Backend: POST /api/v1/user/auth/verify-account-v2
                { email, otp, purpose: "password_reset" }

        - Backend (VerfiyAccountView_v3, password_reset path):

            - Look up user by email
            - Check:
                user.otp exists
                user.otp == otp
                now - user.otp_created_at <= 60 sec (tighter window for reset verify)

            - On success:
                user.password_reset_verified = True
                user.password_reset_verified_at = now
                user.otp = "" (consume OTP)
                user.otp_created_at = None
                save
                return 200 { message: "OTP verified for password reset." }

            - On failure:
                return 400 with appropriate error (invalid/expired)

        - Backend -> Browser: 200 success

            - Browser (VerifyOTPModal.onSuccess):

                - Close modal: setShowOtpModal(true) in CreateNewPassword
                - Optionally update resetData.otp with verifiedOtp (for legacy fallback)
                - Form becomes enabled

            - Browser -> User: Show "Create New Password" form (unlocked)


        - 4. Final password change
        -------------------------

            - User -> Browser: Enter new password + confirm, submit form
            - Browser -> Backend: POST /api/v1/user/password-reset-confirm/
                { uuidb64, password, otp (may be present) }

        - Backend (PasswordChangeSerializer.validate):

            - Decode uuidb64 -> user

            - Primary path: use verification flags
                if user.password_reset_verified and password_reset_verified_at:
                    if now <= verified_at + 15 min:
                        accept; attach user to validated_data

                    else:
                        error: session expired (ask for new link)

            - Fallback path (legacy): if no verification flags, use otp + otp_created_at

                - Check 15 min expiry
                - Check user.otp == provided otp

            - Run Django password validators
            - On success: return validated data (including user)

        - Backend (PasswordChangeAPIView):

            - user = serializer.validated_data["user"]

            - user.set_password(new_password)

            - Clear reset state:
                user.otp = ""
                user.otp_created_at = None
                user.password_reset_verified = False
                user.password_reset_verified_at = None

            - save

            - Return 200 { details: "Password has been reset successfully." }


        - Backend -> Browser: 200 success

            - Browser -> User: Toast "Password changed successfully", redirect to /login


        - 5. Re-clicking the same link after verification or reset
        ----------------------------------------

            - User -> Browser: Click same email link again
            - Browser: New mount of /create-new-password with query (email, otp, uuidb64)

            - Browser:

                - Initialize resetData from URL
                - Soft-check again:

            - Browser -> Backend: POST /api/v1/user/check-otp/ { email, otp }


        - Backend (CheckOTPOnlyView, after OTP consumed):

            - user.otp is now "" (cleared at verification)
            - Conditions fail (no active otp / mismatch)
            - Return 400 { detail: "Invalid or expired OTP." }

        - Backend -> Browser: 400
            - Browser:
                - linkStatus = "expired"
                - Clear resetData and sessionStorage
                - IMPORTANT: guard effect sees linkStatus === "expired" and does NOT redirect

        - Browser -> User: Show ExpiredLinkCard
            - Button can navigate to /forgot-password to start a new reset flow

    - Soft check (/check-otp/) only answers: “Is this specific email+OTP link still good?”

    - Hard verify (/auth/verify-account-v2 with purpose='password_reset') consumes the OTP and opens a short “verified” session.

    - Final reset (/user/password-reset-confirm/) uses the verified session (not the OTP) and then clears everything.

    - Re-click / reuse of the same link always ends in “expired” once OTP is consumed or timed out.

> Phase 7: Logout Page Component------------------------------------------

    - logout to redirect straight to /login and add a simple, reusable “logged out” banner on the login page, then adjust Logout.jsx to just perform the action and navigation.

        - So visiting /logout logs out and drops the user on the sign‑in page with a subtle confirmation, without an extra standalone logout page.

        - Logout flow

            - Logout.jsx now:
            - Calls logout() in a useEffect.
            - Shows a success Toast.
            - Immediately redirects to /login with navigation state { loggedOut: true }.
            - Renders nothing (its only job is the side effect + redirect).

        - Logged‑out banner on login

            - Login.jsx now:
            - Uses useLocation() to read location.state?.loggedOut.
            - When loggedOut is true, shows a small alert alert-info banner above the login form:
            - “You have been logged out. Please sign in again to continue.”


        - What to do after logout:
            - The primary next step after logout is usually “sign in again”

            - Because of that, the most common, least-confusing pattern is:
                - Redirect to /login.
                - Show a small “You have been logged out” banner.
                - Let the user stay there and decide whether to log in or go elsewhere.

            - Auto‑redirecting to / after a few seconds means:
                - The user loses the login form that was right in front of them.
                - They might now have to click “Login” again from the navbar.
                - It can feel like the app “moved” on its own just as they were about to type credentials.

            - So instead of auto-navigating away from /login, keep:
                - Redirect to /login on logout (what we have now).
                - Show the banner there.
                - Optionally auto-hide the banner after a few seconds, but do not redirect.

        - auto-hide the banner after a few seconds, but do not redirect---------
            - File: Login.jsx-

                // Optional: show a small banner if user was just logged out
                const [showLoggedOutBanner, setShowLoggedOutBanner] = useState(!!location.state?.loggedOut)

                // A useEffect starts a 5‑second timer and then hides the banner.
                useEffect(() => {
                    if (location.state?.loggedOut) {
                    const timer = setTimeout(() => {
                        setShowLoggedOutBanner(false)
                    }, 5000) // auto-hide after 5 seconds

                    return () => clearTimeout(timer)
                    }
                }, [location.state?.loggedOut])

                // In the renderer: now derives showLoggedOutBanner from that state.
                {showLoggedOutBanner && (
                  <div className="alert alert-info mb-3" role="alert">
                    You have been logged out. Please sign in again to continue.
                  </div>
                )}



        - Fixed heights on the login layout so the card can grow when the banner is visible, keeping the Sign In button inside the card, and also correct the banner auto-hide timer.

            - The layout issue comes from the fixed heights on the section and card; when the banner is added, the content overflows and the Sign In button appears visually outside the card.


            - Solution: two small structural fixes in frontend/src/views/auth/Login.jsx--
                - Changed container and card to use min-height instead of fixed height:

                    - Section: style={{ marginTop: "130px", minHeight: "50vh" }} (was height).
                    - Card: style={{ minHeight: "400px" }} (was height).

            - With these changes, the card will expand to fit the banner + form, so the Sign In button stays neatly inside the card-body in both normal and “logged out” cases.


    - Removed unneccessary console logs from the auth.jsx
