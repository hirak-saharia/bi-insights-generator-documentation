import React from "react";
import demo from "../assets/demo.mp4"; // adjust path
import "../components/VideoDemo.css"

function VideoDemo() {
  return (
    <div className="video-card">
      <h1 style={{marginTop:"15px", padding:"2px"}}>See how story generation works</h1>
      <p style={{padding:"5px"}}>Watch this short demo of uploading a chart and generating a story.</p>

      <div className="video-wrapper">
        <video src={demo} autoPlay muted playsInline>
          Your browser does not support the video tag.
        </video>
      </div>
    </div>
  );
}


export default VideoDemo;
