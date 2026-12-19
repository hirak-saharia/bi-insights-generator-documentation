> feat: Multi-image input for story generation:

    - Labels: enhancement feature backend frontend
    - Milestone: Phase 2 — Multi-image input
    - Epic: Multi-image input + shared image architecture

    - Background:

        - Currently StoryGeneratorPage accepts a single screenshot. The Visual model stores one ImageField. The Gemini utility accepts a single image_path. This limits users to one context image per generation, requiring multiple expensive API calls when working with multi-page or multi-visual BI reports.

    - Goal:
        - Allow users to upload 1–10 screenshots in a single generation flow, reducing repeated API calls and improving story quality for complex reports.

    - Acceptance Criteria:

        * User can upload between 1 and 10 images in one generation request
        * Images can be added via file picker, paste, and drag-and-drop
        * Each image shows a preview card with view-larger, remove, and reorder controls
        * Uploading beyond the 10-image cap is blocked with a clear error message
        * Single-image uploads continue to work exactly as before (backward compatibility)
        * The full existing zoom + pan modal works on every image in the gallery
        * Story generation uses all uploaded images as context
        * Original Visual.screenshot rows from before this feature remain accessible

    → Backend Checklist:

        - Data model:

            * Create VisualImage model with fields: id, visual (FK), image (ImageField), display_order, is_primary, caption (optional), created_at

            * Keep Visual.screenshot field during migration period (do not drop yet)

            * Write data migration: backfill each existing Visual.screenshot into a VisualImage row with display_order=1, is_primary=True

            * Add Meta.ordering = ['display_order'] on VisualImage

        - Serializer:

            * Add VisualImageSerializer (id, image, display_order, is_primary, caption)

            * Update VisualListSerializer to include nested images list

            * Add VisualCreateMultiSerializer to accept screenshots[] list (multipart)

            * Validate: 1–10 files, each ≤ 10 MB, types: JPG, PNG, WEBP, GIF


        - Views / endpoints:

            * Update VisualListsCreateView to accept multiple files in one request, keeping single-file path working

            * Add VisualImageAddView (POST visuals/<visual_id>/images/) for appending images later

            * Add VisualImageDeleteView (DELETE visuals/<visual_id>/images/<id>/) for removing individual images

            * Enforce per-user ownership on all new image views

            * Update VisualDetailView to return ordered image list

        - Gemini utility:

            * Refactor generate_story_with_gemini(image_path, prompt, user_id) → generate_story_with_gemini(image_paths: list, prompt, user_id)

            * Build Gemini contents payload as [prompt, image1, image2, ...]

            * Validate: max 10 images, max total payload ≤ 50 MB

            * Add fallback: if any single image fails to open, skip it and log a warning (do not abort entire generation)

            * Define explicit system prompt context for multi-image: "Treat all screenshots as part of the same BI report context. If screenshots conflict, note the ambiguity."

        - Story generation view:

            * Update GenerateStoryView_v2.post() to load all VisualImage rows for the given visual_id ordered by display_order

            * Pass image_paths list to refactored Gemini utility

            * Keep captcha enforcement, rate limiting, and ownership checks intact

            * Update response to include image count used

        - Tests:

            - Unit test: generate_story_with_gemini with 1, 5, and 10 images
            - Unit test: generate_story_with_gemini graceful handling when one file missing
            - API test: create visual with 3 images → generation uses all 3
            - API test: upload 11 images → rejected with 400
            - Regression test: existing single-image visual generates story correctly


    → Frontend checklist:

        - Shared infrastructure (prerequisite — do this first)

            * Extract useImageUploadManager() custom hook encapsulating: state (images[]), addImages(), removeImage(), paste handler, drop handler, validation

            * Extract ImageUploadZone component (drag-drop + paste + click target)

            * Extract ImageTile component: preview thumbnail, view-larger button, remove button, optional order badge

            * Extract ImagePreviewModal component: reuse zoom + pan logic from StoryGeneratorPage, driven by props (src, isOpen, onClose, etc.)

            * Extract useImagePreviewModal() hook: openModal(src), closeModal(), zoom/pan state

            * Move upload validation constants to src/utils/imageUploadValidation.js so both pages share them

        - Story Generator Page:

            * Replace single preview card with ImageGallery grid using ImageTile components
            * Add UploadCounter badge, e.g. 3 / 10 images
            * Replace screenshot single-file state with images: File[] array state
            * Update processIncomingFile() to call addImages() from hook
            * Block additional uploads when count ≥ 10 with clear message
            * Show duplicate-filename warning (warn, not block)
            * Update handleSubmit() to build FormData with screenshots[] list
            * Update submit validation: at least 1 image required (same as current)
            * Retain backward compatibility: single upload still works from picker, paste, drop

        - UI states:

            - Empty state: shows upload zone only
            - 1 image: current-style single card layout
            - 2+ images: grid layout
            - 10 images: upload zone disabled with "Maximum images reached" label

        - Tests:

            - Manual: upload 1, 5, 10 images → story generates correctly
            - Manual: upload 11 → blocked
            - Manual: paste image onto page with 9 already loaded → accepted and count shows 10/10
            - Manual: remove one image, re-upload → works correctly
            - Manual: zoom/pan modal works on every tile in the gallery

        - Dependencies:

            - No external libraries (consistent with current approach)
            - Gemini API must support multi-image contents array — confirm quota/cost implications - before enabling for production
            - Data migration must be reviewed against existing production rows before deploying

        - Out of scope for this issue:

            - Image reordering via drag-and-drop within the gallery (can be a follow-up)
            - Per-image captions
            - Re-generate page image management (tracked in Issue 2)
