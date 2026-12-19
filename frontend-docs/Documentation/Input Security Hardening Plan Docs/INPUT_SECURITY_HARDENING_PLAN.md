# Input Security Hardening Plan

## Purpose

This document defines the future hardening plan for user input validation, sanitization, output encoding, and file upload security across the project.

Current state:

- `frontend/src/helpers/sanitize.js` is a **UX-oriented input normalization helper**.
- It is **not** the primary security boundary.
- Real enforcement must happen on the backend and at output/render time.

---

## 1. Current Assessment

### What the current frontend helper does well

- Prevents disruptive typing behavior by avoiding aggressive trimming during `onChange`.
- Escapes user-entered text using DOM APIs.
- Applies max-length constraints before values grow too large in the UI.
- Provides basic helper functions for text, prompt, filename, and HTML escaping.

### What it does not guarantee

- It can be bypassed completely by direct API requests.
- Regex-based XSS filtering is not a complete defense.
- It does not provide context-aware output encoding for every rendering context.
- It does not validate actual uploaded file content.
- It does not replace backend serializer/model validation.
- It does not protect unsafe HTML rendering if raw HTML is ever intentionally rendered.

### Security rule going forward

- **Frontend helper = UX cleanup / normalization**
- **Backend validation = security enforcement**
- **Output encoding = XSS prevention**
- **CSP + safe rendering = defense in depth**

---

## 2. Trust Boundary Model

Treat the following as untrusted at all times:

- All form input from React
- All uploaded files
- All JSON payloads sent to API endpoints
- Any text returned from external LLM providers before review/encoding
- Any URL, filename, email body fragment, or prompt stored in the database

Primary enforcement boundary:

- Django serializers
- Django model validation where appropriate
- Safe output rendering on frontend and backend templates

---

## 3. Field Classification Strategy

Before implementation, classify every input field into one of these buckets:

### A. Plain text fields

Examples:

- `report_name`
- `visual_type`
- `display_name`
- `profession`

Rules:

- Trim on submit/server-side only
- Enforce min/max length
- Optionally collapse repeated whitespace if business rules require it
- Reject control characters except approved whitespace
- No HTML allowed

### B. Long plain text / prompt fields

Examples:

- `prompt`
- `review`
- follow-up question text

Rules:

- Preserve line breaks if needed
- Trim only at submission or backend normalization stage
- Enforce size limits
- No HTML allowed unless explicitly required later

### C. Rich text / HTML fields

Examples:

- None currently required for normal user input

Rules:

- Do not support this unless there is a real product need
- If added later, use allowlist sanitization with `DOMPurify` on frontend and backend sanitization again before persistence/rendering

### D. Filenames

Examples:

- upload names
- attachment names

Rules:

- Never trust client-provided file names
- Normalize or replace with generated names server-side
- Store original name only if needed and only as metadata

### E. Uploaded files

Examples:

- `screenshot`

Rules:

- Validate size
- Validate MIME type
- Validate actual image content
- Rename file safely on backend
- Store outside executable/static code paths

---

## 4. Concrete Project File Map

### Frontend

#### `frontend/src/helpers/sanitize.js`

Role now:

- Keep as frontend normalization helpers only

Future actions:

- Rename helper intent in comments to avoid implying full security protection
- Keep functions focused on:
  - whitespace-safe typing behavior
  - client-side max length
  - basic normalization
- Do not rely on regex replacement here as the main security layer

Suggested direction:

- `sanitizeText()` -> keep as `normalizeTextInput()` in a later refactor
- `sanitizePrompt()` -> keep as `normalizePromptInput()` in a later refactor
- `escapeHtml()` -> keep for display-only helper usage where necessary

#### `frontend/src/views/base/StoryGeneratorPage.jsx`

Current responsibilities:

- Client-side required-field checks
- File type and size checks
- Basic input normalization during typing

Future actions:

- Keep user-friendly validation messages here
- Add submit-time normalization if needed before sending payload
- Do not add complex security logic here
- Continue to avoid raw HTML rendering

#### `frontend/src/**` (global review)

Future actions:

- Audit for any `dangerouslySetInnerHTML`
- Audit for raw URL injection into `href`, `src`, inline style, or script contexts
- Ensure API data is always rendered as text unless explicitly sanitized and allowed

---

### Backend

#### `backend/api/serializer.py`

This should become the main validation layer for API payloads.

Priority actions:

- Add explicit validation for:
  - `Visual` creation payloads
  - story generation payloads
  - follow-up payloads
  - review payloads
  - email payloads
- Add `validate_<field>()` methods for:
  - `report_name`
  - `visual_type`
  - `prompt`
  - `review`
  - `display_name`
  - `profession`
  - email-related text fields
- Enforce:
  - length limits
  - presence rules
  - allowed content rules
  - normalization rules
- Reject invalid data with clear serializer errors

Recommended additions:

- Create shared validator helpers inside backend API utilities
- Use them from multiple serializers to avoid duplicated logic

#### `backend/api/views.py`

Role:

- Endpoint orchestration and ownership/security checks

Future actions:

- Keep business logic here, not low-level input cleaning
- Ensure every endpoint uses a validating serializer before processing
- Validate ownership before fetching file-backed resources
- For uploads, ensure failures occur before downstream processing
- Review endpoints such as:
  - `VisualListsCreateView`
  - `GenerateStoryView`
  - `GenerateStoryView_v2`
  - `GenerateStoryView_v3`
  - `GenerateFollowUpView`
  - `SendEmailAPIView`

#### `backend/api/models.py`

Role:

- Database schema and optional defensive model-level validation

Future actions:

- Add model `clean()` methods for critical invariants if useful
- Keep serializer validation as first-line API enforcement
- Consider model-level validation for reusable domain constraints such as:
  - non-empty `report_name`
  - screenshot requirements
  - text size guardrails

#### `backend/backend/settings.py`

Future actions:

- Review and strengthen:
  - CSP configuration
  - secure cookies
  - CSRF settings
  - allowed hosts/origins
  - upload limits
  - security headers
- Align with existing CSP guidance already present in project docs

#### `backend/requirements.txt`

Potential future additions depending on chosen design:

- `bleach` for backend HTML sanitization if HTML input is ever allowed
- `Pillow` for image validation if not already relied upon by Django image handling
- `python-magic` or equivalent for stronger MIME/content detection if deployment supports it

#### `backend/api/tests.py`

Future actions:

- Add serializer and endpoint tests for malicious and malformed input
- Add file upload tests
- Add edge-case length and encoding tests

---

## 5. Required Future Backend Validator Set

Create shared backend validators for the following categories.

### Plain text validator

Use for:

- `report_name`
- `visual_type`
- `display_name`
- `profession`

Checks:

- type is string
- trim once on submit/server side
- required or optional behavior
- min/max length
- optional allowed-character policy
- reject null bytes and dangerous control characters

### Prompt/review validator

Use for:

- `prompt`
- `review`
- follow-up question text
- generated email subject/body inputs where applicable

Checks:

- type is string
- preserve line breaks if required
- trim leading/trailing outer whitespace only on submit if desired
- max length
- reject null bytes and unsupported control characters
- treat as plain text, not HTML

### Filename validator

Use for:

- uploaded file metadata only

Checks:

- strip path separators
- normalize unicode if needed
- remove control chars
- do not use client filename as storage key

### Image upload validator

Use for:

- `screenshot`

Checks:

- maximum size
- allowed MIME types
- actual image verification
- safe extension mapping
- reject corrupted files
- reject mismatched extension/content

---

## 6. Rich HTML Content Policy

### Current recommendation

Do **not** accept arbitrary HTML from users unless there is a confirmed product requirement.

### If HTML support is introduced later

Implement both:

1. Frontend allowlist sanitization with `DOMPurify`
2. Backend sanitization before save/render

Allow only explicitly approved tags/attributes.
Examples of tags that may be considered if needed later:

- `p`
- `br`
- `strong`
- `em`
- `ul`
- `ol`
- `li`

Disallow by default:

- `script`
- `style`
- event handlers such as `onclick`
- `iframe`
- `object`
- `embed`
- `svg` unless carefully justified
- unsafe URLs such as `javascript:` or `data:` where not explicitly needed

---

## 7. Output Encoding Rules

Apply encoding based on where data is rendered.

### React text nodes

Safe when values are rendered normally inside JSX.
Example:

- `<div>{userValue}</div>`

### Dangerous contexts to review

- `dangerouslySetInnerHTML`
- URL attributes such as `href`, `src`
- inline styles
- template-generated HTML emails
- markdown-to-HTML conversion output

### Email rendering review

Because email generation exists in backend views, review any path that renders user-supplied text into:

- HTML email templates
- markdown output
- rich email content

Rule:

- Escape or sanitize before inserting user input into HTML emails
- Do not assume markdown conversion is safe by itself

---

## 8. File Upload Hardening Plan

For `screenshot` uploads:

### Frontend

- Keep friendly checks for file size and MIME type
- Continue preview only for accepted file candidates

### Backend

Must enforce again regardless of frontend checks:

- max upload size
- allowed content type
- actual image decode/verification
- safe renaming strategy
- storage path review

Recommended implementation details:

- validate file size in serializer or custom validator
- attempt image verification using image-processing library
- generate safe file name on save
- reject files with double extensions or mismatched content

---

## 9. Testing Checklist

### Frontend tests

Add tests for `frontend/src/helpers/sanitize.js`:

- preserves spaces during typing
- preserves prompt line breaks during typing
- respects max length
- does not crash on non-string input

### Backend tests

Add tests in `backend/api/tests.py` for:

- invalid `report_name`
- empty or oversized `prompt`
- malformed review payloads
- invalid email payloads
- oversized screenshot upload
- spoofed MIME type upload
- corrupted image upload
- direct API requests bypassing frontend helper
- suspicious strings such as script payloads being safely treated as text

### Rendering tests

Review or add tests for pages/components that display:

- prompts
- reviews
- report names
- generated narratives
- email previews/templates if applicable

---

## 10. Step-by-Step Implementation Plan

### Phase 1 — Clarify helper purpose

Checklist:

- [ ] Update comments in `frontend/src/helpers/sanitize.js` to state these helpers are for normalization, not full security
- [ ] Keep current typing-safe behavior for text inputs and textareas
- [ ] Audit frontend usage of the helper functions

Deliverable:

- Clear distinction between UX cleanup and real validation

### Phase 2 — Centralize backend validation

Checklist:

- [ ] Add shared backend validator functions in API utility module
- [ ] Add serializer `validate_<field>()` methods for plain text fields
- [ ] Add serializer validation for prompt/review/follow-up payloads
- [ ] Normalize input on server-side submit path
- [ ] Return consistent validation error messages

Deliverable:

- Server-side enforcement for all critical input fields

### Phase 3 — Harden upload validation

Checklist:

- [ ] Add backend screenshot validator
- [ ] Enforce size limit server-side
- [ ] Verify actual image content server-side
- [ ] Generate safe storage names
- [ ] Review storage path and access rules

Deliverable:

- File uploads no longer rely on frontend checks

### Phase 4 — Review output rendering

Checklist:

- [ ] Audit React for `dangerouslySetInnerHTML`
- [ ] Audit backend email/markdown rendering paths
- [ ] Ensure user input is escaped or sanitized per context
- [ ] Review any external LLM output before rendering into HTML contexts

Deliverable:

- Reduced XSS risk from display-time rendering

### Phase 5 — Optional HTML allowlist support

Checklist:

- [ ] Confirm whether any user field truly needs HTML
- [ ] If yes, add `DOMPurify` on frontend for that specific field only
- [ ] Add backend HTML sanitization allowlist
- [ ] Document allowed tags and attributes

Deliverable:

- Safe and explicit HTML support only where required

### Phase 6 — Add security tests

Checklist:

- [ ] Add serializer validation tests
- [ ] Add upload validation tests
- [ ] Add input edge-case tests
- [ ] Add rendering safety regression tests

Deliverable:

- Repeatable verification of security behavior

### Phase 7 — Strengthen configuration

Checklist:

- [ ] Review CSP settings in Django settings
- [ ] Review CSRF and cookie settings
- [ ] Review upload size and request size limits
- [ ] Review production security headers

Deliverable:

- Better defense in depth

---

## 11. Suggested Implementation Order for This Repository

1. Harden serializers in `backend/api/serializer.py`
2. Add upload validation for `Visual` screenshot handling
3. Review `backend/api/views.py` endpoints that accept text payloads
4. Audit React rendering and remove any unsafe HTML rendering paths
5. Add tests in `backend/api/tests.py`
6. Update documentation and comments
7. Add `DOMPurify` only if HTML input is later approved

---

## 12. Immediate Priority Mapping by Feature

### Story generation flow

Files:

- `frontend/src/views/base/StoryGeneratorPage.jsx`
- `frontend/src/helpers/sanitize.js`
- `backend/api/serializer.py`
- `backend/api/views.py`
- `backend/api/models.py`

Hardening focus:

- `report_name`
- `visual_type`
- `prompt`
- `screenshot`
- generated story rendering safety

### Review flow

Files:

- `backend/api/serializer.py`
- `backend/api/views.py`
- `backend/api/models.py`
- relevant frontend review form components

Hardening focus:

- `review`
- `display_name`
- `profession`
- reply rendering safety

### Follow-up flow

Files:

- `backend/api/serializer.py`
- `backend/api/views.py`

Hardening focus:

- `follow_up_question`
- downstream model persistence
- output rendering safety

### Email flow

Files:

- `backend/api/serializer.py`
- `backend/api/views.py`
- `backend/templates/email_template.html`
- `backend/templates/emails/`

Hardening focus:

- subject validation
- safe interpolation into email HTML
- markdown-to-HTML review

---

## 13. Acceptance Criteria

This hardening effort can be considered complete when:

- All critical API write endpoints validate input server-side
- File upload validation is enforced on backend
- Frontend helpers are documented as normalization utilities only
- No unsafe HTML rendering path remains without explicit sanitization
- Tests cover malicious and malformed input cases
- Security configuration has been reviewed and documented

---

## 14. Final Recommendation

Do not expand the current frontend helper into a false sense of full security.

Use it for:

- typing-friendly normalization
- UX constraints
- light preprocessing

Use backend validation and safe output rendering for actual security enforcement.
