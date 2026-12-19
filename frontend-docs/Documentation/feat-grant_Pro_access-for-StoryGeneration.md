# Feature Plan: Grant Pro Access for Story Generation

## File purpose

This document defines a standalone architecture and implementation plan for granting Pro access to a user after admin review of a support-led unlock request.

It is designed to:

- preserve legacy backend behavior
- minimize risk to existing story generation flows
- separate support ticket lifecycle from entitlement lifecycle
- support phased rollout across backend and frontend

---

## Objective

Enable approved users to continue Story Generation and Re-Generate flows after Free plan token exhaustion, without using support request `closed` status as the entitlement source of truth.

---

## Visualize workflow

User reaches Free plan limit -> support-led Pro unlock request created -> admin reviews request -> admin explicitly approves or rejects unlock -> system updates user entitlement state -> generation endpoints consult entitlement state -> approved user can continue Story Generation and Re-Generate -> support request can then be closed as a ticket lifecycle action

---

## Problem statement

Current behavior suggests a support request may be used as an indirect trigger for continued access.

That is risky because:

- support request `closed` does not always mean approved
- ticket lifecycle and access entitlement are different concerns
- a user can have multiple upgrade requests over time
- generation endpoints should depend on user access state, not ticket status

---

## Core design principle

### Separate these two domains:

1. **Support workflow domain**
   - request type
   - threaded conversation
   - review status
   - ticket closure

2. **Entitlement domain**
   - whether user may continue generating stories
   - whether user has Pro unlock privileges
   - optional validity window / token policy / manual revocation

Support requests may influence entitlement decisions, but they must not _become_ the entitlement model.

---

## Recommended architecture

## 1. Source of truth for access

Add a dedicated user entitlement state.

### Recommended minimal model strategy

Use one of these approaches.

### Option A — simplest and most compatible

Add fields directly to the user model.

Suggested fields:

- `access_plan` = `free | pro`
- `pro_access_granted_at` nullable datetime
- `pro_access_granted_by` nullable FK to admin user
- `pro_access_reason` nullable string
- `pro_access_expires_at` nullable datetime
- `pro_access_is_manual` boolean

### Option B — more extensible

Create a separate entitlement table.

Example:

- `UserAccessGrant`
  - user
  - grant_type
  - is_active
  - granted_by
  - granted_at
  - expires_at
  - source_support_request
  - metadata

### Recommendation

For this codebase, **Option A** is the best first implementation.

Why:

- minimal code changes
- easier to query from generation endpoints
- lower migration risk
- simpler frontend integration

Keep Option B as a future evolution if multiple grant types or audit-heavy access policy becomes necessary.

---

## 2. Support request approval state

Add a dedicated approval/resolution field to `SupportRequest` for upgrade requests.

### Recommended fields on `SupportRequest`

- `review_decision` = `pending | approved | rejected`
- `decision_at` nullable datetime
- `decision_by` nullable FK to admin user
- `decision_notes` optional text

### Important

Do **not** reuse:

- `status`
- `closed`
- `answered`

as the entitlement decision.

Those remain ticket lifecycle states.

---

## 3. Recommended semantics

### Support request fields

- `status` = operational lifecycle
  - `open`
  - `in-review`
  - `answered`
  - `closed`

### Approval fields

- `review_decision` = entitlement/business outcome
  - `pending`
  - `approved`
  - `rejected`

This lets the system support valid scenarios such as:

- approved + closed
- rejected + closed
- pending + in-review
- approved + answered

---

## Non-breaking rollout strategy

## Phase 1 — additive backend changes only

Add fields without removing legacy logic.

### Backend additions

- user entitlement fields
- support request decision fields
- admin update API support for decision fields
- read serializer exposure for frontend

### Legacy safety

- do not remove existing `status`
- do not remove existing `admin_reply`
- do not change support thread endpoints unexpectedly

---

## Phase 2 — generation gate uses entitlement state

Update Story Generation and Re-Generate gating.

### Current likely logic

- user monthly token usage checked
- if limit reached -> block

### New logic

Pseudo behavior:

1. user requests story generation
2. system checks active entitlement
3. if user has active Pro manual unlock -> allow generation
4. else if user is still Free and monthly limit reached -> block
5. return structured response for frontend

### Result

Free-limit blocking remains intact for normal users.
Approved users bypass the Free-limit gate through explicit entitlement state.

---

## Phase 3 — frontend reflects entitlement and review state

Frontend should separately show:

- support request status
- unlock review decision
- user licensing/access state

Minimal dashboard changes can come later.

---

## Backend solution design

## A. Data model changes

### User model additions

Recommended fields:

```text
access_plan: CharField(default='free')
pro_access_is_manual: BooleanField(default=False)
pro_access_granted_at: DateTimeField(null=True, blank=True)
pro_access_granted_by: ForeignKey(User, null=True, blank=True)
pro_access_reason: CharField(blank=True, default='')
pro_access_expires_at: DateTimeField(null=True, blank=True)
```

### SupportRequest additions

```text
review_decision: CharField(default='pending')
decision_at: DateTimeField(null=True, blank=True)
decision_by: ForeignKey(User, null=True, blank=True)
decision_notes: TextField(blank=True, default='')
```

---

## B. Decision rules

### Approve unlock

When admin approves an `upgrade-request`:

- set `review_decision = approved`
- stamp `decision_at`
- stamp `decision_by`
- optionally persist `decision_notes`
- set user `access_plan = pro`
- set `pro_access_is_manual = True`
- set `pro_access_granted_at`
- set `pro_access_granted_by`
- set `pro_access_reason = support_request_approved`

### Reject unlock

When admin rejects:

- set `review_decision = rejected`
- stamp decision metadata
- do not grant Pro access

### Revoke unlock

Optional admin capability later:

- revert user `access_plan` to `free`
- clear or archive manual grant metadata

---

## C. Generation gate behavior

### Generation endpoints affected

- story generation
- regenerate story
- any future premium-only generation flows

### Recommended helper

Add a single backend helper such as:

- `has_active_pro_access(user)`

### Suggested logic

```text
If user.access_plan == 'pro' and manual grant is active:
		allow
Else if monthly free limit exhausted:
		block
Else:
		allow
```

### Optional expiry support

If `pro_access_expires_at` exists:

- allow only if now <= expiry

---

## D. API design

## 1. Support request detail API

Extend response with decision fields:

- `review_decision`
- `decision_at`
- `decision_by_email`
- `decision_notes`

## 2. Admin support request update API

Allow admin to update:

- `status`
- `review_decision`
- `decision_notes`

Business rule:

- if `review_decision = approved` for `upgrade-request`, user entitlement update occurs atomically

## 3. User profile / dashboard / licensing API

Expose user entitlement state:

- `access_plan`
- `pro_access_is_manual`
- `pro_access_granted_at`
- `pro_access_expires_at`

---

## Transaction and consistency requirements

Approval must be atomic.

### Visualize workflow

Admin approves request -> support request decision saved -> user entitlement saved -> both commit together -> no partial state where request says approved but user still cannot generate

Use `transaction.atomic()` around:

- support request decision update
- user entitlement update

---

## Backward compatibility strategy

## Keep legacy intact

Do not break:

- current support request status flow
- current threaded message flow
- current `admin_reply` compatibility field
- current token usage summaries

## Adjust only where needed

### Required adjustments

- token-limit enforcement helper must consult entitlement state
- licensing/dashboard serializers must expose new plan/access fields
- admin review UI must expose approval decision separately from status

### Avoid these anti-patterns

- granting Pro because `status == closed`
- granting Pro because `admin_reply` is non-empty
- granting Pro by scanning the latest support message text

---

## Frontend solution design

## 1. Support request detail page

Admin view should show separate controls:

- lifecycle status
- unlock review decision
- decision notes
- threaded follow-up composer

User view should show:

- support request lifecycle
- unlock review outcome
- whether account access has been granted

### Recommended admin UX

#### Card A: Request lifecycle

- `open / in-review / answered / closed`

#### Card B: Unlock decision

- pending / approved / rejected
- decision notes
- clear explanation that approval grants Pro access

#### Card C: Threaded follow-up

- communication only

---

## 2. Licensing page

When approved:

- show effective access model as Pro
- show manual unlock badge or note
- optionally show approval timestamp

When pending:

- show pending state clearly

When rejected:

- keep Free state
- show request outcome if needed

---

## 3. Dashboard cards

Future minimal dashboard changes may include:

- plan badge switch from Free to Pro
- token gating indicator changes
- support-led unlock note

This should be a separate small step, not mixed into entitlement backend work.

---

## Security considerations

## Admin-only approval

Only staff/superuser may:

- approve unlock
- reject unlock
- revoke unlock

## Auditability

Always store:

- who approved
- when approved
- why approved

## Do not trust frontend-only state

Generation endpoints must read backend entitlement state directly.

---

## Suggested implementation order

## Backend Step 4.1

- add user entitlement fields
- add support request decision fields
- create migrations

## Backend Step 4.2

- update serializers to expose decision + entitlement fields

## Backend Step 4.3

- update admin support review API to save decision and grant entitlement atomically

## Backend Step 4.4

- update story generation and regenerate gate to use entitlement helper

## Frontend Step 4.1

- show decision state in support request detail for admin and user

## Frontend Step 4.2

- show granted access state in licensing / minimal dashboard UI

---

## Acceptance criteria

### Support approval

- admin can explicitly approve or reject upgrade requests
- support request lifecycle remains separate from decision

### Entitlement

- approved user receives backend Pro entitlement state
- rejected user remains Free

### Generation gate

- approved user can continue Story Generation after former Free limit block
- approved user can continue Re-Generate flow
- non-approved user is still blocked at Free limit

### Compatibility

- existing support message thread remains intact
- legacy support request behavior remains operational
- dashboard can be updated later with minimal changes

---

## Open decisions

These should be finalized before implementation:

1. Is manual Pro unlock permanent or time-bound?
2. Should manual Pro unlock set `access_plan = pro`, or should it be a separate override flag?
3. Can one user have multiple approved upgrade requests?
4. Should rejecting a request require decision notes?
5. Should posting an admin follow-up after approval auto-close the request?

---

## Recommended answer to the current business rule question

### Correct rule

Grant Pro access when:

- admin explicitly approves an upgrade request

### Incorrect rule

Do not grant Pro access merely because:

- support request status is `closed`

---

## Minimal-change recommendation

If the goal is fast delivery with low risk:

1. add approval fields to `SupportRequest`
2. add entitlement fields to user model
3. approve request -> update user access atomically
4. update generation gate helper
5. make small licensing/dashboard UI adjustments later

This path keeps the legacy codebase stable while introducing a clean entitlement model.

---

## Concrete mini-plan: Dashboard, Usage, and Licensing alignment after Grant Pro access

## Objective

Provide a minimal, file-by-file implementation plan for updating frontend plan messaging after Pro entitlement is granted, without expanding scope beyond necessary UI alignment.

---

## Visualize workflow

Admin approves unlock -> backend exposes entitlement state -> Licensing page reflects granted access -> Dashboard replaces Free-limit warning with active-access messaging -> Usage page keeps metrics but removes stale blocked-state language

---

## Scope of this mini-plan

This section covers only the frontend alignment needed after backend Grant Pro access logic is complete.

It does **not** redefine the backend entitlement architecture above.

---

## Expected backend data prerequisites

Before these frontend changes are implemented, backend responses should expose at least:

- `access_plan`
- `pro_access_is_manual`
- `pro_access_granted_at`
- `pro_access_expires_at` (if used)

Optional but useful:

- `review_decision`
- `decision_at`
- `decision_by_email`

---

## File-by-file mini-plan

## 1. Licensing alignment

### File

- [frontend/src/views/student/Licensing.jsx](src/views/student/Licensing.jsx)

### Objective

Reflect the user’s real granted access state on the Licensing page after admin approval.

### Visualize workflow

Licensing page loads -> entitlement fields read from auth/profile/dashboard payload -> plan badge and access model switch from Free to Pro/manual Pro -> support CTA changes based on granted access state

### Required changes

#### A. Replace inferred plan-only logic with entitlement-aware logic

Current plan resolution appears to infer access from values such as:

- `subscription_plan`
- `plan`
- `tier`

Update it so it also respects:

- `access_plan`
- `pro_access_is_manual`

### Suggested derived flags

```text
isProPlan
isManualProUnlock
isFreePlan
```

#### B. Update badge and access wording

Examples:

- `bi-Insights Free`
- `bi-Insights Pro`
- `Support-unlocked Pro`

#### C. Update summary cards

Change these sections to reflect entitlement:

- current access model
- subscription status
- renewal model

Recommended wording for manual unlock:

- `Support-managed Pro access`
- `Manual Pro unlock active`
- `Unlocked by admin review`

#### D. Update CTA behavior

If user is still Free:

- keep `Request Pro unlock`

If user already has Pro via manual unlock:

- change CTA to `Contact support for plan help`
- or de-emphasize the CTA entirely

#### E. Optional display

Show:

- grant timestamp
- manual unlock badge
- access source note

### Acceptance criteria

- Licensing no longer shows user as Free after backend grant
- CTA does not continue prompting an already-approved user to request unlock again
- manual Pro access is visually distinguishable from a future paid subscription model

---

## 2. Dashboard alignment

### File

- [frontend/src/views/student/Dashboard.jsx](src/views/student/Dashboard.jsx)

### Objective

Replace Free-limit warning language with entitlement-aware status once Pro access has been granted.

### Visualize workflow

Dashboard loads -> backend stats/access fields inspected -> plan warning card switches from blocked Free messaging to active Pro/manual unlock messaging -> support CTA changes only when necessary

### Required changes

#### A. Update derived subscription state

Current dashboard appears to use Free-limit state for messaging such as:

- `Free plan limit reached`
- `Story generation is paused`

Add entitlement-aware checks so that a granted Pro user does not continue seeing blocked-state messaging.

### Suggested derived flags

```text
hasActiveProAccess
isManualProUnlock
isFreePlanLimitReached
showFreeLimitWarning
```

### Recommended logic

```text
If hasActiveProAccess:
  showFreeLimitWarning = false
Else if free limit reached:
  showFreeLimitWarning = true
Else:
  show normal Free-plan state
```

#### B. Update subscription/help text

Examples for granted users:

- `Pro access active`
- `Story generation is available`
- `Unlocked via admin review`

#### C. Update plan cards

The current dashboard subscription cards should:

- stop presenting the user as blocked if entitlement is active
- show the Pro/manual unlock state clearly
- keep support CTA only where relevant

#### D. Keep usage numbers intact

Do not change story counts or usage metrics unnecessarily.

This step is only about entitlement-aware display, not analytics redesign.

### Acceptance criteria

- Dashboard no longer shows `Free plan limit reached` for a granted Pro user
- Dashboard no longer says story generation is paused for a granted Pro user
- Dashboard clearly communicates manual/support-managed Pro access

---

## 3. Usage page alignment

### Likely files

- [frontend/src/views/student/Usage.jsx](src/views/student/Usage.jsx)
- [frontend/src/components/hooks/useUsageSummary.js](src/components/hooks/useUsageSummary.js)

### Objective

Keep usage analytics intact while making token-limit messaging entitlement-aware.

### Visualize workflow

Usage page loads -> analytics still show token totals -> entitlement state checked -> UI explains whether Free-limit enforcement still applies -> blocked-state copy removed for granted Pro users

### Required changes

#### A. Preserve analytics

Do not remove:

- token usage totals
- monthly usage summary
- chart data
- metered activity

#### B. Change blocked-state messaging

If user has active Pro entitlement:

- do not say generation is paused
- do not say Free-limit contact-support action is required

Instead show:

- `Pro access active`
- `Expanded generation access enabled`
- `Usage is tracked, but Free-plan gating no longer applies to your account`

#### C. Optional access badge

Add a small badge like:

- `Manual Pro unlock active`
- `Support-managed Pro access`

### Acceptance criteria

- Usage page continues showing metrics normally
- Usage page no longer implies the user is blocked after Pro entitlement is granted
- Usage language is aligned with Licensing and Dashboard

---

## 4. Auth/profile dependency check

### Files to inspect

- [frontend/src/store/auth.jsx](src/store/auth.jsx)
- any profile-fetching backend endpoint consumed by auth state

### Objective

Ensure the frontend auth user object actually contains the new entitlement fields used by Dashboard and Licensing.

### Visualize workflow

User logs in or session restores -> profile payload received -> auth store contains entitlement fields -> Licensing/Dashboard/Usage can render correct Pro state without extra guesswork

### Required checks

- verify `access_plan` reaches `useAuth()` consumer
- verify manual unlock metadata is available if the UI needs it

### Acceptance criteria

- frontend does not rely on stale `plan` heuristics alone
- entitlement-aware UI can render from trusted backend state

---

## 5. Re-generate flow alignment

### File to inspect

- [frontend/src/views/base/ReGeneratePromptPage_v3.jsx](src/views/base/ReGeneratePromptPage_v3.jsx)

### Objective

Confirm the regenerate UI does not continue presenting Free-limit blocking language once backend entitlement gating has been updated.

### Visualize workflow

Granted user opens re-generate flow -> backend allows access -> frontend does not show stale support-escalation copy -> behavior stays consistent with Story Generation

### Required checks

- inspect any plan-limit handling logic
- update wording if it still assumes Free-only gating

### Acceptance criteria

- Story Generation and Re-Generate communicate the same entitlement state

---

## Minimal implementation order for frontend alignment

### Step F1

Update auth/profile consumption so entitlement fields are available.

### Step F2

Update [frontend/src/views/student/Licensing.jsx](src/views/student/Licensing.jsx).

### Step F3

Update [frontend/src/views/student/Dashboard.jsx](src/views/student/Dashboard.jsx).

### Step F4

Update [frontend/src/views/student/Usage.jsx](src/views/student/Usage.jsx) and related hooks only as needed for messaging alignment.

### Step F5

Sanity-check [frontend/src/views/base/ReGeneratePromptPage_v3.jsx](src/views/base/ReGeneratePromptPage_v3.jsx).

---

## Compact checklist

### Licensing

- [ ] read entitlement fields from backend/auth state
- [ ] show Pro/manual unlock state correctly
- [ ] update plan badge and access model text
- [ ] adjust Request Pro unlock CTA for already-approved users

### Dashboard

- [ ] replace Free-limit reached warning for granted Pro users
- [ ] replace paused generation messaging for granted Pro users
- [ ] show support-managed/manual Pro messaging

### Usage

- [ ] keep analytics unchanged
- [ ] remove blocked-state copy for granted Pro users
- [ ] show entitlement-aware usage note if needed

### Cross-check

- [ ] verify auth/profile payload exposes entitlement fields
- [ ] verify Re-Generate flow messaging stays aligned with Story Generation
