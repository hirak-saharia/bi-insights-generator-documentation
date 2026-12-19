import React, { useState, useEffect, useRef } from "react";
import apiInstance from "../../utils/axios";
import { useNavigate, useSearchParams } from "react-router-dom";
import BaseHeader from "../partials/BaseHeader";
import BaseFooter from "../partials/BaseFooter";
// import './StoryGeneratorPage.css';
import "../../styles/custom.css";

import ReactMarkdown from "react-markdown";
import rehypeRaw from "rehype-raw";

const telemetry = {
  info: (...args) => {
    if (import.meta.env.DEV) {
      console.log(...args);
    }
  },
  warn: (...args) => {
    if (import.meta.env.DEV) {
      console.warn(...args);
    }
  },
  error: (...args) => {
    if (import.meta.env.DEV) {
      console.error(...args);
    }
  },
};

function ReGeneratePromptPage_v2() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [reportName, setReportName] = useState("");
  const [visualType, setVisualType] = useState("");
  const [screenshotUrl, setScreenshotUrl] = useState(null);
  const [prompt, setPrompt] = useState("");
  const [originalVisualId, setOriginalVisualId] = useState(null);
  const [originalGeneratedStory, setOriginalGeneratedStory] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  useEffect(() => {
    const visualId = searchParams.get("visualId");
    const initialPrompt = searchParams.get("initialPrompt");

    if (visualId && initialPrompt) {
      setOriginalVisualId(visualId);
      setPrompt(initialPrompt);
      setReportName(searchParams.get("initialReportName") || "");
      setVisualType(searchParams.get("initialVisualType") || "");
      setScreenshotUrl(searchParams.get("initialScreenshotUrl") || null);
      setOriginalGeneratedStory(
        searchParams.get("initialGeneratedStory") || null,
      );

      setError(null);
      setSuccessMessage(null);
    } else {
      setError(
        "To re-generate a story, please go to a Narrative Details page and use the 'Re-generate' button.",
      );
    }
  }, [searchParams]);

  const handleSubmit = async (e) => {
    // --- FINAL FIX: THIS IS THE CRITICAL CHANGE ---
    // This line must be the very first thing in the function to prevent the form's default
    // GET submission and stop the page from reloading.
    e.preventDefault();

    setLoading(true);
    setError(null);
    setSuccessMessage(null);

    if (!prompt || !originalVisualId) {
      setError("Prompt and original visual ID are required.");
      setLoading(false);
      // The function returns here, but the default form behavior has already been prevented.
      return;
    }

    try {
      const storyPayload = {
        visual_id: originalVisualId,
        prompt: prompt,
      };

      const storyResponse = await apiInstance.post(
        "/generate-story_v2/",
        storyPayload,
        {
          timeout: 60000,
        },
      );
      const newNarrativeId = storyResponse.data.narrative_id;
      setSuccessMessage("New story generated successfully!");
      console.log(
        "New story generated successfully! Narrative ID:",
        newNarrativeId,
      );
      console.log(newNarrativeId);

      if (newNarrativeId) {
        navigate(`/narratives-detail/${newNarrativeId}/`);
      } else {
        console.warn(
          "Narrative ID not found in story generation response, cannot navigate.",
        );
      }
    } catch (err) {
      console.error("Error re-generating story:", err);
      if (err.response) {
        setError(
          `Failed to re-generate story: ${err.response.data.detail || JSON.stringify(err.response.data)}`,
        );
      } else if (err.request) {
        setError("Network error: Could not connect to the server.");
      } else {
        setError(`An unexpected error occurred: ${err.message}`);
      }
    } finally {
      setLoading(false);
    }
  };

  if (!originalVisualId && !error) {
    return (
      <div className="loading-message">
        Loading prompt re-generation page...
      </div>
    );
  }

  if (error && !originalVisualId) {
    return <div className="error-message">{error}</div>;
  }

  return (
    <>
      <BaseHeader />

      <section className="py-2">
        <div className="container">
          <div className="row">
            <div className="col-12">
              <div className="bg-light p-4 text-center rounded-3">
                <h1 className="m-0">Re-Generate Reports Story</h1>
                {/* Breadcrumb */}
                <div className="d-flex justify-content-center">
                  <nav aria-label="breadcrumb">
                    <ol className="breadcrumb breadcrumb-dots mb-0">
                      <li className="breadcrumb-item">
                        <a href="/" className="text-decoration-none text-dark">
                          Home
                        </a>
                      </li>
                      <li className="breadcrumb-item">
                        <a href="/" className="text-decoration-none text-dark">
                          Narrative Details
                        </a>
                      </li>
                      <li
                        className="breadcrumb-item active"
                        aria-current="page"
                      >
                        ReGeneratePromptPage
                      </li>
                    </ol>
                  </nav>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="pt-8">
        <div className="container">
          <form onSubmit={handleSubmit}>
            <div className="row g-4 g-sm-5 d-flex justify-content-center">
              {/* Main content START */}
              <div className="col-lg-9 mb-4 mb-sm-0">
                {/* Visual info START */}
                <div className="shadow p-4 rounded-3 mt-5">
                  {/* Title */}
                  <h5 className="mb-0">Visual Details</h5>
                  {/* Form START */}
                  <div className="row g-3 mt-0">
                    {/* ReportName*/}
                    <div className="col-md-12 bg-light-input">
                      <label htmlFor="yourName" className="form-label">
                        Report name *
                      </label>
                      <input
                        type="text"
                        value={reportName}
                        className="form-control"
                        readOnly
                      />
                    </div>
                    {/* {visualType}*/}
                    <div className="col-md-12 bg-light-input">
                      <label htmlFor="emailInput" className="form-label">
                        Visual type *
                      </label>
                      <input
                        type="text"
                        value={visualType}
                        className="form-control"
                        readOnly
                      />
                    </div>

                    {/* Screenshot input */}
                    <div className="col-md-12 bg-light-input">
                      <label htmlFor="mobileNumber" className="form-label">
                        Screenshot:
                        {screenshotUrl ? (
                          <p class="small">
                            <a
                              href={screenshotUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              View original screenshot
                            </a>
                            <br />
                            <img
                              src={screenshotUrl}
                              alt="Original Visual Screenshot"
                              style={{
                                maxWidth: "100%",
                                height: "auto",
                                marginTop: "10px",
                              }}
                            />
                          </p>
                        ) : (
                          <p class="small">No original screenshot avaialble.</p>
                        )}
                      </label>
                    </div>

                    {/* {generated story} - will include in future if needed*/}

                    {/* {edit prompt}*/}
                    <div data-mdb-input-init class="form-outline mb-4">
                      <label class="form-label" for="textAreaExample6">
                        Edit Prompt
                      </label>
                      <textarea
                        class="form-control"
                        value={prompt}
                        rows="3"
                        onChange={(e) => setPrompt(e.target.value)}
                        disabled={loading}
                        required
                      ></textarea>
                    </div>

                    {/* after WalkerLoader */}
                    <div className="d-grid">
                      <button
                        type="sumbit"
                        disabled={loading}
                        className="regenerate-button"
                        //   className='btn btn-success d-block text-white'
                      >
                        {loading
                          ? "Re-generating Story..."
                          : "Re-generate Story"}
                      </button>
                      {/* {isLoading && (
                                                  <div style={{margin: "12px auto 0", width: 160, height: 40}}>
                                                      <WalkerLoader running={isLoading} width={160} height={40} />
                                                  </div>
                                              )} */}
                    </div>
                  </div>
                  {/* Form END */}
                </div>
              </div>
            </div>
          </form>
        </div>
      </section>

      <BaseFooter />
    </>
  );
}

export default ReGeneratePromptPage_v2;
