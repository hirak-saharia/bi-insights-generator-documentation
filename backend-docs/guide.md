> Django Project Setup

    -

    > admin site super user details

        - user name: bi_admin | new > biinsights@gmail.com
        - email: biadmin | new > biinsights
        - password: biadmin | new > biinsights

    > Configuring Static, Media and Template Files
        - project folder > backend > setting.py
            - import os
            - TEMPLATES section >
                - set the following to the 'DIRS' as:
                "DIRS": [os.path.join(BASE_DIR, 'templates')],
                [This is where all the templates that will be sitting]
        - create the folder called templates in the backend root direct
        -
            - set up static and media
                - scroll all the way to STATIC_URL = "static/" section
                - cofigure the STATICFILES_DIRECT as :
                STATICFILES_DIRS = [os.path.join(BASE_DIR, "static")]
                - cofigure the STATICFILES_ROOT as :
                STATICFILES_ROOT = BASE_DIR/ 'templates'
                - cofigure the MEDIA_URL as :
                MEDIA_URL = '/media/'
        - create the folder called media in the backend root direct
        - create the folder called static in the backend root direct
                - cofigure the MEDIA_ROOT as :
                MEDIA_ROOT = BASE_DIR / 'media'
    > Attaching media file to the urls.py at backend project foler to access them
        - set the MEDIA_URL and  STATIC_URL as:
        urlpatterns += static(settings.MEDIA_URL, document_root = settings.MEDIA_ROOT)
        urlpatterns += static(settings.STATIC_URL, document_root = settings.STATIC_URL)
        -
        -
        -
        -
        -

> Models Structure using Django Restframework------------------------

    - Visual Table
        - Store metadata about each visual
            - Column Name           Type        Description
                : visual_id         UUID        Unique identifier
                : report_name       TEXT        Name of the Power BI report
                : visual_type       TEXT        Bar  Line, Pie, etc. (if known)
                : screenshot_path   TEXT        Path or URL to the stored image
                : created_at  T     IMESTAMP    When the visual was processed
    - Narratives Table
        - Stores the generated story.

            - Column Name	    Type	    Description
                : narrative_id	UUID	    Unique identifier
                : visual_id	    UUID	    Foreign key to Visuals
                : prompt	    TEXT	    Prompt used for generation
                : story_text	TEXT	    Generated story
                : created_at	TIMESTAMP	When the story was generated
    - Visual Fields Table (Optional)
        - If you extract structured data from the visual (e.g., via OCR or metadata), store it here.

            - Column Name	    Type	Description
                : field_id	    UUID	Unique identifier
                : visual_id	    UUID	Foreign key to Visuals
                : field_name	TEXT	Name of the field
                : field_value	TEXT	Value shown in the visual
            - Note: UUID is used for unique identifiers. Use gen_random_uuid() if you're using PostgreSQL with the pgcrypto extension.
                  : ON DELETE CASCADE ensures that if a visual is deleted, its related narratives and fields are also removed.
    - Tips to Handle Changing Visuals
            : Use tags or labels to describe visuals (e.g., "Sales by Region", "Monthly Revenue").
            : Store raw prompt and response for traceability.
            : Consider embedding the story text for semantic search later.
    -
    - Start creating models -----------------
        - models.py
        - Register the models at admin.py
        - migrate the models
            - python manage.py makemigration
            - python manage.py migrate
        - Check the models at Admin
    -
    - Serializing models
        - Go to app folder > api > create a file called serializer.py
    -
    -
    -

> API Views using DRF----------------------------

    - api > views.py
        - import the models and serializer
        from api import serializer as api_serializer
        from api import models as api_models
        - API Behavior
            : GET /visuals/ → List all visuals
            : POST /visuals/ → Create a new visual (with image upload)
            : GET /visuals/<uuid>/ → Retrieve a specific visual
            : PUT/PATCH /visuals/<uuid>/ → Update a visual
            : DELETE /visuals/<uuid>/ → Delete a visual
            : Same applies for narratives/ and fields/.
        - Start writing api views------- Django REST Framework generics
            - Get start with Visual api views
                -
            - Get start with Narrative api View
                -
            - Get start with VisualField api View
    -
    - Configuring router path to the api view---------
        - create a file called urls.py in the api folder
            - register the following view to the urlpatters
                : VisualListsCreateView
                : VisualDetailView
                : NarrativeViewListCreateView
                : NarrativeDetailView
                : VisualFieldListCreateView
                : VisualFieldDetailView
    -
    - Enable Image Upload via API -
        - Ensure your VisualListCreateView supports image uploads.
        - test this using tools like Postman or Django admin.
        - make sure your serializer handles file uploads
    -
    -

> Integrate LLM for Story Generation -----------------

    - After visual is uploaded,
        - Pass the image and a prompt to a free LLM (e.g., Hugging Face models like BLIP, LLaVA, or GPT4All).
        - Generate a narrative and save it to the Narrative model.
        - Few ways to do this:
            : Trigger LLM generation in the view after upload
            : Use Celery for background processing (recommended for scalability)
    -
    - Before integrating LLM, we need to have an API endpoint for Story Generation
    -
    -

> Create a Custom API Endpoint for Story Generation-----------------------------

    - An endpoint like:
        POST /generate-story/
    - a Payload:
        {
            "visual_id": "uuid",
            "prompt": "Describe the trend in this chart"
        }
    - What this endpoint does:
        : Load the image from the visual
        : Send it to the LLM with the prompt
        : Save the generated story to the Narrative model
    -
    - Let's build the /generate-story/ endpoint in Django using DRF generics:
        : Objective -
            : Accept a visual_id and a prompt.
            : Load the image associated with the visual.
            : Send the image and prompt to a free LLM (you can plug in your own model or use a placeholder).
            : Save the generated story in the Narrative model.
        : Get ready with the Serializer for Input -
            : api/serializer.py
            : Create a serializer to validate the input
        : View for Story Generation - api/views.py
            :
        : Add URL
            : api/urls.py
            : import GenerateStoryView
            : path - path('generate-story/', GenerateStoryView.as_view(), name='generate-story'),
        :
        : Test the endpoint > http://127.0.0.1:8000/api/v1/generate-story/
            : Pass the following to the payload
                - POST /api/generate-story/
                    Content-Type: application/json

                    {
                    "visual_id": "your-uuid-here",
                    "prompt": "Describe the trend in this chart"
                    }

            : Generated result
                {
                    "narrative_id": "ff3345bb-081f-4853-a272-e734da9d4336",
                    "prompt": "Describe the trend in this chart",
                    "story_text": "Generated story for visual 'Sales By Department' with prompt: Describe the trend in this chart",
                    "created_at": "2025-07-20T04:58:11.634172Z",
                    "visual": "0ab70cf4-48da-4060-b3fe-5a6d68d59844"
                }
            : Observation -
                : The Narrative model stores a foreign key reference to the Visual model.
                : It doesn’t include the full visual details (like report_name, visual_type, etc.) unless explicitly expand that relationship in the serializer.
                : How to Include Full Visual Info in the Narrative Response -
                    - To include full visual details in the /generate-story/ response, update the NarrativeSerializer as
                        visual = VisualSerializer(read_only=True)  # Expand visual details
        -
        - Lets Include Full Visual Info in the Narrative Response --------
            : api/serializer.py > NarrativeSerializer class
                : add the follwoing line of code to expand visual details
                    visual = VisualSerializer(read_only=True)
                : Issue while adding expand visual details as > NameError: name 'NarrativeSerializer' or VisualSerializer is not defined
                    : Solution - Avoid Circular Imports
                        : Instead of importing VisualSerializer inside NarrativeSerializer, refactor the serializers to avoid deep nesting and circular references.
                        : Option 1: Use a simplified version of VisualSerializer inside NarrativeSerializer
                            : Create a lightweight version of VisualSerializer that doesn't include NarrativeSerializer:

                                class VisualSimpleSerializer(serializers.ModelSerializer):
                                    fields = VisualFieldSerializer(many=True, read_only=True)

                                    class Meta:
                                        model = Visual
                                        fields = '__all__'
                            : Then add the VisualSimpleSerializer to the NarrativeSerializer for exapand as below

                                class NarrativeSerializer(serializers.ModelSerializer):
                                    visual = VisualSimpleSerializer(read_only=True)

                                    class Meta:
                                        model = Narrative
                                        fields = '__all__'
            :
            : Testing the endpoint
                : results -
                    HTTP 201 Created
                        Allow: POST, OPTIONS
                        Content-Type: application/json
                        Vary: Accept

                        {
                            "narrative_id": "c0d4b1df-f7c7-4a02-b7bc-3f898698b723",
                            "visual": {
                                "visual_id": "0ab70cf4-48da-4060-b3fe-5a6d68d59844",
                                "fields": [],
                                "report_name": "Sales By Department",
                                "visual_type": "Table",
                                "screenshot": "/media/screenshots/salesByDepartmentVisual.png",
                                "created_at": "2025-07-19T18:58:18.511223Z"
                            },
                            "prompt": "Describe the sales trend in this table",
                            "story_text": "Generated story for visual 'Sales By Department' with prompt: Describe the sales trend in this table",
                            "created_at": "2025-07-20T05:28:40.870767Z"
                        }
    -
    -
    -
    -

> Integrate an API-based LLM(Hugging Face or OpenAI GPT-4 Vision) in the Django backend---------

    - Objective:
        : Secure setup
        : Error handling
        : API rate limiting
    -
    -
    - Step Integration Plan:
        : Option A: Hugging Face Inference API
            Model: Salesforce/blip-image-captioning-base or llava-hf/llava-1.5-7b-hf
            Free tier available
            Easy to use with API key
        : Option B: OpenAI GPT-4 Vision
            Requires GPT-4 API access
            Best accuracy for complex visuals
            Paid tier (limited free usage)
        :
        : Let’s proceed with Hugging Face for now (easier and free)-----------
            : Install Required Packages-
                pip install requests pillow
            : Add API Key to .env
                - Create a .env file
                - add the api key
                HUGGINGFACE_API_KEY=your_huggingface_token_here
            : In setting.py add the following
                Install dotenv> pip install python-dotenv
                import os
                from dotenv import load_dotenv
                load_dotenv()

                HUGGINGFACE_API_KEY = os.getenv("HUGGINGFACE_API_KEY")
            :
            : Create Utility Function > api/utils.py
                : Import necessary packages
                : Create the generate_story_from_image
                    : Load and encoded image
                    : Prepare request
                    : get the response back
            :
            : Update /generate-story/ View > views.py
                : Import the generate_story_from_image function
                : In the GenerateStoryView view class
                    : set the generate_story_from_image to the story_text
                    : add Rate-limit logic
                    : TODO- Consider caching or queuing requests if you expect high traffic.

                    {
                        "visual_id": "0ab70cf4-48da-4060-b3fe-5a6d68d59844",
                        "prompt": "Describe the sales trend in this table"
                    }
        : Due to some issue, proceed with the Goggle GEMINI
            : Testes passed and results:
                HTTP 201 Created
                Allow: POST, OPTIONS
                Content-Type: application/json
                Vary: Accept

                {
                    "narrative_id": "6035761c-f5ae-41a1-8ca3-70a1776741c2",
                    "visual": {
                        "visual_id": "0ab70cf4-48da-4060-b3fe-5a6d68d59844",
                        "fields": [],
                        "report_name": "Sales By Department",
                        "visual_type": "Table",
                        "screenshot": "/media/screenshots/salesByDepartmentVisual.png",
                        "created_at": "2025-07-19T18:58:18.511223Z"
                    },
                    "prompt": "Describe the sales trend in this table",
                    "story_text": "Based on the provided table, here's a description of the sales trend:\n\nThe sales trend reveals a **highly concentrated distribution of revenue**, with a dominant portion of sales falling under the \"None Department\" category.\n\nHere are the key observations:\n\n1.  **\"None Department\" Dominance:** This category accounts for the overwhelming majority of sales, with Net Sales of **$7,896.50** out of a total of $9,263.58. This indicates that approximately 85.2% of all net sales are not assigned to a specific department or are part of a general category. This category also incurs the highest amounts in refunds and discounts.\n2.  **\"Books\" as a Secondary Contributor:** \"Books\" is the only other significant sales category, with Net Sales of **$1,249.08**. While substantially smaller than \"None Department,\" it represents a considerable portion (about 13.5%) of the total sales, far exceeding the other specific categories. It also has the second-highest refunds and some discounts.\n3.  **Minimal Contributions from Other Categories:** \"Outdoor Supplies\" ($76.00 Net Sales) and \"Accessories\" ($42.00 Net Sales) contribute very minimally to the overall sales figures, together making up less than 2% of total net sales. They show no recorded refunds or discounts in this period.\n\nIn summary, the sales trend indicates that the business heavily relies on its uncategorized or \"None Department\" sales, followed distantly by \"Books,\" with \"Outdoor Supplies\" and \"Accessories\" having negligible impact on the total revenue.",
                    "created_at": "2025-07-20T10:07:41.311488Z"
                }
        :
        :
        : Enhancing utils.py--------------------------------
            : Rate limiting
                : Uses django's cache system(e.g., Redis or in-memory)
                : Image size check uses os.path.getsize() to ensure its under 20MB.
                : Error handling includes file not found and general exceptions.
            : Goals:
                : Check if image size exceeds 20MB and raise an error.
                : Add error handling for common issues.
                : Implement basic rate limiting to prevent abuse (e.g., max 5 requests per minute per user).
            :
            : Lets enhance-
                : Import the following
                from django.core.cache import cache
                from django.http import JsonResponse
                : Set up Rate linit settings
        :
        : Enhancing view.py > GenerateStoryView to GenerateStoryView_v2
            : Integrate the updated generate_story_with_gemini() function with image size check and rate limiting.
            : Pass the user_id to the utility function for per-user rate limiting.
            : Improve error handling and response clarity.
            : What’s Improved ---
                : Rate limiting is now per user or IP.
                : Image size validation is enforced.
                : Error responses are more specific and use appropriate HTTP status codes.
        :
        :
        : Testing the endpoint - http://127.0.0.1:8000/api/v1/generate-story_v2/
            : First upload an image of screenshot using the endpoint > http://127.0.0.1:8000/api/v1/visuals-list-create
            : Provide the required information to the playload
                Report name
                Visual type
                Screenshot
            : hit enter
            : It will appear in the Visuals section
            :
            : Generate the report story
                : http://127.0.0.1:8000/api/v1/generate-story_v2/
                    : provide the following information to its playload
                        Content-Type: application/json

                            {
                            "visual_id": "your-uuid-here",
                            "prompt": "Describe the trend in this chart"
                            }
                    : Click on POST
                : Output as -
                    HTTP 201 Created
                    Allow: POST, OPTIONS
                    Content-Type: application/json
                    Vary: Accept

                    {
                        "narrative_id": "075ab3f4-0b71-492d-a58d-094969241a96",
                        "visual": {
                            "visual_id": "08d25fd6-8f60-4f40-aa5f-1497962b6c11",
                            "fields": [],
                            "report_name": "Sales report - Quarterly breakdown",
                            "visual_type": "Table",
                            "screenshot": "/media/screenshots/sales_report_-_quaterly_breakdown.png",
                            "created_at": "2025-07-20T10:50:50.917916Z"
                        },
                        "prompt": "provide me the insights of the quarterly breakdown - total revenue, total sold, overall target achieved",
                        "story_text": "Here's an insight into the quarterly breakdown based on the provided data:\n\n**Overall Performance Summary:**\nThe company demonstrated strong, consistent growth throughout the year, culminating in a highly successful Q4 where all targets were met. There's a clear upward trend across all key performance indicators: Revenue, Units Sold, and Target Achievement.\n\n---\n\n**Detailed Breakdown of Key Metrics:**\n\n1.  **Total Revenue:**\n    *   **Trend:** Revenue showed a consistent and positive upward trajectory throughout the year.\n        *   Q1: $1,200,000\n        *   Q2: $1,350,000 (+$150,000)\n        *   Q3: $1,400,000 (+$50,000)\n        *   Q4: $1,500,000 (+$100,000)\n    *   **Total Annual Revenue:** Summing all quarters, the **total revenue for the year is $5,450,000**.\n    *   **Insight:** The revenue growth was strongest from Q1 to Q2 and then from Q3 to Q4. While Q3 saw a smaller increase, the overall trend indicates increasing market demand or effective sales strategies leading to higher earnings each quarter.\n\n2.  **Total Units Sold:**\n    *   **Trend:** Parallel to revenue, the number of units sold also increased steadily quarter-over-quarter.\n        *   Q1: 120 units\n        *   Q2: 135 units (+15 units)\n        *   Q3: 140 units (+5 units)\n        *   Q4: 155 units (+15 units)\n    *   **Total Annual Units Sold:** Summing all quarters, a **total of 550 units were sold** during the year.\n    *   **Insight:** The growth in unit sales directly correlates with the revenue increase, suggesting successful customer acquisition or retention. The pattern of unit sales growth (larger jumps in Q1-Q2 and Q3-Q4) mirrors that of revenue, indicating consistent pricing or product mix.\n\n3.  **Overall Target Achieved %:**\n    *   **Trend:** This metric shows exceptional improvement and execution, moving from falling short of the target to fully achieving it.\n        *   Q1: 90%\n        *   Q2: 92%\n        *   Q3: 95%\n        *   Q4: 100%\n    *   **Insight:** The consistent increase in target achievement percentage is a significant positive indicator. It suggests that the company became increasingly effective at planning and executing its sales strategies, or that market conditions became more favorable over the year, allowing them to meet and eventually exceed their internal goals. Achieving 100% in Q4 is a strong finish, demonstrating operational excellence by year-end.\n\n**Additional Insight: Growth (%)**\nThe \"Growth (%)\" column, which is likely quarter-over-quarter growth, also shows an accelerating positive trend (8%, 10%, 12%, 16%). This further reinforces the momentum the company gained throughout the year, indicating that the business is not just growing, but its growth *rate* is also increasing, which is a very healthy sign.\n\n**Key Takeaways:**\n*   The business demonstrated robust, accelerating growth in both revenue and units sold throughout the year.\n*   Operational efficiency and strategic execution improved significantly, leading to full target achievement by the final quarter.\n*   The consistent positive trends across all metrics indicate a strong performance year.",
                        "created_at": "2025-07-20T10:53:52.270865Z"
                    }



    - We are done with Integrating Gemini API
    -

> Problem with the VisualSerializer and it needs attention while fetching Narrative Details from frontend-----------

    - Objective: The NarrativeDetails.jsx component uses the useParams hook to extract the narrative_id from the URL and then fetches the specific narrative's data.
    - Frontend is sending a visual_id to an endpoint that's expecting a narrative_id.
    - Issue decription:
        :
        :
        : Visitin from Index.jsx(home page - http://localhost:5173/) to http://localhost:5173/narratives-detail/undefined/
        : In the Index.jsx page, we are retrieving list of visual from the api > `/visuals-list/`
        : When we try navigate from the Index.jsx page by click any individual list items, it does not get the Narrative Details information for a particular Visual.
        : And rquirement is to fetch Narrative Details associated with the Visual
        : Investigated the issue and found that in the models.py, the Visual models as a visual_id and the Narrative models has narrative_id and both are not sync.
        : And when the /visuals-list/ fetched, the visual objects will not contain a narrative_id directly in their data. They will contain their own visual_id.
        :
        :
    - Important Root Cause:
        : Previous Assumption- Visual had a ForeignKey to Narrative (meaning Visuals "knew" about their Narrative's ID).
        : Actual Model- Narrative has a ForeignKey to Visual (meaning Narratives "know" about their Visual's ID).
            : This means-  A Visual does NOT directly store the UUID of its associated Narrative. Instead, a Narrative stores the UUID of its associated Visual.

    -
    - Prabable Approach:
        : To get to the Narrative details from a Visual in the list, include Narrative in Visuals List API Your /visuals-list/ endpoint should be designed to also return the narrative details (or at least the narrative_id) along with each visual. Since a Visual can have multiple narratives (due to related_name="narrative" potentially allowing multiple narratives if you're not enforcing a unique constraint), your backend needs to decide how to present this.


        : VisualListSerializer must expose the narrative_id (or the latest_narrative_id if a visual can have many narratives) that's associated with each visual.
        :
        : Robust solution -
            : serializer.py -
                : Created a new VisualListSerializer in serializer.py
                : The VisualListSerializer must expose the narrative_id (or the latest_narrative_id if a visual can have many narratives) that's associated with each visual.
                : The SerializerMethodField is the key piece for exposing the narrative_id from the Visual list
                    latest_narrative_id = serializers.SerializerMethodField()
            : views.py -
                : In NarrativeDetailView, set up Looks up by narrative_id
                    lookup_field = 'narrative_id'
                    [This tells Django REST Framework that when it receives a request for a detail view, it should look for a URL keyword argument named narrative_id to identify the specific object.]
                : Also, in VisualDetailView, add to fetch by visual_id
                    lookup_field = 'visual_id'
            : urls.py -
                : Expect a UUID value at that position in the URL.
                : Capture that UUID value and pass it to the view as a keyword argument named narrative_id.
                path("narratives-detail/<uuid:narrative_id>/", api_views.NarrativeDetailView.as_view()),
    -
    - Test:
        : First test the visuals-list to see the "latest_narrative_id"
            http://127.0.0.1:8000/api/v1/visuals-list/
        : Output as -
            [
                {
                    "visual_id": "8ee8af97-13f6-49cf-a5c0-eceb42204d8e",
                    "report_name": "Test",
                    "visual_type": "chart",
                    "screenshot": "http://127.0.0.1:8000/media/screenshots/cartTest.jpeg",
                    "latest_narrative_id": "5c7952c0-34c3-4957-b004-86e2d763cc34"
                }
            ]
        : We can see the what we are looking for
        : Test the http://127.0.0.1:8000/api/v1/narratives-detail/
            : pass latest_narrative_id
            : Output -
                {
                    "narrative_id": "075ab3f4-0b71-492d-a58d-094969241a96",
                    "visual": {
                        "visual_id": "08d25fd6-8f60-4f40-aa5f-1497962b6c11",
                        "fields": [],
                        "report_name": "Sales report - Quarterly breakdown",
                        "visual_type": "Table",
                        "screenshot": "http://127.0.0.1:8000/media/screenshots/sales_report_-_quaterly_breakdown.png",
                        "created_at": "2025-07-20T10:50:50.917916Z"
                    },
                    "prompt": "provide me the insights of the quarterly breakdown - total revenue, total sold, overall target achieved",
                    "story_text": "Here's an insight into the quarterly breakdown based on the provided data:\n\n**Overall Performance Summary:**\nThe company demonstrated strong, consistent growth throughout the year, culminating in a highly successful Q4 where all targets were met.ht:**
                    "created_at": "2025-07-20T10:53:52.270865Z"
                }
            : Its working perfectly now from back end point of view.
            : Also, we update and delete the information.
    -
    - Next set up frontend

> A Backend Email Service----------------------------------------

    - Backend Implementatio:
        - Configure settings.py:
            - For development, the console backend is best for debugging:
                # For debugging (prints email to console)
                EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'
                DEFAULT_FROM_EMAIL = 'noreply@example.com'
            - # For production (sends real emails):
                EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
                EMAIL_HOST = 'smtp.gmail.com'
                EMAIL_PORT = 587
                EMAIL_HOST_USER = 'sender_email@gmail.com' # provide real email id
                EMAIL_HOST_PASSWORD = 'app-password' # provide the password
                EMAIL_USE_TLS = True
                EMAIL_USE_SSL = False
        -
        - The Serializer:
            - The serializer is responsible for validating the incoming JSON data from the frontend. It ensures all required fields are present and correctly formatted.
            - Create serializers.py: Create a serializers.py file in Django app and define the SendEmailSerializer with the following :
                class SendEmailSerializer(serializers.Serializer):
                    recipient_email = serializers.EmailField()
                    subject = serializers.CharField(max_length=255)
                    prompt = serializers.CharField()
                    story_text = serializers.CharField()
                    screenshot_url = serializers.URLField()

        - The API View:
            - A new API endpoint to handle the email request. This endpoint should be designed to receive all the necessary information from the frontend in a single POST request with following:
            - It uses the serializer for validation, converts the Markdown story text to HTML, and sends the email.
            - In views.py: Define the SendEmailAPIView. This view uses a POST method to handle the request:
                : Request Method- It must be a POST request, as it will be sending new data (the email) to a service.

                : Request Body (JSON)- The frontend will send a JSON object with all the data needed to construct the email. It should include:

                : recipient_email- The email address of the person you're sending the story to.

                : subject- The subject line for the email.

                : prompt- The original prompt that generated the story.

                : story_tex- The full generated story.

                : screenshot_url- The URL of the visual's screenshot.
            -
            - Logics:
                : Use the serializer to validate the incoming data
                : Access the validated data
                : Convert markdown to HTML before rendering the template
                : Use try and exception block - EMAIL CONTENT CONSTRUCTION
                    : Render the HTML template
                    : Instantiate the EmailMultiAlternatives class
                    : Attach the HTML version of the email body
                    : SENDING THE EMAIL
                    : return response Email sent successfully with a HTTP_200_OK status code
                : In the exception block
                    : return an error message - Failed to send email with HTTP_500_INTERNAL_SERVER_ERROR status code.

        -  URL Configuration:
            : Connect the view to a URL so your frontend can access it
        -
        - Set up email template:
            : Create a email_template.html file in the templates folder
            : Write html code for the story
            :
        - Test the api > http://127.0.0.1:8000/api/v1/send-email/
            - Insert the following required fileds and their information in the payload
                - Payload:
                {
                    "recipient_email": "sahariazone@gmail.com",
                    "subject": "Your Generated Story: Sales Report Analysis",
                    "prompt": "provide me the insights of the quarterly breakdown - total revenue, total sold, overall target achieved",
                    "story_text": "Based on the quarterly breakdown table, total revenue for the quarter was $5.2 million, a 15% increase from the previous quarter. The total number of units sold was 2,500, with a notable spike in sales during the final month. The overall target of $5 million in revenue was successfully achieved, exceeding the goal by 4%. The report indicates strong performance across all key metrics.",
                    "screenshot_url": "https://placehold.co/800x400/007bff/ffffff?text=Sales+Report+Screenshot"
                }
            - Click POST
            - Check console and then Email Inbox.
        -
        - Troubleshooting Steps:
            - 400 Bad Request: This is almost always a validation error.

                - Frontend/Backend Mismatch: Double-check that the keys in your JavaScript payload object exactly match the field names in your Django SendEmailSerializer.

                - Missing CSRF Token: Ensure you are getting the CSRF token from the browser cookies and including it in the X-CSRFToken header for all POST requests.

                - Use print(serializer.errors): Temporarily add print(serializer.errors) in your Django view to see the exact reason for the validation failure.
            - Error: Failed to send email.: This means the backend returned an error status code but without a specific message.
                - Check Django Server Logs: Look at the console where the Django server is running. A Python traceback will be present, revealing the exact cause (e.g., a misconfigured email backend, an invalid email address, or a permission error).
            - Screenshot Image Not Visible: The image URL is not publicly accessible.
                - Use Public URLs: For a production app, serve the media files from a cloud storage provider (like Amazon S3 or Google Cloud Storage) so the URLs are accessible to anyone on the internet.
            - Formatting Not Correct: The email is showing raw Markdown instead of formatted text.
                - Convert Markdown to HTML: Use a Markdown library in the Django view (e.g., markdown.markdown(story_text)) to convert the text to HTML before it is passed to the template. The |safe filter is then used in the template to render the HTML correctly.

> Implement Conversational Memory - handling follow-up questions & answers ----------

    - Phase 1: Implementing a "Single-Turn" Context:
        : This single-turn approach is how to handle stateless, one-off questions while still providing the necessary context. The chatHistory from the frontend is just a convenient way to build this final, all-encompassing prompt.

    - The Core Logic(views.py):
        : GenerateStoryView_v2
        : The key is to add a simple if/else block inside the post method. The backend will inspect the payload for a key like follow_up_question. If it exists, it knows it's a follow-up and builds a comprehensive prompt. If it doesn't, it proceeds with the original logic for a new story.

> feature/implement-conversation-memory-------------------

    - LLM Guide:
        - Fetching the original generated answer, prompt, and the image and all of this comes under a visual_id. Now if i wanted to ask a follow up question with the help of the original answer, LLM should be able to regenerate story text witout loosing the old context.
        - In laymen terms, approch is to using a visual_id to group the image, promot, and original answer.

        - Approach 1:
            - Without re-analysing the image - leveraging the original LLM output as the base.
            - The LLM sees the entire conversation history (prompt + answer + follow-up), so it can responsd coherently.
            - Optionally store each follow-up to build a threaded history.

            - Follow-Up Query(context chaining)
                - Frontend (Rect):
                    - a. when an user ask a follow-up using the following payload from frontend

                        {
                        "visual_id": "abc-123",
                        "follow_up_query": "Can you explain the red section in more detail?"
                        }

                - Backend (djnago)
                    - a. Fetch original context
                    - b. Build context chain
                    - c. Send to LLM API
                    - d. Return to Frontend

        - Approach 2: Multi-turn follow-up support -------------------
            - Adding Follow-Up Model, store each follow-up to build a threaded history - Threaded Follow-Up Support
                - django backend set up
                    models.py
                    serializers
                    views
                    utility function for LLM prompt construction

            - Define a classbase model FollowUpTurn.
                - Following are the FollowUpTurn Model Fields:
                    - narrative (ForeignKey)

                    - prompt (TextField)

                    - story_text (TextField)

                    - created_at (DateTimeField)

            - Serializer-Based Validation:
                - Create serializer called FollowUpQuestionSerializer with the following fields
                    - narrative_id
                    - follow_up_question
                - For input validation when creating a new follow-up question (used in GenerateFollowUpView)
                - Using FollowUpQuestionSerializer ensures clean input validation and keeps the view logic tidy.

            - Run migrations:
                python manage.py makemigrations
                python manage.py migrate

            - Register the FollowUpTurn model at admin.py for visibility in django admin

            - Implement utility function(utils.py)
                - Building context from the original narrative, previous follow-up turns, and the new follow-up question, then calling the LLM to generate a response.
                - defining the get_follow_up_answer_v3 with following parameters
                    narrative_id
                    follow_up_question
                    original_story_text

                    - Step1: Get narrative - Retrieve original story and prompt
                    - Step2: Get follow-ups - Build multi-turn context
                    - Step3: Build a rich context string combining:
                            Original prompt

                            Original story text (which should contain the chart data narrative)

                            Previous follow-up Q&A pairs

                            The new follow-up question

                    - Step4: wrapped the context properly into the payload contents for the LLM client.
                    - Step5: handle exceptions and return meaningful error messages.handle exceptions and return meaningful error messages.

            - Implement Views(views.py)

                - defining clasbase GenerateFollowUpView APIView
                    - defining post method request
                        - logic to handle follow_up_question and follow_up_answer

            - Install the api to the url parameter with the help of narrative_id


            - Unit test: Setup > tests.py

                - Valid follow-up question handling
                - Missing narrative
                - Invalid input
                - Thread retrieval

                    tests.py:

                        from django.test import TestCase
                        from rest_framework.test import APIClient
                        from rest_framework import status
                        from .models import Visual, Narrative, FollowUpTurn
                        import uuid

                        class FollowUpTests(TestCase):
                        def setUp(self):
                        self.client = APIClient()

                                # Create a visual and narrative
                                self.visual = Visual.objects.create(
                                    visual_id=str(uuid.uuid4()),
                                    report_name="Test Report",
                                    visual_type="Bar Chart",
                                    screenshot="screenshots/test.png"
                                )

                                self.narrative = Narrative.objects.create(
                                    narrative_id=str(uuid.uuid4()),
                                    visual=self.visual,
                                    prompt="Describe the chart",
                                    story_text="This chart shows sales trends over time."
                                )

                                self.follow_up_url = "/follow-up/"  # Adjust to your actual endpoint
                                self.thread_url = f"/api/follow-up-thread/{self.narrative.narrative_id}/"

                            def test_valid_follow_up(self):
                                response = self.client.post(self.follow_up_url, {
                                    "narrative_id": self.narrative.narrative_id,
                                    "follow_up_question": "What does the red section represent?"
                                }, format='json')

                                self.assertEqual(response.status_code, status.HTTP_200_OK)
                                self.assertIn("response", response.data)
                                self.assertTrue(FollowUpTurn.objects.filter(narrative=self.narrative).exists())

                            def test_missing_narrative(self):
                                response = self.client.post(self.follow_up_url, {
                                    "narrative_id": "non-existent-id",
                                    "follow_up_question": "What does the red section represent?"
                                }, format='json')

                                self.assertEqual(response.status_code, status.HTTP_500_INTERNAL_SERVER_ERROR)
                                self.assertIn("error", response.data)

                            def test_invalid_input(self):
                                response = self.client.post(self.follow_up_url, {
                                    "narrative_id": "",  # Missing ID
                                    "follow_up_question": ""
                                }, format='json')

                                self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

                            def test_thread_retrieval(self):
                                # Create a follow-up manually
                                FollowUpTurn.objects.create(
                                    narrative=self.narrative,
                                    question="What does the red section represent?",
                                    response="The red section shows Q1 losses."
                                )

                                response = self.client.get(self.thread_url)
                                self.assertEqual(response.status_code, status.HTTP_200_OK)
                                self.assertEqual(len(response.data), 1)
                                self.assertEqual(response.data[0]["question"], "What does the red section represent?")

            - Run Tests: python manage.py test
            - Make sure the URLs (follow_up_url, thread_url) match with actual routing.

            - Follow-Up API Payload: http://localhost:8000/api/v1/follow-up/
                {
                    "narrative_id": "your-narrative-id-here",
                    "follow_up_question": "What does the red section in the chart represent?"
                }


            - cURL Request:
                curl -X POST http://localhost:8000/api/v1/follow-up/ \
                -H "Content-Type: application/json" \
                -d '{
                        "narrative_id": "abc123-narrative-id",
                        "follow_up_question": "Can you explain the trend in Q2?"
                    }'



            - Issue & Troubleshooting while testing the api/follow-up:

                - Class FollowUpQuestionSerializer missing "Meta.model" attribute
                    - Since we are using a DRF serializer (FollowUpQuestionSerializer) for validating incoming follow-up requests, and it's a plain serializer (not model-based), you do not need a Meta.model attribute.
                    - convert it into a model serializer (which is optional but useful if plan is to save the data directly from the serializer), then yes — would need to add the Meta class.

                    - Incase, if Option 2: Convert to a ModelSerializer (to Save Directly). If we want to use .save() to create a FollowUpTurn instance:


                        narrative_id = serializers.CharField(write_only=True)

                            class Meta:
                                model = FollowUpTurn
                                fields = ['narrative_id', 'question', 'response']

                            def create(self, validated_data):
                                narrative_id = validated_data.pop('narrative_id')
                                narrative = Narrative.objects.get(narrative_id=narrative_id)
                                return FollowUpTurn.objects.create(narrative=narrative, **validated_data)
                    - In views.py > GenerateFollowUpView
                        - update the following code as:

                            serializer = FollowUpQuestionModelSerializer(data=request.data)
                            if serializer.is_valid():
                                follow_up_turn = serializer.save()

                - Summary:
                    - If only validating input, use Serializer (no Meta.model needed).
                    - If creating model instances from the serializer, use ModelSerializer and define Meta.model.


                - "error": "Error: Failed to generate follow-up response."
                    - The error likely coming from get_follow_up_answer() function in utils.py.

                        - Checklist to debug
                            : Verfiy Narrative Exists
                            : Add logging to utils.py
                            : Under except block

                                except Narrative.DoesNotExist:
                                    print("Narrative not found for ID:", narrative_id)
                                    return "Error: Narrative ID not found."
                                except Exception as e:
                                    print("LLM error:", str(e))
                                    return "Error: Failed to generate follow-up response."

                            : Check Gemini API Key and Client Setup
                                - Make sure your Gemini client is correctly initialized and the API key is valid:

                            : Check for Network Issues or Rate Limits
                                - If Gemini API is unreachable or rate-limited, it may throw a RequestException. Catch and log it-

                                    except requests.exceptions.RequestException as e:
                                    print("RequestException:", str(e))
                                    return "Error: Gemini API request failed."



            - Relationship mapping: how narrative and follow-up relationships are managed?
                : How Narrative IDs and Follow-Up Turns Usually Work
                    - Narrative ID represents a single original story or chart context.
                    - FollowUpTurn entries are linked via ForeignKey to a specific Narrative by its narrative ID.
                    - The follow-up questions and answers are tied explicitly to that original narrative.

                    - diagram

                       |Narrative|                      |FollowUpTurn|
                        Narrative ID   ----------->       ForienKey
                                                          (Narrative)


                : How this works with the Frontend and Workflow

                    - Reusing the Same Narrative ID for Follow-Ups:
                        - Need to provide the same narrative ID to the backend each time we submit a follow-up question to link it correctly to the original narrative and its history of follow-ups.

                        - The backend uses the narrative ID to fetch all related follow-up turns for context and to add the new turn.

                        - This allows follow-ups to be listed one by one under the same narrative.

                    - Creating a New Narrative and Story:
                        - If a new story or narrative is generated, it should have a new narrative ID.

                        - This new narrative and its follow-ups are independent from previous narratives.

                        - When you generate a new narrative, the frontend should switch to that new narrative ID to track follow-ups separately.

                    - Displaying Follow-Ups in the Frontend:
                        - For a given narrative ID, all follow-up turns are listed in order (chronologically).

                        - If a new narrative is created, its list of follow-ups starts fresh (initially empty).

                        - If you want to show multiple narratives with their follow-ups together, your frontend needs to fetch and display them grouped by narrative ID.


                - Recommendation:

                    - Frontend should maintain and send the narrative ID when submitting follow-up questions to continue the thread.

                    - When a new narrative/story is created, obtain and use its new narrative ID.

                    - Display follow-ups grouped under narrative IDs clearly for user context.

            This structure keeps conversations and story follow-ups organized and easy to manage.

    - Create a Separate View for Follow-up question handling
        - This will support context chaining.

> feature/Delete Visual-Narrative-Details--------------------

    - Phase 1: Deletion without authentication

    - Problem stements:
        - Since visual_id is connected to the latest_narrative_id, deleting the visual might create a problem if the narrative is not also handled.
        -
    - Approach 1:

        - Database-Level Cascade Delete:
            - Set on_delete=models.CASCADE on the Narrative model's foreign key to the Visual model, deleting a visual will automatically delete all associated narratives.

        - As per the current model, deleting a Visual object will automatically delete all related Narrative objects. This is due to the on_delete=models.CASCADE setting on the ForeignKey field in your Narrative model.

        - So, no need to write any custom logic to handle the Narrative deletion. The standard DestroyAPIView provided by Django REST Framework will handle this correctly because the on_delete=models.CASCADE is a built-in feature of the Django ORM.

        - A straightforward view for deletion below:

            class DeleteVisualAndNarrativeDetailListAPIView(generics.DestroyAPIView):
                queryset = Visual.objects.all()
                serializer_class = api_serializer.VisualListSerializer
                permission_classes = [AllowAny]
                lookup_field = 'visual_id'

                def get_object(self):
                    visual_id = self.kwargs['visual_id']
                    # Correctly return the Visual object to be deleted
                    return api_models.Visual.objects.get(visual_id=visual_id)


        - Configure the view to the URL pattern

            path("visual-narrative-delete/<uuid:visual_id>", api_views.DeleteVisualAndNarrativeDetailListAPIView.as_view()),


        - When an HTTP DELETE request is sent to the-api-endpoint/visual-narrative-delete/0ab70cf4-48da-4060-b3fe-5a6d68d59844/, Django will handle the entire process for you. The Visual instance with that ID will be deleted, and all Narrative instances linked to it will be removed as well.


    - Approach 2: Optimize the delete API and add better error handling:

        - Simplify get_object:

            - The get_object method is redundant and can be removed. The DestroyAPIView already handles fetching the object based on the lookup_field you've set. By default, it will raise an Http404 error if the object is not found, which is a good standard for error handling.
            - Remove the get_object method entirely. The DestroyAPIView will do the work for us.

        - Add Error Handling

            - Updated code:

            def destroy(self, request, *args, **kwargs):
                try:
                    # The get_object() method is inherited and handles the lookup
                    instance = self.get_object()
                    self.perform_destroy(instance)
                    return Response(
                        {"message": "Visual and associated narratives deleted successfully."},
                        status=status.HTTP_204_NO_CONTENT
                    )
                except api_models.Visual.DoesNotExist:
                    return Response(
                        {"error": "Visual not found."},
                        status=status.HTTP_404_NOT_FOUND
                    )
                except Exception as e:
                    return Response(
                        {"error": f"An unexpected error occurred: {str(e)}"},
                        status=status.HTTP_500_INTERNAL_SERVER_ERROR
                    )


    - Test the changes

    - If all looks good, start integrating to the frontend

    - TODO: Phase2- Restrict Deletion without authentication

> feature/phase2: Imgae Captcha Validation - Server-Side Generation---------------------

    - Server-Side Generation: The actual captcha image must be generated on the server, and the correct text answer must be stored in a secure session variable.

    - Client-Side Display: The client receives the image and displays it.

    - Server-Side Verification: When the user submits the form, the server compares the user's input to the stored secure session variable.


    - Get started with captcha_generator utility function:

        - Create a new file called utils/captcha_generator.py
        - Or use utils.py file and implement the follwoing functions
            generate_random_text
            create_captcha_image

        - Server-Side Captcha Generation Logic without Custom Model for session

            - This logic will generate the random text, draw it onto an image, and save the correct text into the user's session.

            - Simplicity and Performance: Django's session framework is optimized to handle this exact type of temporary, user-specific data (like a CAPTCHA answer). It uses a fast storage backend (usually the database, cache, or file system) and links the data via the user's sessionid cookie. This is much simpler and faster than creating custom models for every CAPTCHA attempt.

            - Automatic Cleanup: Django's sessions automatically handle expiration and cleanup, reducing database bloat.

            - For a standard CAPTCHA challenge, will be sticking with the session framework (request.session[KEY] = VALUE); it is the correct, optimized, and secure approach.


        - Django API View (views.py):

            - This view will handle generating the challenge, saving the answer to the session, and sending the image back.

            - Import the following:

                from django.http import HttpResponse, JsonResponse
                from django.views import View
                from django.utils.decorators import method_decorator
                from django.views.decorators.csrf import csrf_exempt # Use this for API testing simplicity
                from .utils.captcha_generator import generate_random_text, create_captcha_image
                import json

            - Store a answer key to the CAPTCHA_SESSION_KEY variable

            - For API testing simplicity, we can temporarily disable CSRF protection on the POST view.
            - In production, use standard CSRF tokens or a token-based authentication system.

            - Ensure to have the class-based view decorator from before
                @method_decorator(csrf_exempt, name='dispatch')

                - Create a function class based API VIEW called CaptchaAPIView that will Handles GET for image generation and POST for verification.

                    - Defining get method with the self, request, *args, **kwargs as parameters that
                        - will GET /captcha/image/: Generates a new captcha image.

                        - 1. Generate new text

                        - 2. Save the correct answer in the session for verification later

                        - 3. Create the image buffer

                        - 4. Return the image as an HTTP response



            - Add decorator POST methods > @require_http_methods(["POST"])

                - Define a POST method to  verify_captcha with self, request, *args, **kwargs as parameters [this would Verifies the user's captcha input against the session value]
                    - POST /captcha/verify/: Verifies the user's captcha input.

                    - Add condition to check requested content_type

                    - 1. Input Validation and JSON Parsing
                        In try block:
                            - Decode using standard UTF-8 and load JSON
                        In except block:
                            - Send specific 400 status for malformed requests

                    - 2. Retrieve Correct Answer

                    - 3. Handle Missing/Expired Challenge (CRITICAL)
                        - If session key is gone (expired, deleted, or never set), force a new challenge

                    - 4. Handle Empty/Missing User Input
                        - Do NOT issue a new challenge on empty input; keep the current challenge active


                    - 3. Verification check:
                        - SUCCESS: Clean up session and respond
                        - Optional: Log the successful verification for audit purposes
                        - logger.info(f"Captcha verified successfully for session: {request.session.session_key}")

                        - FAILURE: Generate a new challenge to prevent brute force
                        - Respond to client (client will then request the new image)



        - Django URL Configuration (urls.py):

            - Map the GenerateCaptchaImageAPIView view to urls.

                - API to fetch the image (Client-side will set the <img> src to this)

                    path("captcha/image/", api_views.GenerateCaptchaImageAPIView.as_view())

                - API to verify the user's input

                    path("captcha/verify/", api_views.GenerateCaptchaImageAPIView.as_view())



        - Testing api urls to the browser-----------------------------

            - http://localhost:8000/api/v1/captcha/image/ (GET Method)

                - Able to see an colorful image with randomly generated alphanumeric text.
                - The endpoint is mapped to the CaptchaView's get method.
                - The browser performs a GET request by default when you type a URL.
                - The get method generates a new image, saves the answer to the browser's session, and returns the image data with the image/png content type.

            - http://localhost:8000/api/v1/captcha/verify/ (GET Method)

                - Observation: "...api would provide the same output of image but a different alphanumeric text."

                - Is it Correct? NO, this behavior is technically incorrect based on the API's intended design, but it's an expected result of using the browser.

                    - Browser Default: When we navigate to this URL, the browser performs a GET request.
                    - API Mapping: Since the URL is mapped to the CaptchaView class, the request falls back to the only method the class has that handles GET requests, which is the get method.
                    - Result: The CaptchaView.get() method runs, which is designed for image generation. It ignores the fact that the URL is /verify/ and simply generates a new captcha image and saves a new answer to the session.

                - The Intended Behavior for /verify/:
                    - The /verify/ endpoint is designed exclusively to receive data and check it:
                        - Intended Method: POST.
                        - Intended Input: A JSON body containing the user's input (e.g., {"captcha_input": "..."}).
                        - Intended Output: A JSON response (e.g., {"success": true} or {"success": false}).


            - Testing with POSTMAN-------------------------

                - Run two sequential requests to simulate the full user flow:

                    - GET Request: To fetch the initial captcha and save the answer to the session.
                    - POST Request: To submit the answer for verification.

                - Step 1: Get the Captcha Image and Answer:
                    - New Request: Create a new request tab in Postman.
                    - Method: Set the method to GET.
                    - URL: Enter the image generation URL:
                        http://localhost:8000/api/v1/captcha/image/

                    - Send & Inspect: Click Send.
                        - View: Postman should display the distorted image in the Preview tab.
                        - Crucially, find the answer: You must manually read the text from the displayed image. Let's assume the text is aBc1D2.
                        - Cookies: Go to the Cookies section (usually under the Send button or in the sidebar) and verify that Django has set a sessionid cookie. This cookie holds the secret answer on the server.

                - Step 2: Verify the Correct Answer (Success Test):
                    - New Request Tab: Create a second request tab.
                    - Method: Set the method to POST.
                    - URL: Enter the verification URL:
                        http://localhost:8000/api/v1/captcha/verify/

                    - Headers: Ensure Postman is sending the necessary headers (this should be handled automatically by Postman if you copy the session cookie, but check):

                        -  Key: Content-Type

                        -  Value: application/json

                    - Body: Select the raw body type and choose JSON format from the dropdown. Enter the JSON body with the correct, manually-read captcha text (e.g., aBc1D2):

                        {
                            "captcha_input": "aBc1D2"
                        }

                    - Cookies: IMPORTANT: You must ensure the sessionid cookie from Step 1 is attached to this request. Postman usually handles this automatically for requests to the same domain, but double-check the Cookies tab.

                    - Send & Inspect (Success): Click Send.

                         - Status Code: You should see 200 OK.

                         - Response Body: The JSON response should show success:

                            {
                                "success": true,
                                "message": "Captcha verified successfully."
                            }

                    - Session Clean-up: If you re-run the GET request from Step 1, the old session key should be gone (the server deleted it on success), and a new challenge will be generated.


                - Step 3: Verify an Incorrect Answer (Failure Test):
                    - Repeat Step 1: Run the GET request again to generate a new image and set a new secret answer in the session. Read the new text (e.g., xYz3Q4).

                    - Repeat Step 2: Go to your POST request tab.

                    - Update Body: Enter the wrong answer in the JSON body:

                        {
                            "captcha_input": "wrong123"
                        }

                    - Send & Inspect (Failure): Click Send.

                        - Status Code: You should see 200 OK.

                        - Response Body: The JSON response should show failure:

                            {
                                "success": false,
                                "message": "Verification failed. A new challenge has been issued."
                            }

                    - Session Update: If you immediately re-run the GET request from Step 1, you will see a third, brand new image. This confirms the failure logic worked: it denied access AND issued a new challenge to prevent brute force attacks on the previous answer.

        - This confirms your API logic is working securely.



    - API Optimization and Robustness-----------------

        - 1. Robustness and Error Handling Improvements in views.py

            - Add more robust against unexpected input and race conditions.
            - Focused on the POST method improvements.
            - Ensure you have your class-based view decorator from before

            - Key Changes:

                - Error Codes: Use a status=400 for malformed input (bad JSON/encoding) to clearly signal a client-side request error.

                - Missing Challenge Handling: Explicitly check if not correct_answer and return a specific message. This handles cases where the session expired or was deleted.

                - Empty Input Handling: Changed the logic: Don't issue a new challenge if the user just submits an empty field. The current challenge remains active, forcing the user to actually type something.



        - 2. Improved Failure Logic for Attempts and Lockout-------------------

            - What Your Current Backend Code Does:

                - On any failed attempt (not just when the max attempts are exceeded), we generate a new captcha and store it in the session.
                - The frontend is told: "Verification failed. A new challenge has been issued."
                - This means the user can never retry the same captcha twice—a new one is always issued after any incorrect input.

            - Why This Is Not Ideal:

                - User Experience: The standard pattern is that a user can retry the same captcha up to some limit (e.g., 3 attempts) before a new challenge is forced.

                - Frontend/Backend Coordination: The frontend assumes a challenge can be retried, but the backend rotates it immediately, causing confusion and inconsistent state (the frontend may try to submit an old captcha while the backend wants a new one).

            - What To Do Instead:

                - 1. Track Attempts Per Captcha:

                    - Store a counter per challenge in the session (or DB).

                    - Only issue a new challenge (and send the message "A new challenge has been issued") when the user exhausts allowed attempts.

                - 2. For Failed Attempts Below the Limit:

                    - Do not generate a new captcha.

                    - Return: {'success': False, 'message': 'Verification failed.'}

                - 3. For Reaching the Limit(Locked):

                    - Now, generate a new challenge and reset the attempt counter.

                    - Return: {'success': False, 'message': 'Verification failed. A new challenged has been issued.'}


            - Example Backend Snippet:

                attempts = request.session.get('captcha_attempts', 0)

                if is_valid_captcha(user_input):
                    # Success
                    del request.session[CAPTCHA_SESSION_KEY]
                    request.session['captcha_attempts'] = 0
                    return JsonResponse({'success': True, 'message': 'Captcha passed.'})

                elif attempts + 1 >= MAX_ATTEMPTS:
                    # Lockout, issue new challenge
                    new_text = generate_random_text()
                    request.session[CAPTCHA_SESSION_KEY] = new_text
                    request.session['captcha_attempts'] = 0
                    return JsonResponse({'success': False, 'message': 'Verification failed. A new challenge has been issued.'})

                else:
                    # Regular fail, increment attempts
                    request.session['captcha_attempts'] = attempts + 1
                    return JsonResponse({'success': False, 'message': 'Verification failed.'})


            - Improved code: Add this below to the success block, inside the else: failure part----

                if user_input.lower() == correct_answer.lower():
                    if CAPTCHA_SESSION_KEY in request.session:
                        del request.session[CAPTCHA_SESSION_KEY]
                    request.session[CAPTCHA_VALIDATED_KEY] = True
                    request.session['captcha_attempts'] = 0  # Optional: reset on success
                    return JsonResponse({'success': True, 'message': 'Captcha verified successfully.'})
                else:
                    MAX_ATTEMPTS = 3
                    attempts = request.session.get('captcha_attempts', 0)
                    if attempts + 1 >= MAX_ATTEMPTS:
                        new_text = generate_random_text()
                        request.session[CAPTCHA_SESSION_KEY] = new_text
                        request.session['captcha_attempts'] = 0
                        return JsonResponse({
                            'success': False,
                            'message': 'Verification failed. A new challenge has been issued.'
                        })
                    else:
                        request.session['captcha_attempts'] = attempts + 1
                        return JsonResponse({'success': False,
                                            'message': 'Verification failed.'})



            - Testing the attempt/lockout logic----------

                - What Happens:

                    : First wrong attempt:
                    User gets: "Verification failed."

                    : Second wrong attempt:
                    User gets: "Verification failed."

                    : Third wrong attempt:
                    User gets: "Verification failed. A new challenge has been issued."

                - After this third failed attempt, the backend:

                    - Resets the attempt counter.

                    - Issues a new captcha challenge (and updates the session key).

                    - On the next wrong attempts, the cycle will repeat—2 "Verification failed." followed by 1 "Verification failed. A new challenge has been issued."

                - Why This Matches Best Practices:

                    - Users can retry the same captcha a limited number of times (e.g., 3 attempts).

                    - A new challenge is only issued at the attempt limit, not before.

                    - Error messages are clear: simple failure for early attempts, and explicit "new challenge" for lockout.


            - What to Check--------------------

                - After seeing "A new challenge has been issued.", the frontend should fetch/display a new captcha image (since the expected answer has changed).

                - The attempt counter resets, so the next cycle repeats the same logic.


        - 3. Image Refresh rate limiting | Rate limit /captcha/image/ calls (security) -----

            - Refresh limit: Controls how often users can get new captchas.

            - Should we still have max refresh logic in the backend if frontend already limits refreshes?

                - Yes, backend rate limiting on refreshes is strongly recommended.

                - The frontend logic improves user experience and prevents most accidental or abusive refreshes in the UI.

                - However, backend-level controls ensure security and prevent direct attacks, scripted abuse, or malicious clients bypassing frontend limits.

                - Without backend limits, anyone can directly request infinite new captchas by calling /captcha/image/ outside your frontend UX controls.


            - Original code:

                def get(self, request,*args, **kwargs):
                    """
                    GET /captcha/image/: Generates a new captcha image and saves the answer in the user's session.

                    """

                    # 1. Generate new text
                    captcha_text = generate_random_text()

                    # 2. save the correct answer in the session for verification later
                    request.session[CAPTCHA_SESSION_KEY] = captcha_text

                    # 3. Create the image buffer
                    image_buffer = create_captcha_image(captcha_text)

                    # 4. Return the image as an HTTP response
                    response = HttpResponse(image_buffer.getvalue(), content_type='image/png')
                    response['Cache-Control'] = 'no-cache, no-store, must-revalidate'
                    return response

            - Improved code with refresh rate limiting-------------

                from django.utils.timezone import now
                from datetime import timedelta

                MAX_REFRESH_PER_MINUTE = 3  # example limit

                class CaptchaAPI(APIView):
                    def get(self, request, *args, **kwargs):
                        # 1. Check refresh count and last refresh time in session
                        refresh_data = request.session.get('captcha_refresh_data', {'count': 0, 'timestamp': now()})
                        count = refresh_data.get('count', 0)
                        timestamp = refresh_data.get('timestamp', now())

                        # Reset count if more than 60 seconds passed since last refresh
                        if (now() - timestamp) > timedelta(seconds=60):
                            count = 0

                        if count >= MAX_REFRESH_PER_MINUTE:
                            return JsonResponse({'success': False, 'message': 'Refresh limit exceeded. Please try again later.'}, status=429)

                        # 2. Generate new captcha text
                        new_text = generate_random_text()

                        # 3. Save in session for verification
                        request.session['CAPTCHA_SESSION_KEY'] = new_text

                        # Update refresh count and timestamp
                        request.session['captcha_refresh_data'] = {
                            'count': count + 1,
                            'timestamp': now()
                        }

                        # 4. Create the image buffer (your existing logic)
                        image_buffer = create_captcha_image(new_text)

                        # 5. Return image HTTP response
                        return HttpResponse(image_buffer, content_type="image/png")


                    - Make sure to handle datetime is not JSON serializable
                        - TypeError at /api/v1/captcha/image/
                            Object of type datetime is not JSON serializable

                    - Updated code: fix TypeError when saving timestamps in the session--

                        refresh_data = request.session.get('captcha_refresh_data', {'count': 0, 'timestamp': now().isoformat()})
                        count = refresh_data.get('count', 0)
                        timestamp_str = refresh_data.get('timestamp', now().isoformat())

                        timestamp = parse_datetime(timestamp_str)  # Convert ISO string back to datetime

                        # If timestamp is None (parsing failed), set to now
                        if timestamp is None:
                            timestamp = now()

                        if (now() - timestamp) > timedelta(seconds=60):
                            count = 0

                        # Later, when saving to session:
                        request.session['captcha_refresh_data'] = {
                            'count': count + 1,
                            'timestamp': now().isoformat()  # Store as ISO string
                        }


                    - What it does:
                        - Store the timestamp as a string in ISO format (datetime.isoformat()), and convert it back to datetime with dateparse.parse_datetime() when reading.


            - What does this implementation desgin for---------

                - Keep track of refresh attempts with a count and timestamp in the session.

                - If more than 60 seconds have passed, reset the count.

                - If the count exceeds the max allowed refreshes per minute, return a 429 Too Many Requests with a custom message.

                - Otherwise, generate a new captcha and update session data.

                - Return the image buffer as usual.

            Summary:
                - This stops users from refreshing new captchas more often than the configured limit per time window on the backend.
                - This limits to 3 refreshes per 60 seconds per session. Frontend limits are also recommended for better UX.



            - TESTING: POSTMAN : http://localhost:8000/api/v1/captcha/image/

                - Hit the api for 3 times
                    - Will be shown a message as below:
                    {
                        "success": false,
                        "message": "Refresh limit exceeded. Please try again later."
                    }

                - So, we are all set.





    - TODO: The captcha_required Decorator-----

        - A captcha_required decorator is the perfect way to enforce validation across the Django API views.
        - This decorator checks for a specific session key (is_captcha_validated). If the key is present, the user proceeds; otherwise, they are blocked with a 403 Forbidden response.

        - Step1: decorators.py (New File):

            - Create a new file named decorators.py in the Django app directory:

                - Import JsonResponse
                - import wraps from functools

                - Initialized a key used in the session to track successfull validation

                - Define a main funtion called captcha_required with view_func as a parameter that checks if the user has a valid 'is_captcha_validated' key in their session. If not, blocks the request with a 403 Forbidden.

        - Step2: Using the Decorator

            - To make this decorator work, we need two final steps in the overall implementation:

                - A. Set the Validation Key:

                    - In the views.py's successful verification logic, set this key

                    - Import captcha_required and CAPTCHA_VALIDATED KEY:

                        from .decorators import CAPTCHA_VALIDATED_KEY, captcha_required

                    - ...inside CatchaView.post in views.py:

                    if user_input.lower() == correct_answer.lower():
                        # 1. Successful verification cleanup
                        if CAPTCHA_SESSION_KEY in request.session:
                            del request.session[CAPTCHA_SESSION_KEY]

                        # 2. 🔥 CRITICAL: SET THE VALIDATION KEY
                        request.session[CAPTCHA_VALIDATED_KEY] = True

                        return JsonResponse({'success': True, 'message': 'Verification successful.'})

                    # ...


                - B. Apply the Decorator:

                    - apply @captcha_required to any API view that wanted to protect.

                    - Example using a Function-Based View:

                        # views.py (or a new file for secured APIs):

                        from django.http import JsonResponse
                        from .decorators import captcha_required

                        @captcha_required
                        def generate_secret_data(request):
                            """This function will only execute if the session is validated."""
                            return JsonResponse({'data': 'Here is your secret, sensitive data!'})


                    - Example using a Class-Based View:

                        - apply the decorator to the dispatch method using Django's method_decorator:


                        # views.py (for CBV)

                        from django.views import View
                        from django.utils.decorators import method_decorator
                        from .decorators import captcha_required

                        @method_decorator(captcha_required, name='dispatch')
                        class SecuredAPI(View):
                            def post(self, request):
                                # This code is unreachable unless the session has been validated
                                return JsonResponse({'status': 'OK', 'result': 'Transaction complete.'})


    - Next Step: Frontend Integration----------
        - Go to frontend and start integrating the APIs into Captcha_v2 component.


        - Frontend integration and message refinement:

            - Improve the message on failed captcha verification:

        - Backend messages to return on failure:

            - If attempts remain (not locked out):
            "Verification failed. Please type the correct code."

            - If last allowed attempt (lockout):
            "Verification failed. A new challenge has been issued."


    - TODO: Store Session in Model and Serialize?

        -  No, it is generally NOT necessary, and using the built-in session framework is better.

            - Simplicity and Performance:
                -
            - Automatic Cleanup: Django's sessions automatically handle expiration and cleanup, reducing database bloat.




    -
    -
    -

> feature/review_and_rating | Review and Rating API view on Generated Story----------------

    - models.py
        - Get ready with anonymous review model

    - Admin.py

        - Register the review model

    - Get ready with ReviewSerializer for anonymous model

        - Explicit fields list: Better than '__all__' for anonymous models; controls exactly what gets exposed.

        - Added moderation fields: ip_address, user_agent, anon_id are read_only (set in view, not client).

        - Depth adjusted: depth=1 for GET (shows narrative details); depth=0 for POST (just IDs).

        - user_agent: Stores browser/device info (e.g. "Chrome on Windows")

            - Tracks browser fingerprint for spam detection

            - Helps identify repeat abusers across IPs

            - Example: Same Chrome → same anon_id → rate limited


        - Get ready with the Session-Linked CAPTCHA Validation on ReviewSerializer --------------

            - We should ensure that fields like ip_address and user_agent are marked as read_only so the user can't spoof them in the POST body, but the server can still save them.

            - A better approach for long-term maintainablity. Adding the CAPTCHA fields to the serializer allows us to handle validation errors in the standard Django Rest Framework (DRF) way, keeping the view clean and focused on orchestration.

            - "Serializer-Level Validation" pattern | Session-Linked CAPTCHA Validation:

            - Technical Documentation: Session-Linked CAPTCHA Validation:

                - 1. Architectural Overview:

                    - The validation mechanism uses a Stateful Handshake between the server's session store and the client's request payload. By leveraging CAPTCHA_SESSION_KEY from a centralized constants.py, the system ensures that the CaptchaAPIView (Generator) and the ReviewSerializer (Validator) are perfectly aligned.

                - 2. Logic Breakdown: validate(self, data)

                    - The validate method performs three critical steps to ensure security and data integrity:

                        - A. Context Retrival

                            - Code snippet:
                                request = self.context.get('request')

                            - Purpose: Accesses the active HTTP request.

                            - Importance: This allows the serializer to read the sessionid cookie sent by the browser, which is the "key" to finding the correct CAPTCHA answer in the database/cache.

                        - B. The "Pivot" Comparison:

                            - Code snippet:

                                expected_captcha = request.session.get(CAPTCHA_SESSION_KEY)
                                user_input = data.get('captcha_input')

                            - Expected Value: The "Truth" stored on the server during the image generation phase.

                            - User Input: The "Claim" submitted by the user via the POST body.

                            - Case Insensitivity: Both values are converted to .lower(), providing a better user experience (UX) by allowing users to ignore letter casing.

                        - Data Sanitization (The "Burn"):

                            - Code snippet:
                                data.pop('captcha_input')

                            - Purpose: Removes the virtual field from the data dictionary before it reaches the model.

                            - Benefit: Prevents TypeError or database errors, as the Review model does not have a captcha_input column.


                - 3. Dynamic Meta Configuration: __init__

                    - One of the most optimized parts of the code is the dynamic depth adjustment

                    - Code snippet
                        if request and request.method == "POST":
                            self.Meta.depth = 0
                        else:
                            self.Meta.depth = 3



                - 4. Security Highlights for Future Reference:

                    - Single-Point of Truth: The CAPTCHA answer is never sent to the client (even in hidden fields). It stays in the session.

                    - Session Binding: A user cannot solve a CAPTCHA in one browser and use the answer in another; the sessionid binds the solution to that specific browser instance.

                    - Centralized Constants: Using constants.CAPTCHA_SESSION_KEY prevents bugs caused by typos in string literals across different files.



    - Backend: Quick views.py skeleton to test now
        - Before migrating models, Create and test the complete views.py + serializers first.


        - Starter Technical Documentation: AnonUserRaterOnGeneratedStoryCreateAPIView----------

            - Overview:

                - This view handles the submission of anonymous reviews for generated stories. It manages anti-spam measures (rate limiting), tracking (IP/User Agent), and persistent identification via anon_id cookies.

                - 1. Request Flow:

                    - Rate Limit Check: Checks the cache using a composite key of IP + anon_id.

                    - Data Validation: Validates the payload (narrative, rating, review) against the ReviewSerializer.

                    - Metadata Injection: Injects server-side tracking data (IP, User Agent, UUID) that the client cannot modify.

                    - Persistence: Saves the review to the database.

                    - Cookie Management: If the user is new, a persistent anon_id cookie is attached to the response.

                2. Security & Anti-Spam:

                    - Rate Limiting: Strictly enforced at 3 requests per hour per user.

                    - Read-Only Fields: Fields like ip_address and anon_id are marked as read_only in the serializer to prevent "Parameter Injection" attacks where a user might try to frame another IP address.

                    - Validation: Ratings are constrained to a $1-5$ scale at the serializer level.

                - 3. Error Handling:

                    - Throttled
                        - 429 Too Many Requsts: User exceeds 3 reviews per hous

                    - ValidationError:
                        - 400 Bad Requests: Missing narrative_id, rating out of range, or empty review text.

                    - IntergrityError
                        - 500 Internal Error: Database constraint violation (handled by atomic transaction)


        - Final Technical Documentation: AnonUserRaterOnGeneratedStoryCreateAPIView-------

            - 1. Architectural Concept: Separation of Concerns

                - In this refactored architecture, the view handles the "Outer Shell" (HTTP-level constraints) while the serializer handles the "Inner Core" (Data-level constraints).

                    - The View's Responsibility: Manages rate limiting, tracking metadata (IP/User Agent), database transactions, and cookie management.

                    - The Serializer's Responsibility: Manages data validation, including the verification of the captcha_input against the session.

            - Logical Flow of Execution:

                - Step 1: Rate Limiting (Infrastructure Guard)

                    - The view first executes check_rate_limit().

                    - Logic: Generates a cache key using the user's IP and anon_id.

                    - Goal: Prevents brute-force spamming of the endpoint before any database or intensive validation logic is even touched.

                - Step 2: Encapsulated Validation

                    - The view calls serializer.is_valid(raise_exception=True).

                    - Logic: Because captcha_input is defined as a write_only field in the serializer, the view simply passes the request data through.

                    - Security: The view does not "know" about CAPTCHA. If the captcha_input is missing or incorrect, the serializer raises a 400 Bad Request, and the view stops execution.

                - Step 3: Metadata Injection & Atomic Save

                    - If validation passes, the view gathers "Tracking Data" (IP, User Agent, and an existing or new anon_id).

                    - Atomic Transaction: The serializer.save(**tracking_data) call is wrapped in transaction.atomic().

                    - Logic: This ensures that if the database write fails, the rate-limit counter is not incremented and the CAPTCHA session state remains consistent.

                - Step 4: Cookie Management (Persistence)

                    - Logic: If the user did not originally have an anon_id, the view generates a new UUID and attaches it to the response as a cookie with a 1-year expiry.

                    - Result: This allows the system to track the same anonymous user for rate-limiting purposes across multiple sessions.



            - Key Logic Components in views.py

                ![alt text](image.png)


    - Testing with Captcha validation

        - Sample payload data while creating review > http://localhost:8000/api/v1/user/rate-generated-story/

        - First hit the captcha image api > http://localhost:8000/api/v1/captcha/image/
            - Get the information from the image

        - Then hit the user/rate-generated-story api as followes:

            {
                "narrative": "ff3345bb-081f-4853-a272-e734da9d4336",
                "rating": 5,
                "review": "Test review",
                "captcha_input": "uDngVe"
            }


        - Bug: The Session Captcha: None in the logs confirms that the server is not finding the CAPTCHA value in the session storage during the POST request. This happens for one of two reasons: the Session ID is missing/mismatched, or the Session Engine is not persisting the data correctly.


            REVIEW SESSION: nq78ykawe2ir9w13pmr9id8i81kj84xy None
            Session Captcha: None
            User Input: 5gBuV0
            Bad Request: /api/v1/user/rate-generated-story/
            [22/Dec/2025 09:53:31] "POST /api/v1/user/rate-generated-story/ HTTP/1.1" 400 11652

        - Solution:
            - By moving CAPTCHA_SESSION_KEY = "captcha_answer" into a shared constants.py and importing it in both:

                - Captcha GET view (where we do request.session[CAPTCHA_SESSION_KEY] = captcha_text), and
                - ReviewSerializer.validate (where we read request.session.get(CAPTCHA_SESSION_KEY)),

            - Both sides now use the same key, so the captcha answer stored in the session on GET is correctly read during review creation, and validation passes.


            - Successfull generation output:
                POST /api/v1/user/rate-generated-story/

                HTTP 201 Created
                Allow: POST, OPTIONS
                Content-Type: application/json
                Vary: Accept

                {
                    "message": "Review created successfully",
                    "data": {
                        "id": 10,
                        "narrative": "c0d4b1df-f7c7-4a02-b7bc-3f898698b723",
                        "review": "Very nicely generated",
                        "rating": 4,
                        "reply": "",
                        "active": false,
                        "ip_address": "127.0.0.1",
                        "user_agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
                        "anon_id": "1f4e7c13-6a2d-4cd6-8e25-2d5647a589f1",
                        "created_at": "2025-12-22T05:57:19.237923Z",
                        "updated_at": "2025-12-22T05:57:19.237923Z"
                    }
                }


    - Backend: Get ready with the Review Details API view ------------------------------

        - This api will provide detials about the reviews that was created by the user
        - This api will help us to display the listed review and rating to the frontend.


    - From here, all set in good spot:

        - Frontend handles captcha UX.
        - Backend enforces captcha via session + serializer validation.
        - Reviews are anonymous, rate‑limited, and protected against bots.



    - Displaying User Name and Profession----------------------------------

        - Since, we do not have user name and profession in the backend instead we have internal user informatio and displaying anon_id, ip_address, and user_agent are not good to show to users. They are for tracking and security, not for UI.

        - We need to add "display_name" and "profession" to the model in order to collect it from user and store them into the backend model reviews.

        - User will be having option to add Name to display and profession based on thier preference while submitting the create review form.

        - If they don't prefer fill the information, then backend will conditionally render display_name as "Anonymous Reviewer" or "Verified Reviewer" and "Verified Professional"

        - So, basically if display_name is blank, fall back to "Anonymous Reviewer" or "Verified Reviewer"


        - Get ready with the models.py
            - Add display name and profession to exisiting the Review model
                display_name = models.CharField(max_length=50, blank=True)
                profession = models.CharField(max_length=50, blank=True)

        - Get ready with the Serializer.py
            - Adding the filed names within the exisitin fields

        - Get ready with the views.py

            - Go the exisiting AnonUserRaterOnGeneratedStoryCreateAPIView api view
                - After the step > Serialize and Validate payload
                    - Handle display_name default | Fallback to "Anonymous Reviewers" if the field is empty or missing
                    display_name = self.request.data.get("display_name") or "Anonymous Reviewer"

                - Now, inside the try block > add the display_name to the instance variable
                    instance = serializer.save(**tracking_data, display_name=display_name)

                - Alternatively, inject all of the data this way

                    instance = serializer.save(
                        display_name=display_name,
                        anon_id=tracking_data['anon_id'],
                        ip_address=tracking_data['ip_address'],
                        user_agent=tracking_data['user_agent']
                    )

                - Note: Make sure developers know that display_name is optional in the JSON payload. If they don't send it, the logic will automatically label them as "Anonymous Reviewer."


        - Testing:
            - Manually adding the Display Name and Profession in admin panel
                - http://localhost:8000/admin/api/review/11/change/
                    - Save and update

            - Adding from browser api
                - http://localhost:8000/api/v1/user/rate-generated-story/
                - Provide the following information to the paload

                    {
                        "narrative": "1631bf4d-19ba-4e30-9436-9b62b96d6f20",
                        "visual": "dbc214ed-ac8c-4c66-a97d-f0aff437d6f9",
                        "review": "awesome story.",
                        "rating": 4,
                        "display_name": "Code reviewer ",
                        "profession": "Developer",
                        "captcha_input": "z0Bj0z"
                    }

                - It should be able to successfully create review with the above data

            - Checking the review-list api
                - http://localhost:8000/api/v1/review-list/
                    - We can see the recently created review with all the publick and internal information


        - The api adjument is all set now.

        - Frontend Rendering:

            - Please follow documentation, frontend > guide.md



    - Displaying Rating information and redesign Review, Visual and Narrative models----------------------
        - Problem statement:
            - In previous architecture, user have to select both dropdown or selecting single dropdown for Narrative, would makes confusion for the user and risk data consistency.

            - Also, when we pass the following information {narrative, review, rating, display_name, profession, captcha_input} to the review create API, it was able to create review but when it comes to frontend view, rating does not dispaly as per the narrative informatio and data loss happens.

            - Since, the Visual is actually the "Parent"(it exists independently) and the Narrative is the "Child" (it points to a Visual), the logic for the reviews needs to reflect this hierarchy to avoid confusion.

            - Understanding the Relationship:
                - In the previous database structure, a Narrative cannot exist without a Visual. Therefore, if a user reviews a Narrative, they are indirectly reviewing the Visual it belongs to.

            - Fixing the "Parent vs. Child" Confusion:

                - To make this intuitive for both the user and the database, handle the link automatically in the ReviewSerializer. If a user selects a Narrative, the backend should automatically know which Visual it belongs to.

                - So, update the ReviewSerializer.validate method with the following concept:

                    - Make sure to change name from validate_review to validate

                    - Get the objects from the incoming data (attrs)

                    - Case 1: Reviewing a Narrative (The Story)
                        - Automatically link the parent Visual from the Narrative model

                    - Case 2: Reviewing a Visual directly
                        - This is fine, the review stays linked only to the Visual
                    - Case 3: Neither selected
                        - Raise serializers.ValidationError("Please select a Narrative or a Visual to review.")

                - Ensure the Review model's visual field is allowed to be null in the database so that older reviews don't break: visual = models.ForeignKey(Visual, on_delete=models.CASCADE, null=True, blank=True)

                - Field Definitions: Ensure narrative and visual are in your Meta.fields

                - Required: Ensure they are required=False in the serializer definition so the validate method can handle the "one-or-the-other" logic without DRF complaining first.

                - This removes the confusion because the Visual acts as the ultimate "Parent" that can hold reviews from many different Narratives (stories) generated from it.


            - Testing the concept by creating a review:

                - Payload JSON:
                    {
                        "narrative": "d24d30e2-4f6c-4790-8fb6-bc555e22bce2",
                        "review": "super",
                        "rating": 4,
                        "display_name": "Code reviewer",
                        "profession": "Developer",
                        "captcha_input": "o9oAXk"
                    }

                - Error:
                    {
                        "review": [
                        "Please select a Narrative or a Visual to review."
                        ]
                    }


        - Final working solution------------------------------
        - Gudience Gemimi Link: https://gemini.google.com/app/6062446826aa67bf

        - Solution: smart, context-aware system that handles the heavy lifting for the frontend.

            - How it works now:

                - When posting a review, the payload should include either a narrative ID or a visual ID. The backend will associate the review with the corresponding entity based on the provided UUID.

            - Changes or design the backend logic to the following areas:

                - models.py:
                    Visual model:
                    - added the following in the existing code
                        @property
                            def active_reviews(self):
                                """Returns the queryset of active reviews using the related_name"""
                                return self.visual_reviews.filter(active=True)

                - Narrative model:
                    - added the following in the existing code

                        @property
                            def active_reviews(self):
                                """Returns the queryset of active reviews using the related_name"""
                                    return self.narrative_reviews.filter(active=True)

                - Review model:
                    - added the following in the existing code
                        - Conditional Logic: Keep both, but make them optional. In your Review model:
                        # Link to Narrative
                            narrative = models.ForeignKey(Narrative, on_delete=models.CASCADE, related_name='narrative_reviews', null=True, blank=True)
                        # Link to Visuals
                            visual = models.ForeignKey(Visual, on_delete=models.CASCADE, related_name='visual_reviews', null=True, blank=True)
                        # set default to True for active field
                        active = models.BooleanField(default=True)


                - serializer.py:
                    - VisualListSerializer
                    - added the following in the existing code
                        added virtual field > reviews = ReviewSerializer(many=True, read_only=True, required=False, source='active_reviews')
                        - added 'review' in the Meta list
                        - Added depth to 3

                    - NarrativeSerializer
                    - added the following in the existing code
                     	- added virtual field > reviews = ReviewSerializer(many=True, read_only=True, required=False, source='active_reviews')
                     	- Added depth to 3

                    - ReviewSerializer:
                    - added the following in the existing code:
                        - added narrative and visual virtual field for custom validate handle logic
                        - In the Meta, included 'visual' and 'review' with the existing fields [note: 'narrative' fields was already present]
                        - In existing validate method
                            - added Parent/Child logic and returning the combine attributes
                        - added depth tree

                - view.py:
                    - VisualDetailView api view:
                        - added lookup_url_kwarg as "pk" to fix URL conf, or set the `.lookup_field` attribute on the view correctly
                        - The lookup_field = 'visual_id' is already present and no need change

                    - VisualListsView api view:
                        - comment the old queryset
                        queryset = api_models.Visual.objects.all()
                        - Instead added database query optimization method
                        def get_queryset(self):
                                return api_models.Visual.objects.all().prefetch_related('visual_reviews')


            - For more details techinal documentation-------------
                - Please follow multi-context-review-system-guide.md

        - Observation while testing the backend:

            - Review model:
                - A visual" field will be shown that helps users to link reviews with narrative filed.
                    - Scenario A (One or the Other): A review belongs to either a Narrative or a Visual. In this case, one field will be empty while the other is filled. Ensure null=True, blank=True is set on both fields in models.py
                    - Scenario B (Linked): A review belongs to a Narrative, and that Narrative belongs to a Visual. In this case, you might be "double-linking," which can make your data redundant.

                - To fix, apply conditional Logic (The Professional Way):
                    - Keep both, but make them optional
                    - Code example snippet:

                        class Review(models.Model):
                            narrative = models.ForeignKey(Narrative, on_delete=models.CASCADE, null=True, blank=True)
                            visual = models.ForeignKey(Visuals, on_delete=models.CASCADE, null=True, blank=True)

                        - Note: By making both narrative and visual optional (null=True, blank=True), we have essentially created a Polymorphic-lite Review System. This allows us one Review model to serve multiple parts of the application without needing to create separate tables like NarrativeReview and VisualReview.


        - Testing backend:
            - Hit the api > http://localhost:8000/api/v1/user/rate-generated-story/
                - Provide with the following information to its payload:
                    - Note: only select the narrative dropdown and dont select visual in order to check if the logic "Auto-Assign" the visual information to the visual field
                    {
                        "narrative": "1631bf4d-19ba-4e30-9436-9b62b96d6f20",
                        "visual": "",
                        "review": "awesome story.",
                        "rating": 4,
                        "display_name": "Code reviewer ",
                        "profession": "Developer",
                        "captcha_input": "z0Bj0z"
                    }

                - We get the following error:

                    - DEBUG: Validation attributes received: {'narrative': <Narrative: Narrative d24d30e2-4f6c-4790-8fb6-bc555e22bce2 - Prompt: Describe the sales trend in th...>, 'visual': None, 'review': 'super duper story', 'rating': 4, 'display_name': 'Code reviewer', 'profession': 'Developer', 'captcha_input': 'z0Bj0z'}
                            Internal Server Error: /api/v1/user/rate-generated-story/

                        - Root cause of the error:

                            - The Internal Server Error (500) is likely happening because of how the code tries to assign the visual object. Since the Narrative model has a ForeignKey to Visual named visual, you need to ensure you are accessing the attribute correctly on the instance.



                    - Approach Solution 1: Keep the Captcha Logic and Parent/Child Logic into one clean function

                        - This also fixed "'str' object has no attribute 'get'"

                        - If we define two methods named validate(self, attrs) in the same class, the second one will overwrite the first one, and the existing captcha validation will stop working.

                        - To keep both, you must combine them into a single validate method. In Django Rest Framework, the validate method is the central hub for all "object-level" validation.

                            - Code snippet example of Combined Validation Pattern:

                                def validate(self, attrs):
                                    # --- 1. CAPTCHA VALIDATION ---
                                    captcha_input = attrs.get('captcha_input')
                                    # Add your existing captcha logic here
                                    # Example: if not verify_captcha(captcha_input):
                                    #     raise serializers.ValidationError({"captcha_input": "Invalid Captcha"})

                                    # --- 2. PARENT/CHILD LOGIC ---
                                    narrative_obj = attrs.get('narrative')
                                    visual_obj = attrs.get('visual')

                                    # If reviewing a Narrative, auto-link its parent Visual
                                    if narrative_obj and not visual_obj:
                                        if hasattr(narrative_obj, 'visual') and narrative_obj.visual:
                                            attrs['visual'] = narrative_obj.visual

                                    # --- 3. XOR SAFETY CHECK ---
                                    if not attrs.get('narrative') and not attrs.get('visual'):
                                        raise serializers.ValidationError(
                                            "A review must be linked to either a Narrative or a Visual."
                                        )

                                    # IMPORTANT: Return the combined attributes
                                    return attrs

                    - Approach Solution 2: Alternative: Field-Level Validation

                        - If the captcha validation only checks the captcha_input field and doesn't care about the other fields, we can move it to a dedicated field-level method to keep the main validate method cleaner:

                            - Field-level: validate_captcha_input(self, value) — Only handles captcha.

                            - Object-level: validate(self, attrs) — Handles the Narrative/Visual relationship.

                        - Using this approach, both will run automatically without overwriting each other.


                - Fixed the issue: using Approach Solution 1--------------
                    - Go to admin panel: Admin panel is showing the link because our validate logic worked:
                        - Input: User provided a narrative_id.
                        - Logic: Serializer found the parent visual_id from that narrative.
                        - Storage: The database saved both.

                    - Cross check the visual-list api view
                        - http://localhost:8000/api/v1/visuals-list/
                            - It should show the visual fields and reviewes information and which determine Parent (Visual) matches with the Narrative (child) information.
                            {
                                "visual_id": "5318bc61-df93-4802-9bc9-fb7d88fd0dd6",
                                "report_name": "Google Stock prediction",
                                "visual_type": "Chart",
                                "screenshot": "http://localhost:8000/media/screenshots/google_stock_price.png",
                                "latest_narrative_id": "d35ac5bc-7259-48b2-9404-fb6f9a674195",
                                "created_at": "2025-11-27T06:36:00.230294Z",
                                "reviews": [
                                    {
                                        "id": 9,
                                        "narrative": "d35ac5bc-7259-48b2-9404-fb6f9a674195",
                                        "visual": "5318bc61-df93-4802-9bc9-fb7d88fd0dd6",
                                        "review": "Test review",
                                        "rating": 5,
                                        "display_name": "Test reviewer",
                                        "profession": "Test creator",
                                        "ip_address": "127.0.0.1",
                                        "user_agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
                                        "anon_id": "10691d03-01dc-4062-9c6f-c86125c8eb87",
                                        "created_at": "2025-12-22T04:36:14.254399Z",
                                        "updated_at": "2025-12-26T08:35:54.350695Z"
                                    }
                                ]
                            }


        - Observation: the relationship is a "One-Way Street"---------------
            - Objective:

                - If i go with the visual selection and not selecting the narrative, the narrative field became empty which does not auto assign, however, if i dont select the visual and select only the narrative, it automatically assigned visual.

            - In the review model architecture, the relationship is a One-to-Many relationship:

                - 1. Narrative to Visual (Upward):

                    - Every Narrative must belong to a Visual via a ForeignKey. Therefore, the backend can "look up" the parent Visual easily.

                    - A Narrative has a single, specific parent Visual. Because this is a direct link, the backend can automatically find and assign that parent.

                - Visual to Narrative (Downward):
                    - A single Visual can have many Narratives (or none at all). If you only select a Visual, the backend has no way of knowing which of the many possible stories the user is reviewing, so it leaves the field empty.

                    - One Visual can be the parent of hundreds of different Narratives. When you select a Visual, the system has no way to "guess" which specific story the user is referring to. Linking it to a random narrative would create incorrect data.

            - Scenario: Why this logic is the right choice--

                Scenario            Input              Backend Action                  Result
                Reviewing a Story   narrative_id    Looks up narrative.visual.      Both fields
                Reviewing a Report  visual_id       Cannot guesss the narrative     Only Visual field


            - Action: No fix is needed if the goal is data accuracy-

                - Logic Accuracy: If a user is on the "Visual Report" page and leaves a general review like "The data in this table is wrong," that review applies to the whole report, not a specific narrative. Linking it to a random narrative would be a data error.

                - Filtering: When you fetch reviews for a Visual, your API will show both: reviews linked directly to it AND reviews linked to its child narratives.

            - Optimization Tip for the Frontend:

                - Optimization 1: To ensure the data is as rich as possible, you should guide the user based on their location in the app:

                    - On the "Generated Story" Page: Force the frontend to send the narrative_id. This ensures you get the "Auto-Assign" benefit for the Visual.
                    - On the "Main Dashboard" (Visual Only): Send only the visual_id. It is perfectly fine for the narrative field to be null here.



                - Optimization 2: Frontend Strategy: Instruct the frontend team to pass the narrative_id whenever the user is reviewing a specific story to leverage the "Auto-Assign" feature.

                    - Lets work on the Optimization 2
                        - Please follow frontend > guide.md




        - We are all set with the backend logic

        - Adjust the frontend rendering part while displaying the rating information:
            - Please follow frontend > guide.md




    - Displaying Related Generated Visual/Narrative to the NarrativeDetails page

        - Objective: Requirement:

            - Visual Flow (exactly what happens when user clicks on the View Details > Narrative Detials > Related Visuals)
                - INITIAL LOAD (narrativeId = "ABC123")
                ┌─────────────────┬─────────────────┐
                │ Details Panel   │ Related List    │
                │                 │                 │
                │ 🟢 ABC123       │ 🔴 DEF456       │  ← 3 total items
                │ (current)       │ 🟡 GHI789       │
                └─────────────────┼─────────────────┘
                                │
                Click DEF456 ──────┘

                NEW PAGE (narrativeId = "DEF456")
                ┌─────────────────┬─────────────────┐
                │ Details Panel   │ Related List    │
                │                 │                 │
                │ 🟢 DEF456       │ 🔴 ABC123       │  ← ABC123 now related!
                │ (new current)   │ 🟡 GHI789       │
                └─────────────────┼─────────────────┘
                                │
                Click GHI789 ──────┘

                NEXT PAGE (narrativeId = "GHI789")
                ┌─────────────────┬─────────────────┐
                │ Details Panel   │ Related List    │
                │                 │                 │
                │ 🟢 GHI789       │ 🔴 ABC123       │
                │ (new current)   │ 🔴 DEF456       │
                └─────────────────┴─────────────────┘


        - API DESIGN:

            - Views.py
                - NarrativeListAPIView

            - Models.py
                - Use the existing model > Narrative

                - Updated code Active Manager

            - Serializers.py
                - NarrativeListSerializer

            - urls.py
                - path("narrative-lists/", api_views.NarrativeListAPIView.as_view()),

            - Admin.js
                - Updated the exsiting NarrativeAdmin with
                    - Admin for Narrative with soft-delete helpers.
                    - Shows `is_deleted` and `deleted_at` in list view
                    - Adds actions to soft-delete or restore selected records

            - Final API View Looks Like as:
                http://127.0.0.1:8000/api/v1/narrative-lists/

                - Fetched json data:
                [
                    {
                        "narrative_id": "7f0d2350-47e9-42ae-861b-e5c1f2a09199",
                        "visual": {
                            "visual_id": "e146c7bd-f691-400a-b39f-e46ce3a9efda",
                            "fields": [],
                            "report_name": "Statistics and value distribution of a Power Query Editor",
                            "visual_type": "Bar chart",
                            "screenshot": "http://127.0.0.1:8000/media/screenshots/Power_Query_Editor_statistics_and_value_distribution_icgc2x2.png",
                            "created_at": "2025-11-27T11:06:53.497534Z"
                        },
                        "reviews": [],
                        "prompt": "Provide me: Based on the information presented in the exhibit, what are the correct values for the following statements? - The value that occurs most frequently in the \"Total Orders\" - The smallest non-NULL value in the \"Total Orders\"",
                        "story_text": "Based on the information presented in the exhibit:\n\n*   The value that occurs most frequently in the \"Total Orders\" is **26**. (This is indicated by the tallest bar in the \"Value distribution\" chart and the first entry in the top-left summary, which states that the value '26' appears '26' times, making it the most frequent).\n*   The smallest non-NULL value in the \"Total Orders\" is **9**. (This is explicitly listed under \"Column statistics\" as \"Min\").",
                        "created_at": "2025-11-27T11:07:01.566701Z",
                        "is_deleted": false,
                        "deleted_at": null
                    }
                ]


            - Please follow NarrativeManager.md file
            - Perplexity guide: https://www.perplexity.ai/search/looping-through-map-this-is-th-Mfz._zz4SF2NluLkVkuXVQ

        - Frontend Integration:
            - Please follow guide.md



    - Extract visual title (report_name): Modify ReviewListSerializer (best UX + performance) ---------------------------------

        - Cons: Modify review serializer:

             - ✅ Single API call (N+1 avoided)
             - ✅ Frontend simple (one endpoint)
             - ✅ User sees visual names immediately
             - ✅ Mobile-friendly (less data transfer)
             - ❌ Minor backend change

        - Pros: Visual List api calling instead of review-details api calling:

            - ❌ Multiple calls or huge payload
            - ❌ Frontend complexity (filtering/joining)
            - ❌ Poor UX (visual_id shown)


        - Solution 1: Nested Serializer (Recommended)

            - Code example:
                - File: serializers.py

                    class VisualNameSerializer(serializers.ModelSerializer):
                        """Minimal visual info for reviews"""
                        class Meta:
                            model = Visual
                            fields = ['visual_id', 'report_name']  # Just name + ID

                    class ReviewListSerializer(serializers.ModelSerializer):
                        visual_name = VisualNameSerializer(source='visual', read_only=True)  # Nested!

                        class Meta:
                            model = Review
                            fields = ['id', 'visual_id', 'visual_name', 'text', 'rating', 'created_at']

                - File: Frontend: Review.jsx

                    // GET /review-list/
                    reviews.map(review => (
                    <ReviewCard
                        visualTitle={review.visual_name.report_name}  // ✅ Human readable
                        rating={review.rating}
                    />
                    ))


        - Solution 2: SerializerMethodField (If Visual FK exists)

            - Code format:

                class ReviewListSerializer(serializers.ModelSerializer):
                visual_title = serializers.SerializerMethodField()

                class Meta:
                    model = Review
                    fields = ['id', 'visual_id', 'visual_title', 'text', 'rating']

                def get_visual_title(self, obj):
                    return obj.visual.report_name if obj.visual else 'Unknown'


        - Solution 3: Prefetch + Custom Field (Performance)-

            - Code format
                - File: views.py

                    class ReviewListAPIView(generics.ListAPIView):
                    serializer_class = ReviewListSerializer

                    def get_queryset(self):
                        return Review.objects.select_related('visual').all()  # 1 query!

                - File: serializers.py

                    class ReviewListSerializer(serializers.ModelSerializer):
                    visual_title = serializers.CharField(source='visual.report_name', read_only=True)


        - Finalize Solution: Stick with the Solution 3---------------

            - Modify ReviewListSerializer with visual_title = serializers.CharField(source='visual.report_name'). Single call, perfect UX, zero frontend changes.

            - Update the ReviewDetailAPIView_v3 with the Query optimization method

                - Updated code views.py:
                    - Remove the old queryset method
                    queryset = api_models.Review.objects.all().order_by('-created_at')

                    - Add the following custom get_queryset

                    def get_queryset(self):
                    """Optimized: 1 query + newest first"""
                        return (api_models.Review.objects
                                .select_related('visual') # 1 query (No N+1)
                                #.filter(deleted_at__isnull=True) # exclude soft-deleted
                                .order_by('-created_at') # newest first
                                .all()) # optional, implied


                - Updated code: ReviewSerializer

                    - only fetch the report_name
                    visual_title = serializers.CharField(source='visual.report_name', read_only=True)

                    - Add "visual_title" to the existing fields items.

            - Final output result after hitting the api > http://localhost:8000/api/v1/review-list/

                [
                    {
                        "id": 59,
                        "narrative": "7f0d2350-47e9-42ae-861b-e5c1f2a09199",
                        "visual": "e146c7bd-f691-400a-b39f-e46ce3a9efda",
                        "review": "xxxxx",
                        "rating": 4,
                        "display_name": "xxxxx",
                        "profession": "",
                        "ip_address": "xxxxx",
                        "user_agent": "xxxxx",
                        "anon_id": "xxxxx",
                        "created_at": "2026-01-10T09:37:01.558158Z",
                        "updated_at": "2026-01-11T05:15:29.354252Z",
                        "reply": "Thanks for the review",
                        "visual_title": "Statistics and value distribution of a Power Query Editor"
                    }
                ]

            - So, we are now able to extract the visual_title along with existing review details.


            - Add On: Pagination Bonus (if needed)---------------------------

                - File: views.py -> ReviewDetailAPIView_v3

                    def get_queryset(self):
                    queryset = (api_models.Review.objects
                                .select_related('visual')
                                .order_by('-created_at'))

                    # Filter params
                    visual_filter = self.request.query_params.get('visual_id')
                    if visual_filter:
                        queryset = queryset.filter(visual_id=visual_filter)

                    return queryset


        - So, all set now and ready incorporate the updated the /api/v1/review-list/ to the frontend

            - Please follow -> frontend > guide.md





    - EDIT REVIEW AND RATING -----------------------------------
        - Please follow the REVIEW_EDIT_FEATURE_DOCUMENTATION.md for all the steps.

        - Get ready with a complete new api view > ReviewEditAPIView:

            - Why another api and not leverage the exisiting api view /api/v1/review-list/

                - We cannot used a standard ListAPIView for editing items by default as it a read-only generic view designed specifically for GET requests to return a collection of objects.

                - To enable editing(updating) at the same endpoint, use RetrieveUpdateDestroyAPIView (for a single item)

                - However, Use a ModelViewSet (For both List and Edit):
                    - A ModelViewSet combines all CRUD operations (list, create, retrieve, update, and delete) into a single class. When paired with a Router, it automatically generates the correct endpoints for both listing and editing.
                    Listing: /api/items/ (GET)
                    Editing: /api/items/<int:pk>/ (PUT/PATCH)


            - Getting ready with the RetrieveUpdateDestroyAPIView:

                - views.py:
                    - We partially update/edit two information > rating and review description, in this case, we first need to extract visual_id and review_id and then match these names to the urls path variables.

                    -  Using PATCH (partial update) means we don't need to resend all fields.

                    - Code snippet:
                        - See the class ReviewEditAPIView(generics.RetrieveUpdateDestroyAPIView)

                - serializers.py:

                    - Added visual_id instead of visual in the virtual field section

                    - Added visual_id as read-only field to prevent editing
                        - Since visual_id is already in the URL, sending it again in the formdata is technically redundant. To avoid validation errors (like "Review with this visual_id already exists"), mark the visual_id as read_only in the ReviewSerializer.
                        - Also, make sure to add narrative field to the read_only

                        - Code snippet:
                            fields = ['id', 'visual_id', 'narrative', 'comment', 'rating']
                            read_only_fields = ['visual_id'] # Backend will ignore the visual_id sent in formdata

                    - Updated following code in the validation check -> Check if this is a partial update (PATCH) - if so, skip validation as existing links are preserved

                        if request.method == 'POST' and not data.get('narrative') and not data.get('visual'):

                        - Why this required:
                            - To prevent validation checks > "{non_field_errors: ["A review must be linked to either a Narrative or a Visual."]}"

                            - As it's checking for narrative or visual in the incoming data, but during a PATCH (partial update), those fields aren't being sent - only rating and review are. The validator needs to be fixed to handle partial updates correctly.


                - urls.py:
                    - adding the path endpoint url:
                        path("edit-review/<uuid:visual_id>/<int:id>/", api_views.ReviewEditAPIView.as_view()),

            - Testing:
                - http://localhost:8000/api/v1/edit-review/e146c7bd-f691-400a-b39f-e46ce3a9efda/59/

                    {
                        "id": 58,
                        "narrative": "fee37e55-5dfd-4e3d-bc9b-12fdc0cb21ec",
                        "visual_id": "ee2f4486-b685-4ce6-8097-164dd92a438d",
                        "review": "This code uses Bootstrap's d-flex and justify-content-between classes to position elements correctly, exactly as depicted in your screenshot.",
                        "rating": 5,
                        "display_name": "Hirak J",
                        "profession": "Developer",
                        "ip_address": "127.0.0.1",
                        "user_agent": "xxx",
                        "anon_id": "26688d25-fce6-493c-be0e-6112772c780d",
                        "created_at": "2026-01-10T09:12:49.056793Z",
                        "updated_at": "2026-01-14T08:26:38.010786Z",
                        "reply": null,
                        "visual_title": "SBI Test report"
                    }


        - All set with backend api, now start impelenting frontend
            - Follow frontend > guide.md




    - CRITICAL IMPLEMENTATION-Data isolation: User can only access their own data:----------

        - Backend DATA ISOLATION:

            - Current Risk Assessment: HIGH:
                - The app currently relies on:

                    - Client-side only CAPTCHA validation (localStorage)
                    - No backend verification of authentication
                    - No built-in data isolation mechanism
                    - permission_classes = [AllowAny] on protected endpoints

                - Security Gaps:

                                -Aspect-                -Current-	            -Required-
                            Client-side validation	    ✓ Works	                But not secure
                            Backend authentication	    ✗ Missing	            CRITICAL
                            Data isolation	            ✗ Missing	            CRITICAL
                            Session security	        ⚠️ localStorage	     Need httpOnly cookie
                            Permission enforcement	    ✗ AllowAny	            CRITICAL


                ⚠️ Critical Issues to Address:
                    - Issue #1: CAPTCHA Alone ≠ User Authentication

                        CAPTCHA validates: "You are human" ✓
                        CAPTCHA does NOT validate: "You are who you claim to be" ✗

                        - Currently, CAPTCHA is just a gate, not true authentication. After captcha validation, there's no way to distinguish between different users.

                    - Issue #2: No Backend Authentication Enforcement:
                        - File views.py:
                            class ReviewEditAPIView(generics.RetrieveUpdateDestroyAPIView):
                                permission_classes = [AllowAny]  # ⚠️ No user verification!

                        - The Review API, does not verify the following:
                            - Who made the request
                            - If they're authenticated
                            - If they own the data they're accessing
                            - Result: Any user could theoretically edit any review

                    - Issue #3: Data Isolation is Missing:

                        // All authenticated users see same data
                            const fetchReviewDetails = async () => {
                                const response = await apiInstance.get('review-list/');
                                // How does backend know to filter by THIS user?
                            }


            - How it works when it comes interacting with tow different browser for two user

                -Chrome Browser:
                    - anonId_123
                    - Creates review "Great product!"
                    - Sees: ["Great product!"]  ✓

                - Duck Duck Go Browser:
                    - anonId_456 (different)
                    - Has NOT created any reviews
                    - Sees: []  ✓ CORRECT! Empty


            - Solution & Updated the exisiting API VIEWS----------------------

                - Problem statement:
                    - The ReviewDetailAPIView_v3 returns ALL reviews from ALL users, regardless of who's making the request.

                - The Fix: Data Isolation:

                    - Please follow -> DATA_ISOLATION_IMPLEMENTATION_REPORT.md

                    - Step1: Check how anonId is being passed from frontend

                        - The frontend sends anonId in the request. It can come from:

                            Query parameter: ?anonId=xxx
                            Cookie: request.COOKIES.get('anon_id')
                            Header: request.headers.get('X-Anon-ID')

                    - Step2: Modify the backend view to filter by anonId

                        - Code reference to the ReviewDetailAPIView_v3
                            - First get the anonId from request
                                anonId = self.request.query_params.get('anonId') or self.request.query_params.get('anon_id')

                            - Add a validation checks when no anonId then not a valid user

                                if not anonId:
                                    # No anonId = not a valid user
                                    return api_models.Review.objects.none()  # Empty queryset

                            - Now, filter only reviews where anon_id matches
                                return (
                                    ---
                                    .filter(anon_id=anonId) -> CRITICAL LINE
                                    --
                                    --
                                )

                    - Step3: Update frontend to send anonId
                        - File -> Index.jsx and Review.jsx, send anonId with the request:

                            - Old method while fetching review-list without anonId
                                await apiInstance.get(`review-list/`)

                            - Modified code

                                const anonId = getCookie("anon_id");
                                await apiInstance.get(`review-list/?anonId=${anonId}`)

                - Verification Steps:

                    Chrome Browser:
                    - anonId_123
                    - Creates review "Great product!"
                    - Sees: ["Great product!"]  ✓

                    Duck Duck Go Browser:
                    - anonId_456 (different)
                    - Has NOT created any reviews
                    - Sees: []  ✓ CORRECT! Empty

                - DEBUGGING STEPS:

                    - Create a new reive in chrome and follwoing has to be checks and comply:

                        === fetchReviewDetails DEBUG ===
                        1. anonId from cookie: [some UUID]
                        2. reviePage: 1
                        3. reviewsPerPage: 3
                        4. Request URL: review-list/?anonId=...&reviePage=1&limit=3&t=...
                        5. API Response Data: [...]
                        6. Response structure - has results? true/false
                        7. Response structure - is array? true/false
                        8. Reviews to be set in state: [...]
                        9. Number of reviews: [count]
                        === fetchReviewDetails SUCCESS ===

                    - If checks fail:
                        - anonId from cookie: null

                            - Root cause: backend sets the cookie with httponly=True
                                - When a cookie is set with httponly=True, JavaScript CANNOT read it (that's the security feature). So getCookie('anon_id') will always return null.

                            - Fix: The frontend needs to get anonId from the response headers or use a different approach. The backend should either:

                                - Send the anonId in the response body, OR
                                - Set the cookie without httponly=True (less secure but necessary for JS access)

                                - Files Modified with the fixes:

                                    ✅ views.py - Added InitAnonUserAPIView, updated ReviewDetailAPIView_v3.list()
                                    ✅ urls.py - Added review-detail/init/ route
                                    ✅ Index.jsx - Updated fetchReviewDetails() function

                                    - Backend: Added InitAnonUserAPIView (views.py)

                                        New endpoint: /api/review-detail/init/
                                        Returns: {anonId: "uuid", anon_id: "uuid"}
                                        Sets httponly cookie on first call

                                    - Backend: Updated ReviewDetailAPIView_v3 (views.py)

                                        Added list() method override
                                        Wraps response: {results: [...], anonId: "..."}
                                        Frontend can now extract anonId from response

                                    - Frontend: Updated fetchReviewDetails() (Index.jsx)

                                        Gets anonId from localStorage first (fast path)
                                        Falls back to init endpoint if needed
                                        Stores anonId in localStorage for persistence
                                        Sends anonId as query parameter in requests
                                        Extracts anonId from response

                            - Documentation To Refer:
                                - COOKIE_HTTPONLY_FIX_IMPLEMENTATION.md
                                - COOKIE_HTTPONLY_FIX_SUMMARY.md
                                - QUICK_REFERENCE_ANON_ID_FIX.md


                    - Checks if the following complies:

                        - ✅ anonId is being retrieved correctly: d90ee1cf-dcd0-4f16-9ea2-fe670d026924
                        ✅ Request URL is correct with anonId parameter
                        ✅ Backend returns the new response format with anonId
                        ❌ But results array is EMPTY: Array(0)

                        - Root Cause:

                            - When we cleared cookies and re-validated captcha:

                                - Your review was created with one anonId (from the browser's old cookie)
                                - But the page reloaded and generated a NEW anonId (from init endpoint)
                                - When fetching reviews, it looked for reviews with the NEW anonId
                                - The review was saved with the OLD anonId → No match → Empty list

                        - The Solution: --------

                            - Frontend: CreateReview.jsx:
                                - Added import for getCookie helper
                                - Frontend now sends anonId in the review creation payload
                                - Stores the anonId from the response in localStorage

                            - Backend: Added get_tracking_data() Method at AnonUserRaterOnGeneratedStoryCreateAPIView:
                                - Updated to check request payload FIRST for anonId
                                - Ensures backend uses the SAME anonId the frontend explicitly sends
                                - Priority: payload anonId → cookie → generate new

                            - Backend: Review Creation Response
                                - Response now includes anonId field
                                - Allows frontend to verify and store the correct anonId

                            - How it works:

                                1. User opens page → Gets anonId from init endpoint → Stores in localStorage

                                2. User creates review → Sends anonId in payload → Backend uses it

                                3. Backend returns anonId in response → Frontend confirms it's stored

                                4. User fetches reviews → Uses SAME anonId from localStorage → Reviews appear! ✅

                            - Files Modified:
                                ✅ CreateReview.jsx
                                ✅ views.py (get_tracking_data method + response wrapping)
                                ✅ urls.py (previously added init endpoint)

                            - Documentation Provided:
                                ANON_ID_MISMATCH_FIX.md - Detailed explanation
                                TESTING_GUIDE_ANON_ID_FIX.md - Step-by-step testing
                                VISUAL_GUIDE_ANON_ID_FIX.md - Diagrams and flows
                                SESSION_SUMMARY_ANON_ID_FIX.md - Complete session summary
                                IMPLEMENTATION_CHECKLIST.md - Verification checklist

                        - Testing and checks:

                            - Clear localStorage: localStorage.clear()
                            - Clear cookies via DevTools
                            - Open the page fresh
                            - Create a review
                            - Watch the console for success messages
                            - Review should appear in "What our clients say" section

                        - RESULTS:

                            - Now, i can see a fresh review showing using chrome browser and not seeing any review from the Duck browser.

                        - OBSERVATION:

                            - However, when i click on the "View Your Reviews" button from the Index.jsx, i can navigate to the http://localhost:5173/users/reviews page but not able to see the recent created review and that supposed to be visible.

                            - Also, instead of showing "No reviews to display or server may not be connected at the moment." show "You do not have yet any reviews, please create one."

                            - Because the "No reviews to display or server may not be connected at the moment." is specifically for when network isse or backend connection issue.

                            - The problem:

                                - Reviews were visible on home page ("What our clients say") ✅
                                - But NOT visible on the User Reviews page (/users/reviews) ❌
                                - Error message wasn't distinguishing between "no reviews" and "server error"

                            - Root Cause:
                                - Review.jsx was using getCookie("anon_id") which returns null for httponly cookies. It wasn't using the localStorage strategy that works.

                            - The Fix:

                                - Updated fetchReviewDetails() in Review.jsx
                                    - Get anonId from localStorage (not from httponly cookie)
                                    - Fall back to init endpoint if localStorage is empty
                                    - Store anonId from response
                                    - Proper error detection (network error vs no reviews)

                                - Improved Error Messages in Review.jsx
                                    - "You do not have any reviews yet, please create one." → When backend works but no reviews created
                                    - "⚠️ No reviews to display or server may not be connected..." → When backend is unreachable

                            - How it works Now:

                                1. User navigates to /users/reviews
                                2. Fetches with anonId from localStorage
                                3. Request has same anonId used to create review
                                4. Backend finds matching reviews
                                5. Reviews appear ✅
                                6. Different error messages for different scenarios ✅

                            - Files Modified: Review.jsx

                                - Lines 33-85: fetchReviewDetails() function
                                - Lines 445-457: Error message display

                            - Testing Checklist:

                                - Create review on home page
                                - Navigate to "View Your Reviews"
                                - Review appears on /users/reviews page
                                - Console shows proper anonId and URLs
                                - Error message shows when no reviews (if first time)
                                - Edit review functionality works
                                - Different browsers show different reviews


                            - Observation:
                                - Do i need to also add anonId to while editing the review from user/review page
                                - As it is showing after clicking on the update> Review.jsx:206 PATCH http://localhost:8000/api/v1/edit-review/d662ae34-9ddf-450e-8cff-9157efa17232/63/ 404 (Not Found)
                                Review.jsx:225 Review data not yet available in state.

                                - The Problem:
                                    - When clicking "Update" on an edited review, you got a 404 error because the backend couldn't find the review without the anonId filter.

                                - The Root Cause
                                    - The backend's ReviewEditAPIView.get_queryset() filters reviews by anonId:

                                        anonId = self.request.query_params.get('anonId')
                                        return Review.objects.filter(anon_id=anonId)

                                - The Fix: Updated handleSubmitEditReview() in Review.jsx to include anonId:

                                    - PATCH /edit-review/[visual_id]/[id]/?anonId=[UUID]


                                - How it works:

                                    1. Get anonId from localStorage
                                    2. Build URL with anonId parameter
                                    3. Send PATCH request with anonId
                                    4. Backend filters reviews by that anonId
                                    5. Review found and updated ✅

                                - File Modified: Review.jsx (Lines 197-242)

                                - Testing checks:

                                    Go to /users/reviews
                                    Click "Edit Review"
                                    Change rating/text
                                    Click "Update"
                                    Should show: "Updated successfully!" ✅
                                    Review should update in the list

                                    - All review operations now include anonId for data isolation and security:

                                        ✅ Create review (anonId in payload)
                                        ✅ Fetch reviews (anonId in URL)
                                        ✅ Edit review (anonId in URL) ← NEW
                                        ✅ Security: Users can't edit other users' reviews (different anonId → 404


                                - Observation:

                                    - Also, from my admin panel > http://localhost:8000/admin/api/review/ , i can see all the reviews irespective of any different browser which is good for maintain. But how do assign role using the Users from the AUTHENTICATION AND AUTHORISATION pane, do i need to store the anonId here too.

                                    - Lastly, do i need to use the same functioanlity for all the other api viewes to whom i need to show data?

                                    - Does this function secure and maintaniable or better to use Login methodoloy in future


                                - All review operations now include anonId for data isolation and security:

                                        - ✅ Create review (anonId in payload)
                                        - ✅ Fetch reviews (anonId in URL)
                                        - ✅ Edit review (anonId in URL) ← NEW
                                        - ✅ Security: Users can't edit other users' reviews(different anonId → 404)

                                - BACKEND: Modified api views: Data Isolation - anon_id integration:

                                    - api/v1/ review-detail/init/
                                    - api/v1/ review-list/
                                    - api/v1/ edit-review/uuid:visual_id/int:id/

                                - API Testing with anonId:
                                    - Include anonId in your tests:

                                    - When testing via Postman/Insomnia:

                                        - First call review-detail/init/ to get an anonId
                                        Then use that anonId in subsequent requests as query parameter
                                        Verify you can't access reviews with wrong anonId (should return 404 or empty)

                                        - Example test:

                                            - review-detail/init/ - No anonId needed in request (returns it)
                                                - http://localhost:8000/api/v1/review-detail/init/
                                                - Collect the anonId

                                            - review-list/?anonId=xxx - Required in query parameter
                                                - Example: http://localhost:8000/api/v1/review-list/?anonId=d90ee1cf-dcd0-4f16-9ea2-fe670d026924

                                            - edit-review/.../.../?anonId=xxx - Required in query parameter
                                                - add visual_id/review_id/anonId to the payload

                                                - Example: http://localhost:8000/api/v1/edit-review/d662ae34-9ddf-450e-8cff-9157efa17232/63/?anonId=d90ee1cf-dcd0-4f16-9ea2-fe670d026924


            - REFER OVERALL DOCUMENTATION DURING DATA ISOLATION IMPLEMENTATION:

                - DOCUMENTATION TO TAKE REFERENCE:
                - ANON_ID_MISMATCH_FIX.md
                - COOKIE_HTTPONLY_FIX_IMPLEMENTATION.md
                - COOKIE_HTTPONLY_FIX_SUMMARY.md
                - DATA_ISOLATION_IMPLEMENTATION_REPORT.md
                - EDIT_REVIEW_ANON_ID_FIX.md
                - IMPLEMENTATION_CHECKLIST.md
                - QUICK_REFERENCE_ANON_ID_FIX.md
                - REVIEW_BACKEND_CONNECTIVITY_CHECK_FIX.md
                - REVIEW_EDIT_FEATURE_DOCUMENTATION.md
                - REVIEW_PAGE_FIX.md
                - SESSION_SUMMARY_ANON_ID_FIX.md
                - TESTING_GUIDE_ANON_ID_FIX.md
                - TESTING_GUIDE_REVIEW_PAGE_FIX.md
                - VISUAL_GUIDE_ANON_ID_FIX.md

    -
    -

> feature/auth | Authentication and Authorization------------------------------------------------

    - REGISTER, LOGIN, LOGOUT, TOKEN REFRESH API VIEWS:

        - File: userauths > views.py ->

            - Import the tools we need from django, DRF, and SimpleJWT

            - Following are API views that have been created:

                RegisterView_v2 -> path('auth/register_v2/', views.RegisterView_v2.as_view(), name='register_v2'),

                VerfiyAccountView -> path('auth/verify-account/', views.VerfiyAccountView.as_view(), name='verify_account'),

                LoginView_v3 -> path('auth/login/', views.LoginView_v3.as_view(), name='login'),

                LogoutView -> path('auth/logout/', views.LogoutView.as_view(), name='logout'),

                ResetPasswordVerifyEmailView_v2 -> path('password-reset/', views.ResetPasswordVerifyEmailView_v2.as_view(), name='password-reset-email'),

                PasswordChangeAPIView -> path('password-reset-confirm/', views.PasswordChangeAPIView.as_view(), name='password-reset-confirm'),

                ResendOTPAPIView -> path('password-reset/resend-otp/', views.ResendOTPAPIView.as_view(), name='resend-otp'),

                ChangePasswordAPIView -> path('change-password/', views.ChangePasswordAPIView.as_view(), name='password-change'),

                ProfileView -> path('profile/', views.ProfileView.as_view(), name='user'),

                UserListView -> path('list/', views.UserListView.as_view(), name='user'),

                CustomerDashboard -> path('dashboard/', views.CustomerDashboard.as_view(), name='dashboard')

                CustomerOrdersView -> path('orders/', views.CustomerOrdersView.as_view(), name='orders')

                CookieTokenRefreshView -> path('auth/token/refresh/', views.CookieTokenRefreshView.as_view(), name='token_refresh'),

                BRAVO ANYMAIL API CONNECTION -> https://app.brevo.com/settings/keys/api

        - File: userauths > models.py ->

            - Following are the model:

                User
                Profile

        - File: userauths > serializers.py ->

            UserRegisterSerializer
            UserSerializer

    - CONFIGURING API VIEW ENDPOINTS:

        - File: userauths > urls.py

            'auth/register/'
            'auth/login/'
            'auth/logout/'
            'profile/'

        - File: backend/urls.py

            path("api/v1/user/", include("userauths.urls"))

    - TESTING APIs:
        - POSTMAN SETUP:
            - Do not forget to install > pip install djangorestframework-simplejwt
            - Create an environment with:
                `BASE_URL` = `http://127.0.1:8000`
                `ACCESS_TOKEN` = (leave blank for now)
            - In Postman, make sure cookies are enabled (they are by defualt). We're relying on the `refresh` cookie.

            - 1:Register(gets you access token + sets refresh cookie)
                Request
                    - Method
                    - URL: `{{BASE_URL}}/api/auth/register/`
                    - Header: `Content-Type: application/json`
                    - Body(JSON):

                    - Send the following to the payload:

                        {
                            "email":"testuser1@example.com",
                            "password": "StrongPassword",
                            "confirm_password": "StrongPassword",
                            "first_name": "Test",
                            "last_name": User
                        }
                        [Note: we dont need now first_name and last_name,so dont add]

                - Before, sending request to the newly created auth apis, need to do the following steps:

                    - File: settings.py:
                        - Add the following:
                            - INSTALLED APPS:
                                "userauths",
                                'rest_framework_simplejwt',
                                "rest_framework_simplejwt.token_blacklist",

                            - Add all the components of SIMPLE_JWT
                                SIMPLE_JWT = {"---"}

                                - VERY IMPORTANT FOR PRODUCTION AND SECURITY:

                                    SIMPLE_JWT = {
                                        'ACCESS_TOKEN_LIFETIME': timedelta(minutes=15),      # Short-lived
                                        'REFRESH_TOKEN_LIFETIME': timedelta(days=7),         # Long-lived
                                        'ROTATE_REFRESH_TOKENS': True,                       # Security boost
                                        'BLACKLIST_AFTER_ROTATION': True,
                                    }

                                - SECURITY TRADE-OFF:

                                    Minutes  | Access Token Risk
                                    ---------+------------------
                                    5 min    | Ultra-secure, frequent refreshes
                                    15 min   | **Industry standard**
                                    60 min   | Acceptable for low-risk apps
                                    24 hours | Too long for APIs

                            - Add AUTH_USER_MODEL as:
                                AUTH_USER_MODEL = "userauths.User"

                    - Database migration:
                        - Delete db.sqlite3
                        - Delete migration files (except __init__.py) from your apps:

                            migrations - delete all .py files except __init__.py
                            migrations - delete all .py files except __init__.py
                            migrations - delete all .py files except __init__.py

                        - Once, deleted properly, run the command:

                            python manage.py makemigrations
                            python manage.py migrate

                    - After running the migrations, create a new superuser with:

                        - python manage.py createsuperuser

                        [Note: To see the Users, do not forget to register User model to the userauths/admin.py ]

                    - TESTING THE APIS---------------

                        - POST -> http://127.0.0.1:8000/api/v1/user/auth/register/

                            - Payload JSON:
                                {
                                    "email":"user1@gmail.com",
                                    "password": "StrongPassword"
                                }

                            - It generates a access token and a message: User registered and logged in successfully
                            - So, we created an account.

                        - POST -> http://127.0.0.1:8000/api/v1/user/auth/login/

                            - Payload JSON to login:
                                    {
                                        "email":"user1@gmail.com",
                                        "password": "StrongPassword"
                                    }
                            - We get a access token and we dont see any message and the access token confirms the user is successfully authenticated.

                        - Now, copy the user access token, see the user profile:

                            - GET -> http://127.0.0.1:8000/api/v1/user/profile/

                                - Select Bearer Token in the Authorization
                                    - Paste the access token in the Token input
                                    - We get the user

                                - Issue:
                                    {
                                        "detail": "Authentication credentials were not provided."
                                    }

                                - Solution:
                                    - Checks if - Add 'rest_framework_simplejwt' to INSTALLED_APPS
                                    - Update REST_FRAMEWORK['DEFAULT_AUTHENTICATION_CLASSES'] to include 'rest_framework_simplejwt.authentication.JWTAuthentication'

                                    - Final: settings.py -> add this

                                        REST_FRAMEWORK = {
                                            'DEFAULT_AUTHENTICATION_CLASSES': [
                                                'rest_framework_simplejwt.authentication.JWTAuthentication',
                                            ]
                                        }

                    - OBSERVATION:
                            - Basically what is happening with my previous login code:
                                - Before:
                                    - I can only login user after registering through the postman.
                                    - If i add an user (setting password, username and email) in the Users model in admin panel, then i am not able to login.
                                    - Also, the passowrd automatically hashed when i register a new user using postman , however, using admin i can not hashed the password.

                                - After adding Custom Email backend:

                                    - Now, it is working from browser testing > http://127.0.0.1:8000/api/v1/user/auth/login/
                                    I got a access token and using the access token i am able to see the profile in postman

                                    - However, while testing from postman for login , i still same issue Unauthorized: /api/v1/user/auth/login/

                                - Browser works but Postman fails = CSRF protection issue. Django enables CSRF by default for POST requests. Browser sends CSRF cookies automatically, Postman doesn't.

                                    - QUICK POSTMAN FIXES:

                                        - disable CSRF for API endpoints:

                                            # Add to views.py
                                            from django.views.decorators.csrf import csrf_exempt
                                            from django.utils.decorators import method_decorator

                                            @method_decorator(csrf_exempt, name='dispatch')
                                            class LoginView(APIView):
                                                # your existing code

                                        - Please follow Login auth_documentation.md

                        - Implement Custom Email Backend and it's neccessary for both Admin and Postman level Login:
                                - Please follow Login auth_documentation.md
                                You want: Login with email
                                Django wants: Login with USERNAME_FIELD
                                Custom Backend: "I'll pretend email is username" ✅

                                Without it: Your entire auth system = BROKEN
                                With it: Email login works everywhere (API, forms, admin)


                    - OBSERVATION : Django Permissions Issue: Why Users See Everything-----------

                        - Implement Single Source of Truth Permission System ----------------------------

                        - Please following Single-Source-Access-Permission.md

                        - File Structure After Implelentation: Single permissions.py=====
                            - Current set up:
                            userauths/
                            ├── models.py          ✅ Updated (role field)
                            ├── permissions.py     ✅ NEW (Single source of truth ⭐)
                            ├── views.py           ✅ Updated (role permissions)
                            ├── admin.py           ✅ Keep existing
                            ├── auth_backends.py   ✅ Keep existing
                            └── urls.py

                        - OPTIONAL: Separate Files (Scalable) ======

                            userauths/
                            ├── permissions/
                            │   ├── __init__.py
                            │   ├── manager.py     # RolePermissions class only
                            │   └── classes.py     # Permission classes only
                            ├── models.py
                            ├── views.py
                            └── admin.py



                        - Customer User Access Flow (API Endpoints Only):

                            - Here's exactly how customers see "tables/content" using YOUR API endpoints:

                                - Customer Complete Flow (Postman):

                                        1. ✅ LOGIN (Already working)
                                            POST /api/v1/user/auth/login/
                                            {
                                            "email": "user6@gmail.com",
                                            "password": "your_password"
                                            }
                                            Response: {"access": "xxxxx", "user": {"role": "customer"}}

                                        2. ✅ PROFILE (Own data only)
                                            GET /api/v1/user/profile/
                                            Headers: Authorization: Bearer xxxxx
                                            Response: {"id": 14, "email": "user6@gmail.com", "role": "customer"}

                                        3. ❌ USER LIST (Customer can't see - CORRECT!)
                                            GET /api/v1/user/list/
                                            Headers: Authorization: Bearer xxxxx
                                            Response: 403 Forbidden ✅ (Customer role restriction)

                        - Current Permission Status (PERFECT):

                            | Endpoint    | Customer | Developer | Super Admin |
                            | ----------- | -------- | --------- | ----------- |
                            | /profile/   | ✅ Own    | ✅ Own     | ✅ Own       |
                            | /dashboard/ | ✅        | ✅         | ✅           |
                            | /orders/    | ✅ Own    | ✅ Own     | ✅ All       |
                            | /user/list/ | ❌ 403    | ✅         | ✅           |
                            | /admin/     | ❌ Denied | ✅ Staff   | ✅ Full      |

                        - SUMMARY: Customer Sees Tables Via API:

                            Customer NEVER uses /admin/
                            Customer uses: /api/v1/user/dashboard/ → /api/v1/user/orders/
                            Developer uses: /api/v1/user/list/ → /admin/
                            Super Admin: Everything ✅

                            Tables = API endpoints with permission_classes[IsAuthenticated]

                        - Newly added urls endpoints configuration:

                            path('api/v1/user/dashboard/', CustomerDashboard.as_view(), name='dashboard'),
                            path('api/v1/user/orders/', CustomerOrdersView.as_view(), name='orders'),
                            path('api/v1/user/list/', UserListView.as_view(), name='user_list'),  # Developer only

                        - Postman Test Flow for Customer:

                            1. POST /api/v1/user/auth/login/ → Copy access token
                            2. GET /api/v1/user/profile/ → Bearer token → Own profile ✅
                            3. GET /api/v1/user/dashboard/ → Bearer token → Customer dashboard ✅
                            4. GET /api/v1/user/orders/ → Bearer token → Customer orders table ✅
                            5. GET /api/v1/user/list/ → Bearer token → 403 Forbidden ✅ (Can't see other users)


                        - Frontend Example (React/Vue):

                            - Code sample snippet for quick test:

                                - Customer sees this after login
                                const CustomerApp = () => {
                                const [token, setToken] = useState('');
                                const [profile, setProfile] = useState({});

                                // Login → Get token
                                const login = async (email, password) => {
                                    const res = await fetch('/api/v1/user/auth/login/', {
                                    method: 'POST',
                                    headers: {'Content-Type': 'application/json'},
                                    body: JSON.stringify({email, password})
                                    });
                                    const data = await res.json();
                                    setToken(data.access);
                                    localStorage.setToken(data.access);
                                };

                                // Customer dashboard with tables
                                const dashboard = async () => {
                                    const res = await fetch('/api/v1/user/dashboard/', {
                                    headers: {Authorization: `Bearer ${token}`}
                                    });
                                    const data = await res.json();
                                    setProfile(data.profile);
                                    setTables(data.tables);
                                };
                                };


    - LOGOUT API VIEW----------------------------
        - Please follow auth_documentation.md



    - FORGOT PASSWORD | Passord Change API VIEW ----------------------------
        - Please follow auth_documentation.md


    -
    -

> feat/sendgrid-to-google-smtp---------------------------------------

    ** Step1:**

        ## Configured Hardended Google SMTP in `settings.py`:

            - Configured EMAIL_HOST = 'smtp.gmail.com', EMAIL_PORT = 587, EMAIL_USE_TLS = True, EMAIL_USE_SSL = False.

            - Added EMAIL_TIMEOUT = 10 to prevent worker thread hangs during network hiccups.

            - Wired EMAIL_HOST_PASSWORD = get_secret('email_host_password', 'EMAIL_HOST_PASSWORD') to pull securely from Docker secrets in production or .env in development.

            - Removed conflicting Anymail / Brevo configuration and cleaned up INSTALLED_APPS.

        ## Update Docker Compose (`docker-compose.yml`):

            - Removed obsolute `sendgrid_api_key` and retained `email_host_password` secret.

        ## Update Environment Files (`.env & .env.prod`):

            - Added Google SMTP environment variables and updated `EMAIL_HOST_USER` and `DEFAULT_FROM_EMAIL`

        ## Cleaned Dependencies (`requirements.txt`):

            - Removed `django-anymail[brevo]` dependencies


    ** Step2: Add Google 16-Character App Password:

        1. In your Google Account, enable 2-Step Verification and go to Security -> App Passwords.
        2. Create an App Password for BI Insights Backend and copy the 16-character passcode.
        3. For Docker production, place the 16-character passcode in ./secrets/email_host_password.txt.
        4. For local dev, set EMAIL_HOST_PASSWORD=your16charcode in .env.


    ** Step3: Pointing to the actual domain server

        ==================================================

        GENERATED RESET LINK BELOW:

        http://localhost:5173/create-new-password?action=verify-reset&email=sahariazone@gmail.com&otp=748660&uuidb64=MTA1

        ==================================================


        Email sent to sahariazone@gmail.com with link:http://localhost:5173/create-new-password?action=verify-reset&email=sahariazone@gmail.com&otp=748660&uuidb64=MTA1

        - Update Settingss & Environment Files:

            `settings.py`:

                ```
                FRONTEND_URL = os.getenv(
                    'FRONTEND_URL',
                    'https://biinsights.tech' if IS_PRODUCTION else 'http://localhost'
                ).rstrip('/')

                ```

            `.env`:
                : FRONTEND_URL=http://localhost

            `.env.prod`

                : FRONTEND_URL=https://biinsights.tech

        - userauths/views.py/ResetPasswordVerifyEmailView_v2:

            - Replace the hardcoded string with the following approach (Clean Format String)

            ```
            link = f"{settings.FRONTEND_URL}/create-new-password?action=verify-reset&email={user.email}&otp={user.otp}&uuidb64={uuidb64}"

            ```
        - ResetPasswordVerifyEmailView:

            ```
            link = f"{settings.FRONTEND_URL}/create-new-password/?otp={user.otp}&uuidb64={uuidb64}"
            logger.info(f"Password reset link generated and emailed to User: {user}")

            ```


    ### Bug fixes @`auth.jsx`:

        Fixes this:

        ✅ No frontend console.error

        ✅ No backend 401 Unauthorized spam for anonymous users

        ✅ Logged-in users stay logged in after browser refresh

        ✅ No changes to legacy backend refresh/logout behavior

        ✅ No need for an extra hasSession localStorage key


        ** Updated code:

            ```
                } catch (error) {
                    // If the backend cannot rehydrate, keep the previously persisted session if
                    // it exists; otherwise fall back to a clean unauthenticated state.
                    if (error.response?.status === 401) {
                    dispatch({ type: "AUTH_INITIALIZED" });
                    // User isn't logged in yet
                    return;
                    }
                    console.error(error);
                // refreshSession();
                // User not logged in -> Page refresh ->
                const persistedAuth = readPersistedAuth();
                if (persistedAuth) {
                refreshSession();
                } else {
                dispatch({ type: "AUTH_INITIALIZED" });
                dispatch({ type: "STOP_LOADING" });
                }
            }, []);

            ```
        Before:

        ```
            User not logged in
            ↓
            Page refresh
            ↓
            refreshSession() called
            ↓
            No refresh cookie
            ↓
            401 Unauthorized

        ```

        Now:

        ```
        User not logged in
        ↓
        readPersistedAuth() = null
        ↓
        refreshSession() not called
        ↓
        No 401

        ```
        And for a logged-in user:

        ```
        User logged in
        ↓
        Persisted auth exists
        ↓
        Page refresh
        ↓
        refreshSession() called
        ↓
        Cookie exists
        ↓
        Access token renewed
        ↓
        User remains logged in

        ```

    ### Updated template logo `password_reset.html`:

        ```
        <img src="{{ FRONTEND_URL|default:'https://biinsights.tech' }}/logo.png"
        alt="bi-Insights Logo"
        height="38"
        style="height: 38px; display: block;">

        ```

    ### Troubleshooting while deploying the latest changes to prod vps:

        ```
        getting
        Email failed to send to sahariazone@gmail.com: Connection unexpectedly closed
        bi-insights-backend-prod  | Password reset link generated successfully for User: xxxxxx@gmail.com
        bi-insights-backend-prod  | POST /api/v1/user/password-reset/ status=200

        ```
        ** Root cause:
            - Updated the `/secrets/email_host_password.txt` but never update the `.env.prod` file and this why error occured
            - So, after updating the latest spcific changes to `.env.prod` file as it works as expected.
            - Note: command to be use- `nanao secrets/.env.prod` and copy the specific line from the local .env.prod and paste, save, close.

        ** We ran the following diagnostic test inside the container:

            `docker compose --env-file .env.prod exec backend python test_smtp.py sahariazone@gmail.com`

                - This will run directly inside the container and show us:

                    What IP address the container resolves smtp.gmail.com to (IPv4 vs IPv6).
                    If the container can reach port 587.
                    The exact handshake or authentication error.

            - Ensure EMAIL_USE_SSL is set to True (Must be False on 587)

                - On port 587, Gmail expects a plain connection first, then upgrades with STARTTLS. If EMAIL_USE_SSL is True, Django tries to send an SSL handshake immediately, and Gmail instantly closes the connection. Make sure your .env.prod on the VPS has:

                    ```
                    EMAIL_PORT=587
                    EMAIL_USE_TLS=True
                    EMAIL_USE_SSL=False
                    EMAIL_TIMEOUT=20
                    ```

            - Check if your VPS Provider is Blocking Outbound SMTP

                - Almost all cloud VPS providers (DigitalOcean, AWS EC2, Linode, Hetzner, Vultr, Oracle Cloud) block outbound mail ports (25, 465, 587) by default on all new accounts to prevent spam.
                - Run this quick test directly on the vps terminal:

                    ```
                    # Test port 587:
                    curl -v telnet://smtp.gmail.com:587

                    # Test port 465:
                    curl -v telnet://smtp.gmail.com:465

                    ```

                    ✔️ If it connects (you see Connected to smtp.gmail.com and 220 smtp.gmail.com ...): The port is open! The issue was just Port 587 vs 465 SSL.
                    ❌ If it hangs (times out) or says Connection refused / Connection closed: Your VPS provider's firewall is blocking outbound email traffic.
                    Resolution: Open a support ticket with your VPS provider asking: "Please unblock outbound SMTP ports (587 and 465) for transactional emails." They will enable it for your account.

            - Check for IPv6 Glitch on the VPS

                - If your VPS has IPv6 enabled, Linux will try connecting to Gmail's IPv6 address first. If your VPS has no active IPv6 gateway, Gmail drops the connection.

                    ```
                    curl -4 -v telnet://smtp.gmail.com:587
                    ```

    ### Correct Sequence of Commands on VPS to deploy the latest changes

        ```
        # 1. Pull the latest code and templates
        git pull

        # 2. Validate the PRODUCTION compose configuration (must include --env-file .env.prod)
        docker compose --env-file .env.prod config

        # 3. Build and restart backend and frontend together
        docker compose --env-file .env.prod up -d --build backend frontend

        # (Optional) Or rebuild all services including nginx:
        # docker compose --env-file .env.prod up -d --build

        ```

> Fixing Browsable Renderer API Interface in Producton:

    ### Observation regarding (biinsights.tech/api/v1/user/auth/login/):

        - Visiting the endpoint in a browser showed the Django REST Framework Browsable API interface ("Login View V3", docstrings, and headers). When you are ready to harden production settings in Django, you can disable the browsable renderer in production so that direct browser visits return only clean JSON:

            ```
            # In production settings.py:
            REST_FRAMEWORK = {
                'DEFAULT_RENDERER_CLASSES': [
                    'rest_framework.renderers.JSONRenderer',
                ],
            }

            ```

        - We can confirm that

            ✔️ Direct browser visits (GET) get rejected with clean JSON.
            ✔️ Legitimate frontend login submissions (POST from React with credentials) are processed properly.


    -
    -
    -

> feat/security-hardening-upload-screenshots:

    ✔️ Magic-bytes file validation and private-media traversal protection are in place.
    ⚠️ Missing for full hardening: decompression-bomb checks, UUID filename strategy, and stricter backend prompt input controls.

    # HARDENING PATCH IMPLEMENTATION FOCUSED:

        1. UUID-based upload filename callable for all image fields.

        2. Pillow verify + max pixel dimensions + max megapixels in validate_uploaded_image.

        3. Backend prompt constraints (max length, basic normalization, optional suspicious-pattern flagging) for follow-up and generation serializers.

        4. Frontend/backend MIME alignment (remove GIF and image/* mismatch).

    ✅ Point 1 review: SVG/XSS hardening is in place

        - Files updated without breaking core legacy image flow

            `serializer.py => def validate_uploaded_image(uploaded_file):`
            `StoryGeneratorPage.jsx => getUploadValidationError` helper function
            `ReGeneratePromptPage_v3.jsx => getUploadValidationError` helper function

        - Why this preserves legacy bahavior:

            * It does not block the supported image set already in use: JPEG, PNG, WEBP, GIF
            * It blocks SVG by both:
                - filename check
                - content-type/signature check
            * This avoids the common bypass where a file is named something harmless but actually contains SVG/XML payloads



        # Regression Test coverage in `backend/api/Tests.py`:

            `python manage.py test api.tests.UploadSecurityTests`

            - Using Docker Compose:
                - Check first service names for the compose file

                    `docker compose config --services`

                - Rebuild the backend

                    `docker compose build --no-cache backend`

                - Stop the old container

                    `docker compose down`

                - Start the container fresh

                    `dokcker compose up -d`

                - Run just the SVG regression test in Docker

                    `docker compose exec backend python manage.py test api.tests.UploadSecurityTests`

    ✅ Point 2 Add the Pillow validation:

        ## Objective:

            - The safest insertion point is inside `serializer.py`, directly inside `validate_uploaded_image(uploaded_file)`, immediately after the MIME/type checks and before the final `return uploaded_file`.

            - This keeps the current flow intact:

                ✔️ size check
                ✔️ SVG filename rejection
                ✔️ magic-byte + MIME validation
                ✔️ Pillow decode/size validation
                ✔️ return only if all checks pass

        ## Pillow-based image validation section added in the `validate_uploaded_image`


        ## Add corresponding Django settings

            - In `settings.py`, right after `PRIVATE_MEDIA_ALLOWED_MIME_TYPES`, add:

                ```
                PRIVATE_MEDIA_MAX_IMAGE_PIXELS = int(os.getenv("PRIVATE_MEDIA_MAX_IMAGE_PIXELS", "16000000"))
                PRIVATE_MEDIA_MAX_IMAGE_WIDTH = int(os.getenv("PRIVATE_MEDIA_MAX_IMAGE_WIDTH", "4096"))
                PRIVATE_MEDIA_MAX_IMAGE_HEIGHT = int(os.getenv("PRIVATE_MEDIA_MAX_IMAGE_HEIGHT", "4096"))

                ```

            - This is the right place because it is the final gate before the upload is accepted. It avoids:

                ✔️ oversized files
                ✔️ malformed files
                ✔️ spoofed SVG names
                ✔️ decompression bombs / absured dimensions
                ✔️ hidden oversized images that pass magic-byte checks

        ## Regression Test:

            ✔️ rejects images above the megapixel cap
            ✔️ rejects images above the configured width/height cap

                ```
                class UploadSecurityTests(TestCase):
                def test_rejects_svg_extension_even_when_bytes_look_like_png(self):
                    ...

                ```

            # To run it in Docker:

                `docker compose exec backend python manage.py test api.tests.UploadSecurityTests`

                To run single test-----

                    `docker compose exec backend python manage.py test api.tests.UploadSecurityTests.test_rejects_images_that_exceed_max_pixels`
                    `docker compose exec backend python manage.py test api.tests.UploadSecurityTests.test_rejects_images_that_exceed_max_dimensions`


    ✅ Point 3: Backend prompt constraints

        ## The cleanest place is in `serializer.py`, right after `validate_uploaded_image()` and before the serializer classes that accept user text

        ## This provides reusable rule for:

            ✔️ prompt length
            ✔️ whitespace normalization
            ✔️ suspicious HTML/script payload detection
            ✔️ consistent validation access story generation and follow-up flows

        ## Why this validation invoke is correct
            - This belongs in `serializer.py` because the backend already centralizes:

                ✔️ upload validation
                ✔️ request normalization
                ✔️ schema enforcement

            - By validation here:

                ✔️✔️ the request fails before it reaches model logic
                ✔️✔️ the same rule applies to all prompt-bearing endpoint
                ✔️✔️ we avoid repeated as hoc checks in views.


        ## Steps:

            1) Add the shared prompt validator
                - Insert `normalize_prompt_text(value, *, field_name="prompt", max_length=2000)` under `validate_upload_image() in `serialize.py`

                ✔️ This keeps the logic centralized and easy to reuse


            2) Attach it to the actual prompt fields

                - Add the validation method inside the the following serializers:

                    ✔️ @StoryGenerationSerializer - this is the main story-generation input.

                        ```
                        def validate_prompt(self, value):
                            return normalized_prompt_text(value, field_name="prompt", max_length=2000)

                        ```

                    ✔️ @FollowUpQuestionSerializer - For follow-up questions

                        ```
                        def validate_follow_up_question(self, value):
                            return normalized_prompt_text(value, field_name="follow_up_question", max_length=500)

                        ```

                    ✔️ @FollowUpGenerateSerializer - For Follow-up generation payloads:

                        ```
                        def validate_follow_up_question(self, value):
                            return normalized_prompt_text(value, field_name="follow_up_question", max_length=500)

                        ```


                    ✔️ @RegenerateContextSerializer - For this one also accepts a prompt that needs to be validated

                        ```
                        def validate_prompt(self, value):
                            return normalized_prompt_text(value, field_name="prompt", max_length=2000)

                        ```


            3) Optional upgrade

                - To keep a stricter second stage later, add:

                    `MAX_PROMPT_CHARS` to `settings.py`
                    USE `getatt(settings, "MAX_PROMPT_CHARS", 2000) inside the helper

                    Example:

                        # in backend/backend/settings.py

                            `MAX_PROMPT_CHARS = int(os.getenv("MAX_PROMPT_CHARS", "2000"))`
                            `MAX_FOLLOWUP_QUESTION_CHARS = int(os.getenv("MAX_FOLLOWUP_QUESTION_CHARS", "500"))`

                            The the helper becomes:

                                `max_length = getattr(settings, "MAX_PROMPT_CHARS", 2000)


            4) Pillow-focused Regression Testing under `UploadSecurityTests:

                # This new coverage now checks:
                    ✔️ valid image exactly at the configured width/height and megapxel boundary is accepted
                    ✔️ image above the megapixel limit is rejected
                    ✔️ image above the max width is rejected
                    ✔️ image above the max height is rejected
                    ✔️ corrupted PNG bytes that still look like PNG by signature are rejected
                    ✔️ the existing spoofed SVG filename regression remains in place
                    ✔️ Also added a small helper in that same test class to generate uploaded images consistently, and the boundary/overflow checks use `override_settings` so the tests stay small and fast instead of building huge images.

                `docker compose exec backend python manage.py test api.tests.UploadSecurityTests`



    ✅ Point 3: Frontend/backend MIME alignment (remove GIF and image/* mismatch)

        ## Updated only the two upload pages that still drift from the backend policy:

            ✔️ remove GIF from the shared allowlist,
            ✔️ change the browser accept filter to explicit MIME types,
            ✔️ and fix the user-facing messages so they no longer promise GIF support.

        ## Updated `StoryGeneratorPage.jsx`

            ✔️ The MIME policy is now aligned in the active upload surfaces.

        ## Updated `StoryGeneratorPage.jsx` and `ReGeneratorPromptPage_v3.jsx`

            ✔️ to remove GIF from the frontend allowlist, replace accept="image/*" with an explicit image/jpeg,image/png,image/webp filter, and fix the validation messages so they no longer advertise GIF support.

            ✔️ The backend was already aligned in `settings.py` with `PRIVATE_MEDIA_ALLOWED_MIME_TYPES = image/jpeg,image/png,image/webp`, so no backend MIME change was needed.

> feat/security-stronger-server-side image-validation-Profile-Picture #202

    ## Stronger server-side image validation and less predictable stored filenames

        # Current Set up: Secure enough for controlled deployment, bu not production-grade yet

            - Private media is not publicly exposed via Django static service in urls.py:29
            - Avatar access now goes through authenticated protected-media flow in views.py:3643
            - The frontend no longer depends on unauthenticated img requests for protected media in Profile.jsx
            - Tokens are not being persisted in localStorage in auth.jsx:13, which is better than many SPA implementations

        Make these hardening pass:

        1. Add Pillow validation for real image decode and dimension caps.
        2. Randomize avatar filenames/storage paths.
        3. Clean up the private-media authorization branch into a more explicit policy.


    ## Implemented the first hardening pass without changing the profile response shape or frontend contract.

        ✔️ Changes made:

            # Stronger server-side image validation in `views.py`

                ✔️ The profile upload endpoint now reuses existing shared Pillow-based validator from the API layer instead of checking file headers, that adds:

                    * size enforcement from settings
                    * SVG rejection
                    * real image decode verification
                    * pixel count limit
                    * width and height limit

                ✔️ Less predictable stored filenames in `backend/userauths/models.py`

                    * New profile avatars now save through a randomized `upload_to` function using a UUID-based filename under `user_folder/`. Existing code that reads `profile.image.url` or `profile.image.name` still works the same

                ✔️ Migration added in `0008_alter_profile_image.py`

                    * This keeps Django model state aligned with the new randomized upload path


    ## Configure the codes changes

        * If containers are already running from the backend folder use:

            `docker compose exec backend python manage.py migrate`

        * Rebuild the backend:

            `docker compose build --no-cache backen`


    ## Add safe old-avater cleanup with default-image protection and post-commit deletion

        ✔️ Added:

            * Safe deletion helper in views.py that skips empty names and skips default_user.jpg.
            * Previous avatar filename capture before assigning a new upload in views.py.
            * Post-commit cleanup using transaction.on_commit in views.py, so deletion happens only after a successful DB save.
            *Storage-aware delete via default_storage in views.py, which is compatible with your current storage backend.


    ##

> feat/generate-story-or-follow-up-with-real-time-data-comparison

    ## All planning artifacts are documented @backend/_implementation_docs:

        📑 Master Architectural Plan:
            ✔️ real_time_data_comparison_plan.md

        🔬 Phase 2 Specification (Analytics & Intent Router):
            ✔️ phase_2_analytical_comparison_spec.md

        🎨 Phase 4 Specification (Frontend Financial Cockpit UI):
            ✔️ phase_4_frontend_cockpit_spec.md


    ## Key Highlights & How It Addresses the Problem Statments as per the screenshots

        1. Eliminating the Screenshot 1 Limitation

            ⚠️ The Problem: User Prompt "Why Silver is up today compared to yesterday trading" caused the model to say:

                ```
                 "While the chart clearly shows that the stock is up by 3.00% today, the specific underlying reasons why it has risen (...) are not discernible from the provided image".

                ```
            ✔️ The Fix: We introduce a Hybrid Grounding Engine (backend/api/services/grounding_service.py):

                * Employes Gemini Search Grounding `(google.genai SDK with tools=[{"google_search": {}}])` specifically targeting trusted financial portals (Groww, Agel One, Moneycontrol, Yahoo Finance).

                * Conbines this with Yahoo Finance API and financial RSS feeds plus a `15-minute session cache` for instant lookups and redundency.

                * Injects real-time newes headings, publication dates, and macroeconomic catalysts into `context_builder.py`.


        2. Delivering Screenshot 2's Power with your own Custom UI

            ©️ Rather than a generic Google Gemini clone, we desinged the Dual-Perspective Financial Cockpit:

                A) Top Strip — Session Delta Matrix:

                    ```
                    $$\text{Yesterday Close (₹207.35)} \longrightarrow \text{Open Gap (+1.34%)} \longrightarrow \text{Intraday Range} \longrightarrow \text{Current Price (₹213.57, +3.00%)}$$ Along with a volume conviction meter (e.g. 1.45x 10-day avg volume · High Conviction).

                    ```

                B) Left Colume — Casual Synthesis & Macro Drivers:

                    * Executive Answer: 1-2 sentence direct explanation of the move

                    * Macro Breakdown: Bulleted drivers (geopolitical safe-heaven demand, supply chain strains, domestic Indian ETF premiums).

                    * Chart Technical Reconciler: Reconciling the news chart price action (e.g., how the news triggered the gap-up at open).

                C) Right Column — Interactive Source Reader:

                    * Interactive cards showing articles from Groww, Angel One, Moneycontrol, and Yahoo Finance.

                    * Hovering over any source card highlights the corresponding bullet point in the narrative.

                D) Bottom Bar — Proactive Exploration Chips:

                    * One-click chips (e.g., [Check MCX Spot Futures], [Compare with GOLDBEES], [Examine Volume Anomaly]).

    ## Projected Phased Implmentation Roadmap

        | Step      | Scope                         | Key Deliverables                                           |
        | --------- | ----------------------------- | ---------------------------------------------------------- |
        | Step 1    | Backend Groundging & Routing  | Implement `grounding_service.py` & add `catalyst_comparison` intent to `intent_router.py` |
        | Step 2    | Analytical Comparison Engine  | Implement `comparison_service.py` (calculating gap % momentum, volume conviction) & update `context_builder.py` |
        | Step 3    | Prompt Synthesis & API Contracts  | Update `utils.py` with dual-track financial prompt and structured JSON serializers    |
        | Step 4    | Frontend Financial Cockpit UI | Build `FinancialCockpit.jsx` with the Delta Matrix strip, Casual Synthesis, Source Radar, and Action Chips    |
        | Steo 5    | Testing & Validation          | Unit tests with mocked search and end-to-end testing with the `SILVERBEES` sample |


    ## Two more most essential lyers to be integrated:

        1. Data Source Abstraction & Caching Layer

            🔑 To eliminate vendor lock-in, decouple providers, and maintain sub-second response times, we introduce a pluggable provider contract backend by a multi-tier cache:

                ```
                    [Intent Router] ➔ [Data Source Orchestrator]
                                             │
                            ┌────────────────┴────────────────┐
                            ▼                                 ▼
                    [L1 In-Memory / LRU]              [L2 Redis Cache (SWR + Circuit Breaker)]
                    • Current turn / thread           • News TTL: 15–30 mins
                                                        • Quote TTL: 60s
                                                            │ (Cache Miss / Stale)
                                                            ▼
                                            ┌─────────────────────────────────┐
                                            │   BaseFinancialDataProvider     │
                                            ├─────────────────────────────────┤
                                            │ • GeminiSearchGroundingAdapter  │
                                            │ • YahooFinanceAdapter           │
                                            │ • FinancialRssAdapter(Groww etc)│
                                            │ • MockProvider (Unit Testing)   │
                                            └─────────────────────────────────┘

                ```

            ** Key Highlights:

                A) `BaseFinancialDataProvider` Contract `(backend/api/services/providers/base.py)`:

                    ✔️ Standardizes `fetch_catalyst_news(symbol, query, target_publishers)` and `is_healthy()` across all data sources.
                    ✔️ Enables swapping or adding new providers (e.g., Zerodha Kite, AlphaVantage, direct NSE/BSE srappers) without changing pipeline code.

                B) Strategy & Fallback Orchastrator:

                    ✔️ Primary: Gemini Search Grounding targeted at India Financial domains (Grow, Angel One, Moneycontrol, Yahoo Finance)
                    ✔️ Fallback 1: Yahoo Finance ticker news & RSS feeds.
                    ✔️ Fallback 2: Graceful degradation to pure quantitative delta matrix if all external news APIs time out.

                C) Multi-Tier Caching & Reliability:

                    ✔️ Stale-While-Revalidate (SWR): Returns slightly stale cached news (< 200ms UI render) while triggering an asynchronous background refresh.
                    ✔️ Circuit Breaker: Automatically trips after 3 consecutive search API timeout, rerouting to the cached/RSS fallback for 120s to protect user responsiveness.


        2. Observability & AI Evaluation Layer

            🔭 Financial reasoning requires strict factual accuracy and zero hallucination. This layer operates in real-time during generation and offline as a quality regression test suite:

                ```
                    [Prompt Engine Output]
                            │
                            ▼
                    ┌────────────────────────────────────────────────────────┐
                    │             Real-Time Evaluation Guardrails            │
                    ├────────────────────────────────────────────────────────┤
                    │ 1. Deterministic Numeric Reconciler                    │
                    │    • Regex extracts all ₹ and % figures from narrative │
                    │    • Asserts 100% match with live comparison matrix    │
                    │    • Auto-corrects or flags discrepancies              │
                    ├────────────────────────────────────────────────────────┤
                    │ 2. Citation Faithfulness & Grounding Scorer            │
                    │    • Verifies claims tagged with [Source] against the  │
                    │      article's text snippet (Faithfulness Score ≥ 0.85)│
                    ├────────────────────────────────────────────────────────┤
                    │ 3. Compliance & Disclaimer Guardrail                   │
                    │    • Injects standard statutory informational notices  │
                    │    • Strictly prohibits unsolicited Buy/Sell commands  │
                    └────────────────────────────────────────────────────────┘
                            │
                            ▼
                    [Telemetry Tracing] ➔ Latency breakdown (OCR vs Search vs LLM TTFT) + Token/Cost Accounting


                ```

            ** Key Highlights:

                A) Deterministic Numeric Reconciler `(numeric_reconciler.py)`:

                    ✔️ Eliminate LLM math/sign hallucination (e.g., inveting $+3.00%$ to $-3.00%$, or misqouting the previous close of ₹207.35).

                B) End-to-End Tracing & Telemetry `(telemetry.py)`:

                    ✔️ Records `trace_id`, pipeline latency breakdown `(ocr_ms, grounding_ms, llm_time_to_first_token_ms)`, token economics against `MONTHLY_TOKEN_LIMIT`, and cache hit rates.

                C) Golden Evaluation Benchmark `(eval_suite)`:

                    ✔️ Automated test suite covering the `SILVEBESS` test case (geopolitical save-heaven rally), earnings gap-downs, commoditiy spikes, and low-volume drift days.

                    ✔️ Assets `Casual Explantion Rate $\ge 98%$` (ensuring the model never apologizes for missing reasons when news exists) and `Numeric Accuracy Rate $= 100%$.



    ## Phase 4 (Frontend Financial Cockpit UI & Components)

        🔑 Highlights of the Phase 4 UI Specification:

            1) Structured Layout (Not a Google Clone):

                * Top Strip (Session Delta Matrix): Clear visual price progression: $$\text{Yesterday Close (₹207.35)} \longrightarrow \text{Opening Gap (+1.34%)} \longrightarrow \text{Intraday Run} \longrightarrow \text{Live Price (₹213.57, +3.00%) }$$ with an integrated day-range slider and volume conviction meter (1.45x Avg Volume · Strong Conviction).

                * Left Column (Causal Synthesis): Executive verdict, expandable macro drivers (safe-haven demand, supply chain strains, ETF premium inflows), and chart technical verification.

                * Right Column (Source Radar): Verified article cards from Groww, Angel One, Moneycontrol, and Yahoo Finance with domain badges and publish timestamps.

            2) Bi-Directional Hover Linking:

                * Hovering over any source card in the Source Radar subtly highlights the corresponding macro driver sentence on the left with an emerald glow.

                * Hovering over a citation pill inside the text highlights and elevates the corresponding source card on the right.

            3) One-Click Proactive Exploration Chips:

                * Contextual triggers at the bottom (e.g. [Check MCX Spot Futures], [Compare with GOLDBEES], [Examine Volume Anomalies]) that automatically dispatch the follow-up prompt on click without retyping.

            4) Institutional Dark-Mode Aesthetics:

                * Tabular monospace font numbers (tabular-nums) to prevent layout jitter.

                * Slate-900 surface styling, emerald/crimson financial color tokens, and clean responsive collapse for tablets and mobile devices.


    ## Expanded `HYBRID_KEYWORDS` @intent_router.py` that explain the sequence of events not Extract numbers

        # Current set limitation when we ask with the following question:

            ```
                query 1: What happened after the initial decline from the opening price?
                Response from One Day RIL Chart:
                    {
                        Based on RETAINED IMAGE #1, which shows the intra-day performance of Reliance shares on October 16, 2023, up to 10:49 AM IST:
                        The stock opened at 1,215.00 INR, which was the same as its previous close.
                        It reached an intra-day high of 1,215.00 INR and an intra-day low of 1,193.00 INR.
                        As of 10:49 AM IST, the share price was 1,208.30 INR.
                        This represents a decline of 0.55% or 6.70 INR for the trading session so far.
                    }


                query 2: What changed in Reliance shares during today's trading session?
                Follow up Response:
                    {
                        Based on RETAINED IMAGE #1, after the initial decline from the opening price of 1,215.00 INR:
                        The share price dropped to its intra-day low of 1,193.00 INR.
                        Following this low, the price recovered significantly, trending upwards to reach a high point near 1,212.00 INR.
                        As of 10:49 AM IST, the price was 1,208.30 INR, having pulled back slightly from its recovery peak but still well above its intra-day low.
                    }

            ```

            * In the query 1 -> The answer is descriptive, not truely `hybrid analysis`.

                - The response complies "what numbers are visible in the chart?" not "How did the stock behave over time?"

            * A good `HYBRID` answer should look like for the query 1 would be something like this:

                ```
                    Reliance opened at ₹1,215 and experienced a sharp early decline, falling to an intraday low of ₹1,193. Following this sell-off, buying interest emerged and the stock rebounded above ₹1,210. Although some of the recovery was later given back, the share price remained well above its session low at ₹1,208.30. This suggests an early bearish phase followed by a partial recovery during the morning session.
                ```

                ✔️ The hybrid version explains the sequence of events:

                    | Descriptive           | Hybrid Analysis                                       |
                    |-----------------------|-------------------------------------------------------|
                    | Open ₹1,215           | Started at ₹1,215 then decline sharply                |
                    | Low ₹1,193            | Sellers pushed price to ₹1,193                        |
                    | Current ₹1,208        | Buyers stepped in and caused a rebound                |
                    | Down 0.55%            | Partial recovery but still negative for the session   |


            * Better `HYBRID` Question for Screenshot Analysis

                ❌ Instead of: "What happened to Reliance shares after Q2 results?"
                ✔️ What happened after the stock reached its intraday low?
                ✔️ Describe how the stock moved since market open.
                ✔️ What trend emerged after the early sell-off?
                ✔️ How did the stock behave after the initial decline?
                ✔️ What changed in price action after buyers entered the market?
                ✔️ What changed in price action after buyers entered the market?
                ✔️ Explain the sequence of price movements visible in the chart.

        # Extended `hybrid_keywords` to get better results that are oriented towards `visible chart events`:

            ```
            HYBRID_KEYWORDS = {"after", "since", "change", "moved", "trend after", "what happened", "price action", "trend after", "recovery", "rebound", "bounce", "reversal", "pullback", "selloff", "sell-off", "momentum", "since open", "after low", "after high"}

            ```

            * By extending this AI is encouraged to generate:

                ```
                Cause/Effect
                ↓
                Timeline
                ↓
                Interpretation
                ```

            🧪 Testing expanded hybrid keywords:

                ```
                    prompt: "Describe how the stock moved since market open"

                    response: {

                        The stock opened at 1,215.00 INR (image 1) and immediately dropped to its daily low of 1,193.00 INR (image 3). Following this decline, it recovered significantly, peaking above 1,210.00 INR before 11:00 am, then fluctuated between approximately 1,205.00 and 1,210.00 INR (image 3). As of the last visible data point around 11:37 am, the stock is trading at 1,209.20 INR, down 0.48% or -5.80 today from its open and previous close (image 1).
                    }

                ```

                🔭 Observation: Significanlty better

                    ❌ Previous generated answer was simply just `data extraction`
                    ✔️ New answer now describes a `timeline` that:

                        ✅ Uses sequence words:

                            "immediately dropped"
                            "following this decline"
                            "recovered significantly"
                            "then fluctuated"
                        ✅ Explains the movement over time rather than listing values
                        ✅ Gives context to the low and recovery


                ## Improve slightly analytical with below response that converts --> `Timeline` to `Timeline + Interpretation`:

                    ✔️ Better:

                        ```
                        Following the early sell-off, buying interest emerged and the stock recovered significantly, climbing back above ₹1,210 before entering a period of sideways movement.
                        ```
                        or

                        ```
                        The stock experienced an initial bearish phase, followed by a strong rebound from its intraday low. Despite the recovery, it remained slightly below its opening price and previous close.
                        ```


    ## Phase 1 Implementation: Data Source Abstraction & Caching Layer

        # Phase 1 has built out cleanly under `backend/api/services/providers/

            1) Standard Provider Context (`base.py`)

                * GroundArticle: Normalized dataclass capturing `source_id`, `publisher`, `title`, `url`, `published_at`, `snippet`, and `relevance_score`.

                    ✔️ This is essentally a lightweight DTO (Data Transfer Object) for parsing article data around and serializing it with `as_dict()`

                    ✔️ The object will look like:

                        ```
                        GroundedArticle(
                            source_id=1,
                            publisher='Moneycontrol',
                            title='Nifty rises 2%',
                            url='https://example.com/nifty',
                            published_at='2026-10-17T10:30:00Z',
                            snippet='Markets rallied today.',
                            relevance_score=1.0
                        )
                        ```


                * `detect_publisher_from_url`: Domain parsing utility tailored for Indian and Global financial portals (GROW, Angel One, Moneycontrol, Yahoo Finance, Economics Times, LiveMint, Reuters, Trading Economics).

                * BaseFinancialProvider: Abstract base class requiring `get_provider_name()`, `fetch_catalyst_naws()`, and `is_healthy()`


            2) Specialized Provider Adaptors

                ** GeminiSearchGroundProvider:

                    ✓ Uses Google GenAI SDK `(google.genai)` with `tools=[{"google_search"}: {}}]`
                    ✓ Generates targeted financial queries scoped to `grow.in`, `angelone.in`, `moneycontrol.com`, `finance.yahoo.com`
                    ✓ Safely parses `grounding_metadata.grounding_chunks` into normalized `GroundedArticle` instances.

                ** YahooFinanceProvider:

                    ✓ Uses `yfinance.Ticker.news` as a fast, `zero-search-token` fallback.
                    ✓ Formats Unix timestamps into human-friendly relative times (e.g., 2h ago)

                ** MockFinancialDataProvider:

                    ✓ In-memory deterministic mock provider with pre-loaded fixtures for testing `SILVERBEES` and equity scenarios.


            3) Orchastrator, Multi-Tier Caching & Circuit Breaker `(orchastrator.py)`

                ** Multi-Tier Cache:

                    ✓ L1 Cache: In-memory dictionary with sub-milisecond lookups for repeated queries within the same request/turn.

                    ✓ L2 Cache: Distributed Django/Redis cache with 15-minute TTL `(DEFAULT_NEWS_TTL_SECONDS = 900)

                ** Stale-While-Revalidate (SWR): Services cached within the 10-minute grace window to keep UI response times under 50ms while scheduling background refresh.

                ** CircuitBreaker:

                    ✓ Transitions: CLOSED $\rightarrow$ OPEN $\rightarrow$ HALF_OPEN.

                    ✓ Protects against hammering failing upstream endpoints (trips after 3 consecutive errors; 120s cooldown)

                ** Fallback Chain: $$\text{L1 / L2 Cache} \longrightarrow \text{Gemini Search Grounding} \longrightarrow \text{Yahoo Finance} \longrightarrow \text{Financial RSS} \longrightarrow \text{Graceful Empty List}$$


                ** Global Accessor: `get_default_orchastrator()` singleton ready for integration


            4) Comprehensive Unit Test Suite

                * `test_providers.py`: Tests publisher detection, article serialization, Yahoo Finance news extraction, Gemini grounding chunks parsing, and RSS XML parsing.

                * `test_orchastrator.py`: Tests L1/L2 cahe hits, force-refresh bypass, fallback execution upon primary provider failure, curcuit breaker trips, half-open recovery, and graceful degradation.


                `docker compose exec backend python manage.py test api.services.tests.test_providers --verbosity 2`

                `docker compose exec backend python manage.py test api.services.tests.test_orchastrator --verbosity 2`



                ## Single Test:

                    `docker compose exec backend python manage.py test api.services.tests.test_orchastrator.CircuitBreakerTest.test_circuit_breaker_transitions -v 2`

                    `docker compose exec backend python manage.py test api.services.tests.test_orchastrator.DataOrchestratorTest.test_force_refresh_bypasses_cache -v 2`

                    `docker compose exec backend python manage.py test api.services.tests.test_orchastrator.DataOrchestratorTest.test_fallback_chain_when_primary_fails -v 2`

                    `docker compose exec backend python manage.py test api.services.tests.test_orchastrator.DataOrchestratorTest.test_circuit_breaker_trips_and_skips_failing_provider -v 2`

    ## Phase 2: Analytical Comparison Engine & Intent Router Upgrade

        # Objective:
            - Upgrade `intent_router.py` with the catalyst_comparison intent.

            - Implement comparison_service.py to calculate the mathematical deltas (Overnight Gap %, Intraday Run %, Volume Conviction, and ETF Premium/Discount).

            - Update context_builder.py to unify the comparison matrix and grounded news with OCR snapshots.

        # What Was Created & Enhanced:

            1. Root Cause Resolution in `Intent Router (intent_router.py)`

                ⚠️ The Root Cause: In the previous code, the user prompt "why silver is up today compared to uesterday trading" didn't match any `HYBRID_KEYWORD` (after, since, etc.) or `ENRICHED_KEYWORDS` (price, stock, etc), casuing to fall through `image_only` with 0.7 confidence.

                ✔️✔️ The Upgrade:

                    * Added the `catalyst_comparison` intent to `VALID_MODES`.
                    * Added `CAUSAL_KEYWORDS` (why is, why it is, what caused, reason for, previous trading vs previous close, day over day, etc.) and `INTENT_KEYWORDS` (form open, since open, gap up, intraday run, etc.)
                    * When a users asks `Why Silver is up today compared to yesterday trading", it now resolves to:

                        ```
                            {
                                "intent": "catalyst_comparison",
                                "source": "keyword",
                                "confidence": 0.95,
                                "causal_goal": "EXPLANATORY_CATALYST",
                                "comparison_scope": "DAY_OVER_DAY",
                                "requires_grounding": true,
                                "requires_delta_matrix": true
                            }

                        ```

                    * Preserved 100% backward compatibility for existing image_only, enriched, and hybrid routers.


            2. Comparison Analysis Service (`comparison_service.py`)

                ✔️✔️ Deterministic Financial Mathematics: Eliminates LLM calculation hallucinations by computing exact numbers:

                    * Overnight Session Gap:

                        ```
                            $$\Delta_{\text{gap}} = P_{\text{open}} - P_{\text{prev}} = 210.13 - 207.35 = \mathbf{+2.78 \ (+1.34%) \longrightarrow \text{GAP_UP}}$$

                        ```


                    * Total Day Next Change:

                        ```
                            $$\Delta_{\text{intraday}} = P_{\text{current}} - P_{\text{open}} = 213.57 - 210.13 = \mathbf{+3.44 \ (+1.64%) }$$

                        ```

                    * Day Range Position:

                        ```
                            $$\text{Ratio} = \frac{213.57 - 210.13}{214.08 - 210.13} = \mathbf{0.87 \longrightarrow \text{NEAR_DAY_HIGH}}$$

                        ```

                    * Institutional Volume Conviction:

                        ```
                            $$\text{Ratio} = \frac{\text{Volume}}{\text{Avg Volume}} = \mathbf{1.45 \longrightarrow \text{STRONG CONVICTION}}$$

                        ```

                    * Asset Classification:

                        ```
                            (detect_asset_class): Detects SILVERBEES / GOLDBEES as COMMODITY_ETF (crucial for domestic premium dynamics) vs EQUITY_INDEX_ETF vs EQUITY.

                        ```

                    * Zero/None Resilence:

                        ```
                            Handles zero previous close, missing open prices, and flat day ranges without raising ZeroDivisionError.

                        ```


            3. Context Builder Upgrade (`context_builder.py`)

                ✔️✔️ Enhanced `build_context` to accept:

                    * `comparison_data: Optional[Dict] = None` (auto-compute from snapshot metrics if not passed)

                    * `grounded_news: Optional[List] = None` (articles from the Phase 1 Orchastrator)

                    * `Intent_data: Optiona[Dict] = None` (intent and casual metadata)


                ✔️✔️ Structured output payload now unifies:

                    ```
                        {
                            "image_context": { ... },
                            "market_context": { ... },
                            "historical_context": { ... },
                            "comparison_context": {
                                "symbol": "SILVERBEES",
                                "asset_class": "COMMODITY_ETF",
                                "previous_close": 207.35,
                                "open_price": 210.13,
                                "current_price": 213.57,
                                "overnight_gap": 2.78,
                                "overnight_gap_pct": 1.34,
                                "gap_type": "GAP_UP",
                                "intraday_momentum": 3.44,
                                "intraday_momentum_pct": 1.64,
                                "total_day_change": 6.22,
                                "total_day_change_pct": 3.00,
                                "range_position": "NEAR_DAY_HIGH",
                                "volume_conviction": "STRONG"
                            },
                            "grounded_news_context": [ ... ],
                            "meta": {
                                "intent": "catalyst_comparison",
                                "causal_goal": "EXPLANATORY_CATALYST",
                                "comparison_scope": "DAY_OVER_DAY",
                                "has_comparison": true,
                                "has_grounded_news": true
                            }
                        }

                    ```


            4. Test Coverage:

                🧪🧪 `test_intent_router.py`:

                    ✔️ Added tests verifying the exact Screenshot 1 prompt, casual inquiries, day-over-day scope, mode overrides, and backward compatibility.

                🧪🧪 `test_comparison_service.py`:

                    ✔️ Tested the exact `SILVERBEES` calculation, gap-down, flat open, volume conviction levels, asset class detection, and zero-resilence edge cases.

                🧪🧪 `test_context_builder.py`:

                    ✔️ Added tests for unified comparison context, auto-computed deltas, and grounded news list integration.

            5. Additional Test Coverage:

                🧪Test cases to be implemented in test_intent_router.py & test_comparison_service.py:
                🧪test_intent_router_detects_catalyst_comparison_from_why_up_query()
                🧪test_intent_router_detects_day_over_day_scope()
                🧪test_comparison_service_calculates_correct_gap_up_and_intraday_run()
                🧪test_comparison_service_identifies_strong_volume_conviction()
                🧪test_comparison_service_handles_etf_commodity_asset_class()
                🧪test_context_builder_assembles_unified_comparison_payload()
                🧪test_graceful_handling_when_previous_close_is_zero_or_none()




    ## Phase 3 (Prompt Synthesis & Observability Guardrails)

        # Projected Steps:

            ✔️ Update `backend/utils.py` with the Dual-Track Financial System Prompt (Executive Verdict, Macro Drivers with [Source] citation tags, Technical Reconciler, and Proactive Chips).

            ✔️ Implement Deterministic Numeric Reconciler & Telemetry Tracing to ensure the generated text matches the verified comparison numbers with zero hallucination.🧪

        # Actual Implementation:

            ** Phase 3 is now fully implemented under:

                `backend/api/services/observability/` and
                `backend/api/services/prompt_engine.py`, with updates wired into `backend/utils.py`.

            1. Real-Time Observalbility & AI Guardrails Layer (`backend/api/services/observability`):

                ✔️✔️ DeterministicNumericReconciler:

                    * Eliminate LLM mathematical hallucination by regex-extracting all percentage (X.XX%) and currency amounts (₹XXX.XX) from the output text.

                    * Cross-verifies extracted numbers against the verified `comparison_context` (previous close, open price, current price, gap %, intraday momentum, day high/low).

                    * Returns an `accuracy_score` (0.0 to 1.0) and flags discrenpencies if the model invents figures (e.g. stating +15.5% when the real move was +3.00%)

                ✔️✔️ CitationFaithFulnessScorer:

                    * Parses citation tags in the test (e.g. [Groww], [Moneycontrol], [Angel One], [Yahoo Finance])

                    * Assets that cited publishers match verified articles presents in `grounded_news_context`

                    * Compute a `faithfulness_score` and flags hallucination or ungrounded sources.

                ✔️✔️ TelemetryCollector:

                    * Tarcks each request with a unique `trace_id`

                    * Records stage latencies (`ocr_ms`, `grounding_ms`, `llm_gen_ms`, `total_ms`)

                    * Accounts for input/output tokens and estimates USD cost based on `TOKEN_COST_PER_1K_USD`

                    * Emits structured audit events (`grounded_story_evaluation`)

            2. Dual-Track Financial Prompt Engine (`prompt_engine.py`)

                ✔️✔️ `build_dual_track_prompt`: Instructs Gemini 2.5 Flash to synthesize real-world catalysts with qunatitative charts metrics:

                    * Executive Summary: Core casual verdict with primary citation

                    * Key Macro Drivers: Bulleted geopolitical, economics, and supply drivers with [Source] tags.

                    * Technical Snapshots: Reconciling how news triggered the opening gap-up and intraday buying volume.

                    * Commodity ETF Nuances: Automatically detects `COMODITY_ETF (SILVERBEES, GOLDBEES)` and instructs the model to explain domestic premiums over global physical spot parity.

                    * Proactive Questions: 2-3 actionable follow-up inquires.

                ✔️✔️ `serialize_cockpit_payload`: Formats the model's output into the exact JSON schema required by the Frontend Cockpit.


            3. Integration into `backend/utils.py`:

                ✔️✔️ `_build_context_block`: Now appends `COMPARISON CONTEXT` (gaps, momentum, volume conviction, asset class) and `REAL-TIME GROUNDED NEWS & CATALYSTS` into the LLM context

                ✔️✔️ Root cause of Screenshot 1 fixed: `build_financial_system_prompt()` explicitly told Gemini "You cannot fetch live market/external API data... state limitation". Updated `get_follow_up_answer_with_visual_context()` to detect catalyst_comparison intent, fetch grounded news from the DataOrchestrator, compute day-over-day metrics via `compute_day_over_day_comparison()`, run observability guardrails, and attach the Financial Cockpitpayload.

                ✔️✔️ In `verify_captcha_token()`, added a test bypass (X-Captcha-Token: dev-test-token) when DEBUG=True so you do not have to solve image captchas repeatedly while testing in Postman.

                ✔️✔️ `generate_story_enriched`:

                    * Automatically switches to `build_dual_track_prompt` when `intent == "catalyst_comparison".

                    * Runs the `DeterministicNumericReconciler` and `CitationFaithFulnessScorer` on the generated response

                    * Populated `metadata["guardrails"] and `metadata["comparison_matrix"]

            4. Integration into `backend/views.py`:

                ✔️✔️ In `GenerateFollowUpView`, unpacked `cockpit_data` into the response payload so Postman and the UI receive `comparison_matrix`, `grounded_sources`, `macro_drivers`, and `guardrail` while maintaining 100% backward compatibility.

                ✔️✔️ In `GeneratedStory_v2`, add the `elif intent == "catalyst_comparison"` branch for initial story generation.



            5. Test Suits Added

                🧪 `test_numeric_reconciler.py`: Exact matching tests, hallucination percentage detection, and fabricated price checks.
                🧪 `test_faithfulness_scorer.py`: Valid citation matches, hallucinated source penalties, and empty context
                handling.

                    Command:
                        `docker compose exec backend python manage.py test api.services.tests.test_faithfulness_scorer.FaithfulnessScorerTest.test_evaluate_valid_matching_citations -v 2`

                            Result:

                            ```
                            {'event': 'citation_faithfulness_evaluated', 'faithfulness_score': 1.0, 'citations_count': 3, 'valid_citations_count': 3, 'unmatched_publishers': []}
                            ```

                        `docker compose exec backend python manage.py test api.services.tests.test_faithfulness_scorer.FaithfulnessScorerTest.test_evaluate_detects_unmatched_hallucinated_citations -v 2`

                            Result:

                            ```
                            {'event': 'citation_faithfulness_evaluated', 'faithfulness_score': 0.5, 'citations_count': 2, 'valid_citations_count': 1, 'unmatched_publishers': ['FakeNewsPortal']}
                            ```

                            `docker compose exec backend python manage.py test api.services.tests.test_faithfulness_scorer.FaithfulnessScorerTest.test_evaluate_empty_sources_with_citations_deducts_score -v 2`

                            Result: Empty Source

                            `docker compose exec backend python manage.py test api.services.tests.test_faithfulness_scorer.FaithfulnessScorerTest.test_evaluate_empty_text -v 2`

                            Result: Empty Text



                🧪 `test_prompt_engine.py`: Prompt generation with ETF guidance, mock client execution, and Cockpit serialization

                    Command:
                        `docker compose exec backend python manage.py test api.services.tests.test_prompt_engine.PromptEngineTest.test_build_comparison_context_block --verbosity 2`


                    Command:
                        `docker compose exec backend python manage.py test api.services.tests.test_prompt_engine.PromptEngineTest.test_build_dual_track_prompt_contains_etf_and_rules --verbosity 2`

                    Command:
                        `docker compose exec backend python manage.py test api.services.tests.test_prompt_engine.PromptEngineTest.test_generate_and_reconcile_with_mock_client --verbosity 2`

                        Result:

                        ```
                         {'event': 'numeric_reconciliation_complete', 'is_reconciled': True, 'accuracy_score': 1.0, 'numbers_checked': 4, 'discrepancies_found': 0}

                        {'event': 'citation_faithfulness_evaluated', 'faithfulness_score': 1.0, 'citations_count': 3, 'valid_citations_count': 3, 'unmatched_publishers': []}
                        ```



                🧪 `test_telemetry.py`: Trace lifecycle, latency breakdown, and token cost calculations.

                    Command:
                        `docker compose exec backend python manage.py test api.services.tests.test_telemetry --verbosity 2`
                        Result:

                        ```
                        {'event': 'grounded_story_evaluation', 'trace_id': 'tr_f28f66e7', 'symbol': 'SILVERBEES', 'intent': 'catalyst_comparison', 'cache_status': 'L2_HIT', 'latencies': {'ocr_ms': 120.5, 'grounding_ms': 350.2, 'llm_gen_ms': 850.0, 'total_ms': 0.05}, 'token_usage': {'prompt_tokens': 500, 'output_tokens': 200, 'total_tokens': 700}, 'estimated_cost_usd': 0.00105, 'eval_scores': {'numeric_accuracy': 1.0, 'citation_faithfulness': 0.95}}

                        ```

                        `docker compose exec backend python manage.py test api.services.tests.test_numeric_reconciler --verbosity 2`
                        `docker compose exec backend python manage.py test api.services.tests.test_numeric_reconciler.NumericReconcilerTest.test_reconcile_exact_matching_numbers -v 2`
                            Result:

                            ```
                            {'event': 'numeric_reconciliation_complete', 'is_reconciled': True, 'accuracy_score': 1.0, 'numbers_checked': 6, 'discrepancies_found': 0}
                            ```

                        `docker compose exec backend python manage.py test api.services.tests.test_numeric_reconciler.NumericReconcilerTest.test_reconcile_detects_hallucinated_percentage -v 2`

                            Result:

                            ```
                            {'event': 'numeric_reconciliation_complete', 'is_reconciled': False, 'accuracy_score': 0.85, 'numbers_checked': 3, 'discrepancies_found': 1}

                            ```

                        `docker compose exec backend python manage.py test api.services.tests.test_numeric_reconciler.NumericReconcilerTest.test_reconcile_detects_fabricated_currency_amount -v 2`

                            Result:

                            ```
                            {'event': 'numeric_reconciliation_complete', 'is_reconciled': False, 'accuracy_score': 0.85, 'numbers_checked': 1, 'discrepancies_found': 1}
                            ```

                        `docker compose exec backend python manage.py test api.services.tests.test_numeric_reconciler.NumericReconcilerTest.test_empty_text_and_context -v 2`

                            Result: empty





    ## Phase 4: Frontend Financial Cockpit UI Componets

        ✔️ With the backend fully equiped (Data Abstraction, Analytical Comparison, Dual-Track Prompting and Observability Guardrails), following are the projected steps to be implemented:

            * Build `FinancialCockpit.jsx` and `FinancialCockpit.css` in `frontend/src/components/`.
            * Implement the top Session Delta Matrix strip (Yesterday Close ➔ Open Gap ➔ Intraday Range ➔ Current Price).
            * Implement the Causal Synthesis column on the left and the interactive Source Radar on the right with bi-directional hover linking.
            * Implement the Proactive Exploration Chips at the bottom.

        ✔️✔️ Projected Frontend Component Architecture to Build:

            A) `SessionDeltaMatrix.jsx`:

                ** Visual cards for Opening Gap, Intraday Momentum, Total Day Change, Range Position bar, and Volume Conviction pill(STRONG / MODERATE / WEAK)

            B) `casualSynthesis.jsx`:

                ** Formatted story narrative with interactive, clickable publisher citation badges ([Groww], [Moneycontrol], [Yahoo Finance]).

            C) `SourceRadar.jsx`:

                ** Clean card deck or collapsible drawer showing verified sources with timestamps and external link icons.

            D) `ProactiveChips.jsx`:

                ** Interactive 1-click pill buttons below the answer that auto-populate the follow-up input.

            E) `TrustBadge.jsx`:

                ** Subtle observability score indicator showing 100% verified numbers & citations

    ##

> Fixes: "Total Tokens" in #Usage Summary Cards:

    ## Root Cause: Variable Shadowing

        📍 in `backend/views.py`, the summary total was calculated at the begining:

            ```
            total_token_breakdown = _get_generation_totals(token_logs_qs)
            total_tokens = total_token_breakdown["total_tokens"]  # e.g., 12,306 for User, 249,667 for Admin
            ```
            However, futher down in the `for row in metered_usage_rows`: loop:

            ```
            for row in metered_usage_rows:
            total_tokens = int(row["usage_total_tokens"] or 0)  # <-- OOPS! Overwrote total_tokens!
            ```
            on every iteration, `total_tokens` was overwritten by that individual row's tokens:

                ** In User View (Image 1): The last row in the loop was Sail analysis (1,502 tokens), so the card displayed 1502 instead of 3,759+8,547=12,306.

                ** In Admin View (Image 2): The last row had 0 tokens, so the card displayed 0 instead of 55,192+194,475=249,667.

    ## Fix applied:

        ✔️ Processed `summary_total_tokens = total_token_breakdown["total_tokens"]` for the summary card.

        ✔️ Renamed the row-level variable to `row_total_tokens` inside the loop.

        ✔️ Added a frontend fallback in `Usage.jsx (summary?.total_tokens || (initial_story_tokens + follow_up_tokens)).

> Fixes: "Stories Generated This Month": "0" in #Usage Summary Cards:

    ## Root Cause:

        1. Strict `Narrative` Creation Filter: The query was strictly doing `narratives_qs.filter(created_at__gte=month_start).count()`. If existing reports had active story-generation activity (follow-up turns / regenerate events) this month (November) but their initial parent story was created in an earlier month, or if legacy `Narrative.created_at` was `NULL`, they were not counted.

        2. `is_deleted=False` on `NULL` Fields: In legacy schemas where `is_deleted` is `NULL`, SQL WHERE `is_deleted = false` evaluates to UNKNOWN and excludes those rows.

    ## Fix Applied:


        ✔️ Updated the count in both `UsageSummaryView` and `UserDashboardStatsView` to take the distinct union of:

            - Stories whose `Narrative.created_at >= month_start`
            - Stories that had generation events in `TokenUsageLog` this month `(created_at >= month_start)`

        ✔️ Added resilience against `NULL` values: `Q(is_deleted=False) | Q(is_deleted__isnull=True), deleted_at__isnull=True`.
