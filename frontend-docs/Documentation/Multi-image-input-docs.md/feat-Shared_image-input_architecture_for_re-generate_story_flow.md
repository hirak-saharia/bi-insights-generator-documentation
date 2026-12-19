> feat: Shared image-input architecture for re-generate story flow

    Labels: enhancement feature backend frontend refactor
    Milestone: Phase 2 — Multi-image input
    Epic: Multi-image input + shared image architecture
    Depends on: Issue 1 (shared image components + VisualImage model must exist first)

    → Background:

        - ReGeneratePromptPage_v2 currently shows the original screenshot as a read-only <img> and passes all data via URL query params from NarrativeDetail. There is no mechanism for users to upload a new or replacement image before re-generating. The generate-story_v2/ endpoint reuses the original visual_id unchanged, so the image context is always locked to the first generation.

        - This feature gives users full image control on re-generate, using the shared infrastructure from Issue 1.

    → Goal:

        - Allow users to keep, remove, or replace the original images and optionally add new ones when re-generating a story, while preserving the original narrative history unchanged.

    → Probable Design decision:

        - When the user changes the image set on re-generate, a new Visual context is created (not a mutation of the original). This preserves the integrity of all existing Narrative records that reference the original Visual.

        - If the user keeps all original images unchanged and only edits the prompt, the existing visual_id is reused.

    → Acceptance Criteria:

        * Re-generate page loads original images from the backend (not from URL query params)

        * User can keep all original images (default) and re-generate with prompt change only

        * User can remove one or more original images from this regeneration context

        * User can upload new images to add alongside or replace original images

        * Zoom + pan modal works on original and newly added images identically

        * Original narrative is never modified

        * If image set is unchanged: reuses original visual_id

        * If image set changes: creates a new Visual + linked VisualImage rows, then generates story

        * New narrative is linked to the (new or original) visual_id

        * URL query param passing of screenshot URLs and visual data is eliminated



    → Backend Checklist:

        - Regenerate context endpoint:

            * Add GET regenerate-context/<narrative_id>/ view

            * Returns: narrative_id, prompt, visual_id, report_name, visual_type, ordered images[] list (id, url, display_order, is_primary)

            * Enforce ownership: only narrative owner or admin

            * Guard against soft-deleted narratives

        - Visual Clone endpoint:

            * Add POST visuals/clone/ (or handle inside re-generate endpoint as an internal step)

            * Accepts: base_visual_id, retain_image_ids[], new_screenshots[]

            * If retain_image_ids matches all original images and no new screenshots: returns existing visual_id unchanged

            * If any change: creates new Visual (same report_name, visual_type, user), copies retained VisualImage rows, appends new uploads

            * Returns: visual_id (new or original), images[]


        - Ownership and validation:

            * Validate retain_image_ids belong to base_visual_id (prevent cross-visual image injection)

            * Validate new uploads: same rules as multi-image create (count, size, type)

            * Total image count (retained + new) must be 1–10

        - Story Generation:

            * generate-story_v2/ already accepts visual_id → no change needed, just passes new visual_id

            * Confirm captcha enforcement still applies for re-generate flow

        - Tests:

            - API test: GET regenerate-context/<id>/ → returns full image list
            - API test: clone with same images → same visual_id returned
            - API test: clone with one removed → new visual_id with reduced image set
            - API test: clone with new upload added → new visual_id with correct image count
            - API test: retain_image_ids referencing wrong visual → rejected 400
            - Regression: original narrative visual FK unchanged after re-generate



    → Frontend Checklist:

        - Frontend requirement analysis — two visual sections:

            * The re-generate page should clearly separate image responsibilities into two UI groups:

                1. Original images section
                2. New images section

            * Purpose of the split:

                - Reduce confusion between images that already belong to the current narrative context and images the user is adding only for the next regeneration
                - Let users make a deliberate decision: keep, remove, or supplement the original image set
                - Preserve trust that the original narrative history is unchanged while still allowing a richer next-generation context

            * Original images section — UX requirements:

                - Load from backend regenerate-context API, never from URL params
                - Show all current source images in a read-only-origin group
                - Each card should display:
                    - image preview
                    - Existing/Original badge
                    - view larger action
                    - remove-from-this-regeneration action
                - Removing an original image should not delete it from the original Visual
                - Removal should only affect the pending regeneration payload state
                - If all original images are removed, the page must require at least one new image before submit

            * New images section — UX requirements:

                - Place directly below the original images section
                - Use the same shared upload zone behavior as the create-story flow where possible
                - Support:
                    - click to browse
                    - paste from clipboard
                    - drag and drop
                - Each new image card should display:
                    - image preview
                    - New badge
                    - file name / size metadata
                    - view larger action
                    - remove action
                - New images exist only in local page state until submit succeeds

            * Combined interaction rules:

                - Both sections should feed one computed regeneration image set
                - The UI should show a combined count such as total selected images = retained originals + new images
                - Total count must remain consistent with shared upload policy, e.g. 1–10 images
                - Submit must be blocked when total selected images is 0
                - Submit must be blocked when total selected images exceeds the allowed maximum
                - Original and new images should use the same zoom/pan preview modal for consistency

            * State model recommendation:

                - Keep original images in a dedicated array from backend context, e.g. originalImages[]
                - Track retained originals separately, e.g. retainedOriginalImageIds or originalImages with isRetained flag
                - Keep newly uploaded files in a separate array, e.g. newImages[]
                - Derive final submit payload from both states rather than mutating one combined source array directly

            * Submission expectation:

                - If user only edits prompt and retains all original images with no new uploads, frontend should reuse the existing visual context path
                - If user removes any original image or adds any new image, frontend should switch to the clone/new-visual flow before story generation
                - This distinction should stay internal to the submit logic and remain invisible to the user

            * Visual hierarchy recommendation:

                - Section 1 title: Original images
                - Helper text: Images already linked to this narrative. You can keep or remove them for this regeneration.
                - Section 2 title: New images
                - Helper text: Add more screenshots to improve the next generated story.
                - Combined counter and validation feedback should sit near the upload zone or submit area

            * Accessibility expectations:

                - All image actions must be keyboard reachable
                - Remove actions must clearly announce whether they affect an original image or a new image
                - Section headings should be semantically separate for screen readers
                - Validation messages for total image count should be announced via aria-live

        - Remove URL query param pattern:

            * Remove the URLSearchParams construction in NarrativeDetail.handleRegenerateClick() — replace with navigation to /regenerate-prompt/?narrative_id=<id> only

            * Remove initialReportName, initialVisualType, initialScreenshotUrl, initialPrompt from URL params (data now fetched from backend)

            * Update re-generate page to call GET regenerate-context/<narrative_id>/ on mount

        - Re-generate page rebuild (ReGeneratePromptPage_v2 or new ReGenerateStoryPage)

            * On mount: fetch regenerate context, populate report name, visual type, images, prompt

            * Replace static read-only screenshot <img> with ImageGallery using shared ImageTile component from Issue 1

            * Mark original images with an ExistingImage badge/label so user can distinguish from newly added

            * Allow remove per tile (marks that image as "dropped from this regeneration")

            * Show upload zone below gallery for adding new images

            * Show total image counter consistent with create page: N / 10 images

            * Zoom + pan modal wired using ImagePreviewModal + useImagePreviewModal() from Issue 1


        - Submit flow:

            - On submit:
                1. call POST visuals/clone/ with base_visual_id, retain_image_ids[], new files
                2. receive visual_id (new or original)
                3. call generate-story_v2/ with visual_id + edited prompt
                4. navigate to new narrative detail page

            - Show loading state across both API steps
            - Show clear error if clone or generation fails

        - Prompt field:

            - Keep editable textarea from current page
            - Keep character limit logic from ReGeneratePromptPage_v3 (plan-based PROMPT_CHAR_LIMITS)
            - Populate from regenerate-context response, not URL params

        - Error and loading states:

            - Context load error (narrative not found or not owned): show friendly message + link back to dashboard

            - If context loads but images fail to render: show placeholder + retry

            - Clone step failure: surface backend validation message (use getBackendValidationMessage() already in ReGeneratePromptPage_v3)

        - Tests:

            - Manual: page loads with original images pre-populated
            - Manual: remove one original image + regenerate → new narrative with fewer images
            - Manual: add two new images + keep original → new narrative with 3 images
            - Manual: keep all original + edit prompt only → same visual_id reused
            - Manual: zoom/pan works on original and new images
            - Manual: submit with 0 images blocked
            - Manual: submit with 11 images blocked
            - Regression: original narrative detail page shows unmodified story and original images


        - Refactor note:

            - After this issue is complete:

                - Delete or archive ReGeneratePromptPage_v2 (the old version still using URL params)
                - Clean up commented-out ReGeneratePromptPage import in App.jsx
                - Remove orphaned query-param handling from NarrativeDetail.handleRegenerateClick()

        - Dependencies:

            * Issue 1 (feat: Multi-image input for story generation) must be merged first: ImageTile, ImagePreviewModal, useImagePreviewModal, useImageUploadManager, VisualImage model all required

            * Confirm Gemini multi-image support tested in Issue 1 before this page goes to production
