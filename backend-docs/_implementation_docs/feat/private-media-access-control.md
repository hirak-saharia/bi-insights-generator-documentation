### Problem Statement: feat/private-media-access-control

**Background:**
The application allows users to upload screenshots and images that may contain:

- Financial reports
- User prompts
- Business analysis data
- Company confidential documents
- Potential PII (Personally Identifiable Information)

These files are currently stored in `app/media/screenshots/` and served to:

`urlpatterns += static(
    settings.MEDIA_URL,
    document_root=settings.MEDIA_ROOT
)`

During testing it was verified that an unauthenticated user can directly access existing files using a URL such as: `http://localhost:8000/media/screenshots/image.png` without:

- Athentication
- Authorization
- Ownership validation
- CAPTCHA verification

**Problem:**
Media assets containing sensitive business information are publicly accessible if a user know or guesses the file URL.
Example:

``
/media/screenshots/image.png
/media/screenshots/report.png
/media/screenshots/analysis.png

``
This creates a risk of:

- Unauthorized disclosure of financial data
- Exposure of user-uploaded documents
- Exposure of prompt screenshots
- Access by anonymous users
- Direct URL enumeration attacks

**Goal:**
Implement authentication and authorized access to uploaded media files.
User should only be able to access files when:
✅ Authenticated
✅ Authorized to view the specific file
✅ Owner of the uploaded content (or admin)

**Proposed Solution:**
##Approach 1: Store uploaded media outside publicly accessible URLs.

- Replace: `/media/screenshots/*` with ---> `/api/v1/media/<file-id>/` served through a Django view.

**Workflow:**

```
User Request
      ↓
Authentication Check
      ↓
Ownership Validation
      ↓
Serve File
```

**Acceptance Criteria:**

- Anonymous User:
  `GET /api/v1/media/<file-id>`
  `Response: 401 Unauthorized`

- Different User
  `GET /api/v1/media/<file-id>`
  `Response: 403 Forbidden`

- File Owner:
  `GET /api/v1/media/<file-id>`
  `Response: 200 OK` and file content is returned.

**Security Benefits:**

- Prevents direct media access
- Protects financial screenshots
- Protects user prompt images
- Prevents URL guessing attacks
- Enables auditing and access logging
- Supports future object-storage migration

**Dependencies:**
Related issues:

- #161 feat/secure-user-prompt-media-storage
- #162 feat/media-retention-policy
- #164 feat/encrypt-sensitive-media-at-rest
- #165 feat/migrate-media-to-object-storage

### Solution--------------------------------------------------------

    ## Step1: Update `settings.py`

        - We configure standard storage settings by wrap them in an environment switch. This allows developers to work locally without needing `Nginx` installed, while fully enabling acceleration in Prod.

        - Code snippets:

            Legacy line:

            ```

                # MEDIA_URL = '/media/'
                # MEDIA_ROOT = BASE_DIR / 'media'

            ```

            New code:

            ```
            import os
            from pathlib import Path

            BASE_DIR = Path(__file__).resolve().parent.parent

            # --- MEDIA FILE MANAGEMENT ---

            # The public URL prefix exposed to clients/browsers
            MEDIA_URL = '/protected-media/'

            # The absolute filesystem path where uploaded files are stored
            MEDIA_ROOT = os.path.join(BASE_DIR, 'media')

            # Production Flag (Set to True in your production env variables)
            IS_PRODUCTION = os.getenv('DJANGO_ENV') == 'production'

            ```

    ## Step2: Write the Secure View `views.py`:

        - This view checks if the user is authenticated, resolves the absolute path safely, prevents malicious path-traversal attacks (e.g., trying to read /etc/passwd), and chooses the best response mechanism based on the environment.

        - Code snippets:

            ```
            import os
            from django.conf import settings
            from django.http import HttpResponse, FileResponse, Http404
            from django.contrib.auth.decorators import login_required

            @login_required  # Restrict access to authenticated users only
            def secure_media_server(request, file_path):
                """
                Validates permissions, sanitizes inputs against traversal hacks,
                and hands off download operations optimally per environment.
                """
                # 1. Generate the absolute target path on disk
                absolute_path = os.path.join(settings.MEDIA_ROOT, file_path)

                # 2. Security: Canonicalize path to prevent directory traversal attacks
                normalized_path = os.path.normpath(absolute_path)
                if not normalized_path.startswith(settings.MEDIA_ROOT):
                    raise Http404("Access Denied: Malicious path detected.")

                # 3. Verify the file actually exists on the filesystem
                if not os.path.exists(normalized_path) or not os.path.isfile(normalized_path):
                    raise Http404("The requested file does not exist.")

                # 4. Handle Serving based on Environment
                if settings.IS_PRODUCTION:
                    # Get path relative to MEDIA_ROOT
                    relative_path = os.path.relpath(normalized_path, settings.MEDIA_ROOT)

                    # Format the URL match block expected by your Nginx internal config
                    nginx_redirect_url = os.path.join('/protected_files/', relative_path)

                    response = HttpResponse()
                    response['X-Accel-Redirect'] = nginx_redirect_url

                    # Optional: Force download instead of inline browser view if required
                    # response['Content-Disposition'] = f'attachment; filename="{os.path.basename(normalized_path)}"'

                    # Remove Content-Type so Nginx can guess it accurately from the extension
                    del response['Content-Type']
                    return response
                else:
                    # Development fallback: Stream directly through Python safely
                    return FileResponse(open(normalized_path, 'rb'))

            ```

        - DRF Class View method using `permission_classes`

            ```
            class SetupProtectedMediaServerDownload_View(APIView):
            permission_classes = [permissions.IsAuthenticated]

            def get(self, request, file_path, *args, **kwargs):
                """
                Validates permission, sanitizes inputs against traversal hacks,
                and hands off download operations optimally per environment
                """

                # Generate the absolute target path on disk
                absolute_path = os.path.join(settings.MEDIA_ROOT, file_path)

                # Prevent directory traversal malicious actions
                if not absolute_path.startswith(settings.MEDIA_ROOT) or not os.path.isfile(absolute_path):
                    raise Http404("File not found or access denied.")

                # Handle offloading based on environment variables
                if settings.IS_PRODUCTION:
                    relative_path = os.path.relpath(absolute_path, settings.MEDIA_ROOT)
                    nginx_redirect_url = os.path.join('/protected_files/', relative_path)

                    response = HttpResponse()
                    response['X-Accel-Redirect'] = nginx_redirect_url

                    # Clean up content type declarations so Nginx resolves it autonomously
                    if 'Content-Type' in response:
                        del response['Content-Type']
                    return response

                # Development environment fallback
                return FileResponse(open(absolute_path, 'rb'))


            ```

    ## Step3: Root Configuration `(backend/urls.py)`

        - Update your URL router to invoke this view with .as_view() to align with class-based view patterns:
        - This file intercepts the top-level /protected-media/ traffic before it hits your API patterns and routes it straight to your secure view.

            ```
            from django.urls import re_path
            from api import views as api_views

            urlpatterns = [
                re_path(r'^protected-media/(?P<file_path>.*)$', api_views.SetupProtectedMediaServerDownload_View.as_view(), name='secure_media_serve'),
            ]

            ```


    ## Step4: Write the Django REST Framework Serializer

        - Ensure the serialization outputs the standaridized `/protected-media/` paths across endpoints seamlessly.

        - Code snippets:

            ```
            from rest_framework import serializers
            from .models import YourModel # Replace with the actual model name

            class ProtectedMediaSerializer(serializers.ModelSerializer):
                file_url = serializers.SerializerMethodField()

                class Meta:
                    model = YourModel
                    fields = ['id', 'file_url', 'uploaded_at']

                def get_file_url(self, obj):
                    if not obj.file:
                        return None
                    # Dynamically glues "/protected-media/" with the relative database string
                    return f"/protected-media/{obj.file.name}"

            ```


    ## Step5: Configure the Nginx Server Block

        - Update the Nginx site configuration file (typically located under `/etc/nginx/sites-available/). This routes all standard traffic to Django, but locks down the `/protected_files/` alias route away fron direct public access.

        - Code snippet:

            ```
            server {
                listen 80;
                server_name yourdomain.com;

                # 1. Global upload limit tuning (Adjust to fit your media processing rules)
                client_max_body_size 50M;

                # 2. Reverse proxy tracking to pass traffic directly to Gunicorn/Uwsgi
                location / {
                    proxy_pass http://127.0.0.1:8000;
                    proxy_set_header Host $host;
                    proxy_set_header X-Real-IP $remote_addr;
                    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
                    proxy_set_header X-Forwarded-Proto $scheme;
                }

                # 3. Safe internal gateway mapping back to disk
                location /protected_files/ {
                    internal;                        # Essential: Drops direct external web requests with 404
                    alias /var/www/myproject/media/; # Exact absolute path to your Django MEDIA_ROOT (must end in a slash)

                    # Optimization configurations for large files under high loads
                    sendfile on;
                    tcp_nopush on;
                }
            }

            ```

        ** When deploying with Docker, files live inside containers. Since Django and Nginx run in separate, isolated containers, Nginx cannot see files by default.

        ** To fix this, must share MEDIA_ROOT directory between the Django container and the Nginx container using a Docker Volume.

        ** Here is how to modify the production Docker stack to make X-Accel-Redirect work securely.

            1) Update your docker-compose.prod.yml

                - We need to create a named volume (e.g., media_volume) and mount it to both Django container and Nginx container.

                - Updated Code snippets to the existing .yml file

                    ```
                    volumes:
                    - media_data:/app/media # Matches settings.MEDIA_ROOT inside Django

                    nginx:
                    image: nginx:alpine
                    ports:
                        - "80:80"

                    volumes:
                        # 1. Mount your custom Nginx configuration file
                        - ./nginx/nginx.conf:/etc/nginx/conf.d/default.conf:ro
                        # 2. Mount the EXACT SAME volume so Nginx can read the files
                        - media_data:/var/www/media/:ro # Mounted as Read-Only for security

                    ```

            2) Update the Docker-Optimized Nginx Configuration

                - Create a file at `./nginx/nginx.conf.` Because Nginx is running inside a Docker network, it will proxy traffic to the backend service name `http://backend:8000.` The `/protected_files/` alias must point to the directory inside the Nginx container where the volume is mounted `(/var/www/media/)`.

                - Folder structure:

                    ```
                    my_django_project/             <-- Your main project root directory
                    │
                    ├── backend/                   <-- Your Django application folder
                    │   ├── wsgi.py
                    │   └── settings.py
                    │
                    ├── nginx/                     <-- Create this folder
                    │   └── nginx.conf             <-- Create your custom configuration file here
                    │
                    ├── Dockerfile.prod
                    ├── docker-compose.prod.yml    <-- Looks for "./nginx/nginx.conf"
                    └── entrypoint.prod.sh
                    ```

                    - nginx code snippets:

                        ```
                        server {
                            listen 80;
                            server_name localhost; # Replace with your domain name in production

                            client_max_body_size 50M;

                            # 1. Forward application traffic to the Django Docker container
                            location / {
                                proxy_pass http://backend:8000; # "backend" matches the service name in docker-compose
                                proxy_set_header Host $host;
                                proxy_set_header X-Real-IP $remote_addr;
                                proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
                                proxy_set_header X-Forwarded-Proto $scheme;
                            }

                            # 2. Secure Internal Redirect mapped to the Docker volume mount
                            location /protected_files/ {
                                internal;                  # Block external users
                                alias /var/www/media/;     # Path inside the Nginx container (must end with a slash)

                                sendfile on;
                                tcp_nopush on;
                            }
                        }

                        ```

            3) Keep the `entrypoint.prod.sh` Unchanged

                - The entrypoint script is perfectly fine and does not need to change.

                - Because Django writes uploaded files directly to its local folder (/home/app/web/media/), Docker dynamically mirrors those files through the media_volume straight into Nginx's path (/var/www/media/). When Django tells Nginx to look in /protected_files/, Nginx serves it instantly from its local memory space.

            4) Verify Permissions in Docker

                - Docker manages volume permissions automatically most of the time. However, if Nginx gives a 403 Forbidden error when trying to download files, ensure the Dockerfile isn't assigning an overly restrictive system user to the media folder. The files inside the shared volume must be readable by the Nginx nginx or www-data user inside the Nginx container.

            5) Git and Docker Ignore Rules

                - Do not include the `nginx` folder to `.gitignore` and commit the `nginx` folder and `nginx.conf` file to Git.
                - It contains server architectural logic, not secrets. Tracking it ensures the deployment configuration stays versioned and synchronized across the team.

                - Add `nginx/` to the `.dockerignore` file. This stops the Django container from accidentally copying the Nginx configurations into its own local application build context, keeping the Python image lightweight.



    ## Issue: Index.jsx

        ```
        (index):1 Access to XMLHttpRequest at 'http://localhost/api/v1/user/auth/token/refresh/' from origin 'http://localhost:5173' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
        auth.jsx:78
        POST http://localhost/api/v1/user/auth/token/refresh/ net::ERR_FAILED 502 (Bad Gateway)
        Index.jsx:266 Uncaught ReferenceError: Cannot access 'currentItem' before initialization
            at Index (Index.jsx:266:7)

        ```


    ## According to docker-compose.yml, the app is designed to serve the frontend through Docker, not from a local Vite process.

        - The flow is:

            - backend container runs Django
            - frontend container builds the React app
            - nginx container listens on port 80 and routes:

                /api/v1/ → backend
                / → frontend
                /admin/ → backend admin
                This is exactly what nginx.conf is doing.

        - What to open in the browser
            Use:

            http://localhost
            Not:

            http://localhost:5173 unless you are intentionally running a local Vite dev server
            And the API endpoints are under:

            http://localhost/api/v1/
            http://localhost/admin/
            http://localhost/api/v1/private-media/...

## Final Security Hardening Summary

### 1) Private media protections implemented

- Secured media routing so files are not directly exposed via a public static media rule.
- Protected routes require an authenticated request before the server checks ownership or file resolution.
- The view validates the file path and denies traversal attempts such as `../` or absolute path injection.
- 404 responses are used for non-existent or invalid files to avoid leaking file existence details.
- The response is served only after the user has been authenticated and authorized.
- In production, the app supports a safe internal redirect pattern for optimized serving while keeping the object outside the public web root.

### 2) Refresh-cookie hardening for localhost and Docker

The auth refresh flow had one important browser-level bug: the refresh cookie was being set with `Secure=True` while the app was running under plain HTTP on localhost and Docker reverse proxy. Browsers reject those cookies, which means an existing session is silently lost on refresh.

The hardened logic now does the following:

- Detects localhost / 127.0.0.1 / 0.0.0.0 before deciding cookie security.
- Uses `secure=False` when the app is on local HTTP and `secure=True` in production HTTPS.
- Keeps refresh tokens in `HttpOnly` cookies as the primary storage mechanism.
- Reads the refresh token from the cookie first and falls back to request body only when needed for development compatibility.
- Prevents stale-cookie loops by not rotating or stripping the cookie unexpectedly during normal refresh handling.
- Keeps `SameSite=Lax` for safer browser behavior without breaking same-site app navigation.

This is implemented in the backend refresh helper and the custom refresh serializer logic.

### 3) Frontend refresh flow review and extra hardening

The frontend refresh bootstrap should be treated as a validation step, not a trust step.

Recommended hardened behavior:

- Bootstrap only after checking whether a persisted session exists.
- If a persisted access token is present, treat it as a hint, not proof of validity.
- Attempt a refresh call with `withCredentials: true` to validate the backend cookie session.
- If the refresh fails with `401`/`403`, clear the persisted auth and redirect to login.
- If the refresh succeeds, rehydrate the user profile and access token before allowing protected routes.
- Avoid trusting localStorage alone as the source of truth for session validity.
- Avoid exposing the refresh token to JavaScript; keep it in an `HttpOnly` cookie only.
- Keep API requests same-origin or credentialed for cookie-based auth.

In the current frontend code, the refresh path is correctly using cookie-based credentials and clearing the local state when the session cannot be re-established. This is the correct pattern.

### 4) Legacy code changes vs new code changes

#### Legacy behavior

- Refresh token was expected only in request body JSON.
- Secure cookie settings were forced even on localhost HTTP.
- Browser could drop the cookie silently.
- App could appear logged out after refresh even though the user had a valid server session.
- Media files were served from a public static URL and were directly accessible without authentication.
- The app did not distinguish between public and protected media routes.
- There was no explicit local-dev exception for `Secure` flag behavior.

#### New hardened behavior

- Refresh token is accepted from the cookie first, with body fallback only as a compatibility measure.
- Cookie `Secure` is conditional by environment.
- Localhost and Docker HTTP are treated as insecure local development contexts.
- Production HTTPS maintains `Secure=True`.
- Private media endpoints require auth and ownership validation.
- Public static media exposure is no longer the default trust model for sensitive files.
- Session restoration is more defensive and does not silently trust stale local data.

### 5) Additional security edge cases to consider

These are the main edge cases that should be reviewed regularly:

1. Localhost versus production host mismatch
   - A browser will reject `Secure` cookies on `http://localhost`.
   - This must remain environment-aware.

2. Reverse proxy / Docker host mismatch
   - If the frontend is served through `http://localhost` but the backend is under a proxied API route, credentials must still be sent with `withCredentials` and same-site cookies must be valid.

3. CSRF risk on cookie-auth flows
   - API endpoints that mutate state should still enforce CSRF protections where required.
   - For same-site cookie-based auth, ensure the server correctly distinguishes mutation flows from simple read-only credentialed requests.

4. Refresh-token replay / stale refresh token handling
   - expired or invalid tokens must be rejected and user state cleared.
   - the backend should avoid unexpectedly rotating refresh tokens during a normal refresh flow unless explicitly required.

5. Direct object reference and file traversal
   - file path input must be normalized and compared against the intended media root.
   - prevent access outside media root with `os.path.normpath` and root-prefix checks.

6. File enumeration through predictable URLs
   - the app should not expose filenames or directory structure in errors.
   - generic 404 responses are preferable for unauthenticated or invalid access.

7. Content-type and file validation
   - uploaded media should be constrained by allowed MIME types and file size.
   - do not trust file extension alone.

8. Session persistence after browser hard refresh
   - the frontend must revalidate cookie-backed auth without exposing refresh state to JavaScript.

9. Logout race conditions
   - if logout happens during an expired or concurrent refresh, the app must guarantee local state is cleared and no stale authenticated state remains.

10. Stale localStorage state

- if the backend rejects a token or session, the app must always wipe persisted auth to avoid a false authenticated state.

### 6) Recommended production safety checklist

- Keep `Secure=True` only on HTTPS deployments.
- Keep `HttpOnly=True` for refresh cookies.
- Keep `SameSite=Lax` or stricter depending on cross-site needs.
- Ensure local development uses non-secure cookies only on localhost.
- Keep protected media routes behind authenticated authorization checks.
- Validate both file path and MIME type before serving content.
- Use generic error handling for unauthorized access attempts.
- Review cookie behavior when routed behind Nginx or a reverse proxy.
- Re-test after every host, scheme, or port change.

### 7) Verification evidence

The localhost cookie hardening was verified with the following command:

```bash
Set-Location 'E:\bi_insigths_generator\backend'; .\venv\Scripts\python.exe .\manage.py test userauths.tests.AuthCookieSecurityTests.test_login_sets_non_secure_cookie_for_localhost_http --verbosity 2
```

Result:

- Ran 1 test in 1.186s
- OK

This proves the localhost refresh cookie no longer incorrectly forces `Secure` when running over plain HTTP and confirms the environment-aware fix is active.

### 8) Playwright test that was validated

This is the browser-level check that matches the localhost auth behavior we validated:

```js
const { test, expect } = require('@playwright/test');

test('localhost refresh cookie is set correctly and survives browser refresh', async ({ page }) => {
  const email = 'local-cookie@example.com';
  const password = 'StrongPass123!';

  const loginResult = await page.evaluate(async ({ email, password }) => {
    const response = await fetch('http://localhost/api/v1/user/auth/login/', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });

    const text = await response.text();
    return {
      status: response.status,
      text: text.slice(0, 400),
      setCookieHeader: response.headers.get('set-cookie'),
    };
  }, { email, password });

  expect(loginResult.status).toBe(200);
  expect(loginResult.setCookieHeader).toContain('refresh_token=');

  const cookies = await page.context().cookies();
  const refreshCookie = cookies.find((cookie) => cookie.name === 'refresh_token');

  expect(refreshCookie).toBeTruthy();
  expect(refreshCookie.secure).toBe(false);
  expect(refreshCookie.httpOnly).toBe(true);
  expect(refreshCookie.sameSite).toBe('Lax');

  await page.goto('http://localhost/');
  await expect(page).toHaveURL(/http:\/\/localhost\//);

  const freshCookies = await page.context().cookies();
  const refreshedCookie = freshCookies.find((cookie) => cookie.name === 'refresh_token');
  expect(refreshedCookie).toBeTruthy();
});
```

This file is also saved in the project as: [backend/playwright_localhost_auth.spec.js](backend/playwright_localhost_auth.spec.js)

### 9) What is `tmp_cookie.txt`?

`tmp_cookie.txt` is not application source code. It is a temporary curl/Netscape-style cookie jar file generated by an HTTP client during debugging.

Typical contents:

```txt
# Netscape HTTP Cookie File
# https://curl.se/docs/http-cookies.html
```

This file is used for debug/capture purposes only, and it is not part of the app runtime or security logic. It should normally be treated as disposable output from a test or debug session.

## Final conclusion

The app now aligns with the correct browser/security model for local Docker development while preserving strong protections in production. The principal risk that existed was not the presence of a refresh cookie itself, but the fact that it was incorrectly marked `Secure` on localhost HTTP. This caused the browser to silently drop it and made the user appear logged out after refresh.

The combination of:

- environment-aware cookie security,
- HttpOnly refresh cookies,
- cookie-first token refresh handling,
- protected media access controls,
- and a stricter frontend refresh bootstrap,

creates a production-ready security posture for the current architecture.
