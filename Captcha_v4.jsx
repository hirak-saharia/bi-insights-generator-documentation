import React, { useState, useEffect, useRef, useCallback } from "react";
import "../../styles/custom.css";
import { useNavigate } from "react-router-dom";
import apiInstance from "../../utils/axios";
import getCookie from "../../helpers/cookies";

// captcha config:
const BASE_URL = import.meta.env.VITE_SERVER_BASE_URL;

const CAPTCHA_VERIFY_URL = `${BASE_URL}/captcha/verify/`;
const CAPTCHA_IMAGE_URL = `${BASE_URL}/captcha/image/`;

const ATTEMPT_LIMIT = 3;
const REFRESH_LIMIT = 30;
const REFRESH_COOLDOWN_MS = 3000;

const CaptchaCard_v3 = ({ onVerification }) => {
  console.log("🚀 CaptchaCard_v3 component mounted!");

  // --- State Management ---
  const [captchaImageUrl, setCaptchaImageUrl] = useState(null);
  const [inputValue, setInputValue] = useState("");
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate(); // hook for navigation

  // Limiting Validation Attempts and Refreshes
  const [attemptCount, setAttemptCount] = useState(0);
  const [lockout, setLockout] = useState(false);
  const [refreshCount, setRefreshCount] = useState(0);
  const [refreshDisabled, setRefreshDisabled] = useState(false);
  // const [refreshCooldown, setRefreshCooldown] = useState(false);
  const [cooldownSecondsLeft, setCooldownSecondsLeft] = useState(0);

  // -- Lockout Timer State for Refresh bttn----
  const [lockoutSecondsLeft, setLockoutSecondsLeft] = useState(0);

  const fetchInProgressRef = useRef(false);

  const fetchImageCaptcha = useCallback(async () => {
    if (fetchInProgressRef.current) {
      return false;
    }

    fetchInProgressRef.current = true;
    setIsLoading(true);
    setError(null);
    setMessage("");
    setInputValue("");

    try {
      console.log("Fetching captcha image...");
      const response = await apiInstance.get(`/captcha/image/`, {
        responseType: "blob", // This is the key part for binary data
      });

      console.log("Response received:", {
        status: response.status,
        dataType: typeof response.data,
        dataSize: response.data.size,
        dataType: response.data.type,
      });

      if (response.status !== 200) throw new Error("Failed to load captcha");

      const urlObject = URL.createObjectURL(response.data);
      console.log("Blob URL created:", urlObject);
      console.log("State will update with URL:", urlObject);

      // revoke old url if exists
      if (captchaImageUrl) {
        URL.revokeObjectURL(captchaImageUrl);
        console.log("Old URL revoked");
      }
      setCaptchaImageUrl(urlObject);
      // setRefreshCount(count => count + 1)

      return true; // Only count on success!
    } catch (error) {
      console.error("Error fetching captcha:", error);

      // Fixed 429 bugs
      if (error.response && error.response.status === 429) {
        setError(
          error.response.data?.message ||
            "Captcha refreshed too quickly. Please wait a moment and try again.",
        );
      } else {
        setError("Network connection error, please try again later.");
      }
      return false; // Don't increment count on failure!

      // Buggs - Unable to handle 429 error-----
      // console.error("Error fetching captcha, Try again:", e);
      // const BackendError = e.message.includes('Failed to load captcha. Please try again.')
      //     ? 'Server issue loading image.' : 'Network connection error.';
      // setError(BackendError);
      // // setError(e.message);
    } finally {
      fetchInProgressRef.current = false;
      setIsLoading(false);
    }
  }, [captchaImageUrl]);

  // useEffect for initial load (Runs once on mount)
  useEffect(() => {
    fetchImageCaptcha();
  }, []);

  useEffect(() => {
    // Runs only when the component is unmounted from the DOM
    return () => {
      if (captchaImageUrl) {
        URL.revokeObjectURL(captchaImageUrl);
      }
    };
  }, [captchaImageUrl]);

  // handleRefresh - Update refreshCount only if fetchImageCaptcha succeeds
  const handleRefresh = async () => {
    if (refreshDisabled || refreshCount >= REFRESH_LIMIT) {
      console.log("Refresh disabled due to limit reached");
      return;
    }
    setRefreshDisabled(true);
    setCooldownSecondsLeft(REFRESH_COOLDOWN_MS / 1000);

    // Await the fetch and only increment if fetch succeeded!
    const success = await fetchImageCaptcha();
    if (success) {
      setRefreshCount((count) => {
        console.log("Incrementing refreshCount:", count + 1);
        return count + 1;
      });
    } else {
      // error message will be set by fetchImageCaptcha error handler
    }

    setTimeout(() => {
      console.log("Refresh cooldown ended");
      setRefreshDisabled(false);
    }, REFRESH_COOLDOWN_MS);
  };

  // Handler for the refresh button
  const handleRefreshOriginal = async () => {
    // setCaptchaText(generateCaptchaText());
    // console.log("Refresh clicked:", refreshCount);
    // if (refreshDisabled) {
    // console.log("Refresh disabled due to cooldown");
    // return;
    // }
    if (refreshDisabled || refreshCount >= REFRESH_LIMIT) {
      console.log("Refresh disabled due to limit reached");
      return;
    }
    fetchImageCaptcha();

    setRefreshCount((count) => {
      console.log("Incrementing refreshCount:", count + 1);
      return count + 1;
    }); // Increament refresh count here only
    // or direct Increament
    // setRefreshCount((count) => count + 1);

    setRefreshDisabled(true); // Disable immediately to block rapid repeats
    setCooldownSecondsLeft(REFRESH_COOLDOWN_MS / 1000);

    setTimeout(() => {
      console.log("Refresh cooldown ended");
      setRefreshDisabled(false);
    }, REFRESH_COOLDOWN_MS);
  };

  useEffect(() => {
    if (cooldownSecondsLeft <= 0) {
      setRefreshDisabled(false);
      return;
    }
    const timerId = setTimeout(
      () => setCooldownSecondsLeft(cooldownSecondsLeft - 1),
      1000,
    );
    return () => clearTimeout(timerId);
  }, [cooldownSecondsLeft]);

  useEffect(() => {
    let timerId;
    if (lockout && lockoutSecondsLeft > 0) {
      timerId = setInterval(() => {
        setLockoutSecondsLeft((seconds) => {
          if (seconds <= 1) {
            clearInterval(timerId);
            setLockout(false);
            return 0;
          }
          return seconds - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timerId);
  }, [lockout, lockoutSecondsLeft]);

  // Countdown timer
  //   const intervalId = setInterval(()=>{
  //     setCooldownSecondsLeft(prev =>{
  //         if (prev <= 1) {
  //             clearInterval(intervalId);
  //             setRefreshCooldown(false);
  //             return 0;
  //         }
  //         return prev -1;
  //     }, 1000)
  //   })

  // Testing - Button disabled condition example with logging:
  //  const isRefreshBtnDisabled = isLoading || refreshDisabled || refreshCount >= REFRESH_LIMIT;
  //  console.log("Refresh button disabled:", isRefreshBtnDisabled, "refreshCount:", refreshCount);

  // New handler for Input change ((clears message on typing))
  const handleInputChange = (e) => {
    const newValue = e.target.value;
    setInputValue(newValue);

    // Failure 2: Clear message on typing
    if (message || error) {
      setMessage("");
      setError(null);
    }
  };

  // New handler: Clear message when the input box is clicked/focused
  const handleInputFocus = () => {
    if (message) {
      setMessage("");
      setError(null);
    }
  };

  // Submit captcha input
  const handleSubmit = async (e) => {
    // console.log("Submit handler triggered");
    e.preventDefault();
    // setIsLoading(true);
    setMessage("");
    setError(null);

    // addedd newly
    if (lockout) {
      setError(
        "Maximum attemts reached: Please refresh captcha or reload the page.",
      );
      return;
    }

    // before locked
    // if(attemptCount >= ATTEMPT_LIMIT){
    //     setError("Maximum attemts reached. Please refresh captcha.");
    //     return;
    // }

    if (!inputValue.trim()) {
      setError("Please enter captcha text.");
    }

    // const captchaPayload = { captcha_input: inputValue.trim() };
    const captchaPayload = { captcha_input: inputValue };
    const csrftoken = getCookie("csrftoken");

    try {
      setIsLoading(true);
      setError();
      const res = await apiInstance.post(`/captcha/verify/`, captchaPayload, {
        headers: {
          "X-CSRFToken": csrftoken,
        },
        withCredentials: true, // This allows sending session cookies
        timeout: 5000, // 5 seconds
      });

      const data = res.data;

      if (data.success) {
        setMessage("Captcha Verified Successfully!");
        setAttemptCount(0);
        setLockout(false);
        onVerification(true);
      } else {
        // Handle messages per backend conventions
        if (
          data.message ===
          "Verification failed. A new challenge has been issued."
        ) {
          setMessage(data.message);
          setLockout(true);
          setLockoutSecondsLeft(60); // Lockout for 60 sec
          setAttemptCount((count) => count + 1); // Reset attempts on lockout
          onVerification(false);
          fetchImageCaptcha(); // Refresh captcha image upon lockout
        } else if (
          data.message === "Verification failed. Please type the correct code."
        ) {
          setMessage(data.message);
          setAttemptCount((count) => count + 1);
        } else {
          setMessage("Verification failed.");
          setAttemptCount((count) => count + 1);
        }

        // setMessage('❌ ' + data.message);
        // setAttemptCount(count => count + 1);
        // onVerification(false);
        // handleRefresh();
      }
    } catch (error) {
      if (error.code === "ECONNABORTED") {
        setError("Request timeout. Try again.");
      } else if (error.response) {
        setError(error.response.data.message || "Backend error.");
      } else {
        setError(
          "Network error or server unavailable. Please check your connection.",
        );
        // handleRefresh(); // Refresh UI after fatal error
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="card-container">
      {/* Header */}
      <h2 className="card-header">I'm not a robot</h2>
      <hr className="header-divider" />

      <form onSubmit={handleSubmit} className="card-form">
        {/* The main display area for Captcha, Loading, or Error */}
        <div className="captcha-display">
          {/* ------------------ CONDITIONAL DISPLAY AREA ------------------ */}
          {/* 1. Display Error State: If error exists, show error message */}
          {error && (
            <div className="captcha-placeholder error-state">
              <p className="error-message">{error}, please try again later.</p>
            </div>
          )}
          {/* 2. Display Loading State: If loading and no image/error is ready */}
          {!error && isLoading && (
            <div className="captcha-placeholder loading-state">
              <div className="loading-spinner visible">
                <p>Loading captcha...</p>
              </div>
            </div>
          )}
          {/* 3. Display Captcha Image: Only when URL is present AND not loading/error */}
          {!error && captchaImageUrl && !isLoading && (
            <>
              {console.log(
                "🖼️ Rendering captcha image with URL:",
                captchaImageUrl,
              )}
              <img
                src={captchaImageUrl}
                alt="Captcha Challenge"
                className="captcha-image"
                width="200"
                height="45"
                onLoad={() => console.log("✅ Image loaded in DOM")}
                onError={(e) => console.error("❌ Image failed to load:", e)}
              />
            </>
          )}
          {/* ------------------ END CONDITIONAL DISPLAY AREA ------------------ */}
          <button
            type="button"
            // className="refresh-button"
            className={`refresh-button ${refreshCount >= REFRESH_LIMIT ? "refresh-locked-out" : ""}`}
            onClick={handleRefresh}
            aria-label="Refresh Captcha"
            disabled={
              isLoading || refreshDisabled || refreshCount >= REFRESH_LIMIT
            }
            // disabled={isLoading || refreshDisabled || refreshCount >= REFRESH_LIMIT}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
            }}
          >
            {/* cooldown timer badge */}

            <span className="refresh-icon-wrapper">
              <span className="refresh-icon">&#x21BB;</span>
              {refreshDisabled && (
                <span className="refresh-cooldown-inside">
                  {cooldownSecondsLeft}s
                </span>
              )}
            </span>

            {/* <div className='refresh-left'>
                {refreshDisabled
                ? `Wait ${cooldownSecondsLeft}s to refresh`
                : `Refresh (${REFRESH_LIMIT - refreshCount} left)`}
            </div> */}
            <div className="refresh-left">
              Refresh Left: ({REFRESH_LIMIT - refreshCount})
            </div>
          </button>
        </div>

        {/* Input Form */}
        <div className="input-group">
          <label htmlFor="captcha-input" className="input-label">
            Enter Captcha Code
          </label>
          <input
            id="captcha-input"
            type="text"
            className="captcha-input"
            placeholder="type code..."
            value={inputValue}
            // onChange={(e) => setInputValue(e.target.value)}

            // use the new input handler
            onChange={handleInputChange}
            // Call the new focus handler
            onFocus={handleInputFocus}
            required
            autoComplete="off" // Helps prevent browsers from suggesting values
            disabled={isLoading || lockout}
          />
        </div>

        {/* Submit Button */}
        {/* <button type="submit" className="submit-button" disabled={isLoading}>
          {isLoading ? 'Validating...' : 'Validate'}
        </button> */}
        <button
          type="submit"
          className={`submit-button ${lockout ? "button-locked-out" : ""}`}
          disabled={isLoading || lockout}
        >
          {isLoading ? "Validating..." : "Submit"}
        </button>
        {/* <button type="submit" disabled={isLoading}>Verify Captcha</button> */}
      </form>

      {/* Verification Message */}
      {message && <p className="verification-message">{message}</p>}
      {/* {error && <div className="error">{error}</div>} */}
      {lockout && (
        <div style={{ color: "orange" }}>
          Lockout: Please refresh or reload the page.
        </div>
      )}
    </div>
  );
};

export default CaptchaCard_v3;
