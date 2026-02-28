import { useState, useCallback, useEffect } from "react";
import { useMediaPipe } from "../../hooks/use-mediapipe";
import "../../App.css";

const PRESETS = [
  { type: "none" },
  { type: "blur" },
  { type: "gradient", stops: ["#0f0c29", "#302b63", "#24243e"], label: "Space" },
  { type: "gradient", stops: ["#134e5e", "#71b280"], label: "Forest" },
  { type: "gradient", stops: ["#f7971e", "#ffd200"], label: "Sunset" },
  { type: "gradient", stops: ["#1a1a2e", "#e94560"], label: "Neon" },
];

async function makeGradientBitmap(stops) {
  const c = document.createElement("canvas");
  c.width = 1280; c.height = 720;
  const cx = c.getContext("2d");
  const grd = cx.createLinearGradient(0, 0, 1280, 720);
  stops.forEach((clr, i) => grd.addColorStop(i / (stops.length - 1), clr));
  cx.fillStyle = grd;
  cx.fillRect(0, 0, 1280, 720);
  return createImageBitmap(c);
}

/* ─── Thumbnail ──────────────────────────────────────────── */
function BgThumb({ preset, selected, onClick }) {
  const getThumbnailClass = () => {
    let classes = "thumbnail";
    if (selected) classes += " selected";
    if (preset.type === "none") classes += " thumbnail-none";
    else if (preset.type === "blur") classes += " thumbnail-blur";
    else if (preset.type === "gradient") classes += " thumbnail-gradient";
    return classes;
  };

  const getGradientStyle = () => {
    if (preset.type === "gradient") {
      return { "--gradient-stops": preset.stops.join(",") };
    }
    return {};
  };

  return (
    <button
      onClick={onClick}
      className={getThumbnailClass()}
      style={getGradientStyle()}
    >
      {preset.type === "none" && (
        <div className="thumbnail-none">
          NONE
        </div>
      )}
      {preset.type === "blur" && (
        <div className="thumbnail-blur">
          🌫
        </div>
      )}
      {preset.type === "gradient" && (
        <div className="thumbnail-gradient" />
      )}
      {preset.type === "custom" && (
        <CustomThumb bitmap={preset.bitmap} />
      )}
    </button>
  );
}

function CustomThumb({ bitmap }) {
  const ref = useCallback((c) => {
    if (!c) return;
    c.width = 80; c.height = 45;
    c.getContext("2d").drawImage(bitmap, 0, 0, 80, 45);
  }, [bitmap]);
  return <canvas ref={ref} className="custom-thumbnail" />;
}

/* ─── Slider ─────────────────────────────────────────────── */
function Slider({ label, min, max, value, onChange }) {
  return (
    <div className="slider">
      <div className="slider-label">
        <span>{label}</span><span>{value}</span>
      </div>
      <input
        type="range" min={min} max={max} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="slider-input"
      />
    </div>
  );
}

/* ─── App ────────────────────────────────────────────────── */
export default function Home() {
  const [status, setStatus] = useState("offline");
  const [smooth, setSmooth] = useState(5);
  const [blurAmt, setBlurAmt] = useState(10);
  const [presets, setPresets] = useState(PRESETS);
  const [selectedIdx, setSelectedIdx] = useState(1);

  const {
    videoRef, canvasRef, isRunning,
    startCamera, stopCamera, captureFrame,
    setCurrentBg, setSmooth: setHookSmooth, setBlurAmt: setHookBlur,
  } = useMediaPipe({ onStatusChange: setStatus });

  // Sync sliders to hook
  useEffect(() => { setHookSmooth(smooth); }, [smooth, setHookSmooth]);
  useEffect(() => { setHookBlur(blurAmt); }, [blurAmt, setHookBlur]);

  const applyPreset = useCallback(async (idx, list) => {
    setSelectedIdx(idx);
    const p = list[idx];
    let bg;
    if (p.type === "none") bg = "none";
    else if (p.type === "blur") bg = "blur";
    else if (p.type === "gradient") bg = await makeGradientBitmap(p.stops);
    else bg = p.bitmap;
    setCurrentBg(bg);
  }, [setCurrentBg]);

  // Default to blur on mount
  useEffect(() => { applyPreset(1, presets); }, []); // eslint-disable-line

  const handleUpload = useCallback(async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = await new Promise((res) => {
      const i = new Image();
      i.onload = () => res(i);
      i.src = URL.createObjectURL(file);
    });
    const bitmap = await createImageBitmap(img);
    const newPreset = { type: "custom", bitmap };
    const newList = [...presets, newPreset];
    setPresets(newList);
    applyPreset(newList.length - 1, newList);
  }, [presets, applyPreset]);

  const statusColor = status === "live" ? "#00f5d4" : status === "error" ? "#f500b4" : "#6666a0";
  const statusDotClass = status === "live" ? "status-dot live" : status === "error" ? "status-dot error" : "status-dot";

  return (
    <>
      {/* Load MediaPipe scripts */}
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&family=DM+Sans:wght@300;400;500&display=swap"
      />

      <div className="app">
        {/* Header */}
        <header className="header">
          <div className="logo">
            BG<span className="logo-dot">.</span>Studio
          </div>
          <div className="status-indicator">
            <div className={statusDotClass} />
            <span>{status.toUpperCase()}</span>
          </div>
        </header>

        {/* Main layout */}
        <div className="main-layout">
          {/* Video section */}
          <div className="video-section">
            {/* Canvas wrapper */}
            <div className="canvas-wrapper">
              <canvas
                ref={canvasRef}
                className="canvas"
              />
              <video ref={videoRef} autoPlay playsInline muted className="video" />

              {/* Overlay */}
              {!isRunning && (
                <div className="overlay">
                  <div className="play-button">
                    ▶
                  </div>
                  <div className="overlay-text">Click START CAMERA below</div>
                </div>
              )}
            </div>

            {/* Loading bar */}
            {status === "loading" && (
              <div className="loading-bar">
                <div className="loading-progress" />
              </div>
            )}

            {/* Controls */}
            <div className="controls">
              {!isRunning ? (
                <button
                  onClick={startCamera}
                  className="btn btn-primary"
                >
                  START CAMERA
                </button>
              ) : (
                <button
                  onClick={stopCamera}
                  className="btn btn-stop"
                >
                  STOP
                </button>
              )}
              <button
                onClick={captureFrame}
                className="btn btn-secondary"
              >
                CAPTURE
              </button>
            </div>
          </div>

          {/* Sidebar */}
          <div className="sidebar">
            {/* Background panel */}
            <div className="panel">
              <div className="panel-title">
                Background
              </div>
              <div className="thumbnails">
                {presets.map((p, i) => (
                  <BgThumb
                    key={i}
                    preset={p}
                    selected={selectedIdx === i}
                    onClick={() => applyPreset(i, presets)}
                  />
                ))}
              </div>
              <input
                type="file"
                id="bgUpload"
                accept="image/*"
                style={{ display: "none" }}
                onChange={handleUpload}
              />
              <button
                onClick={() => document.getElementById("bgUpload").click()}
                className="upload-btn"
              >
                + Upload Image
              </button>
            </div>

            {/* Adjustments panel */}
            <div className="panel adjustments-panel">
              <div className="panel-title">
                Adjustments
              </div>
              <Slider label="Edge Smooth" min={0} max={20} value={smooth}
                onChange={(v) => setSmooth(v)} />
              <Slider label="Blur Strength" min={2} max={30} value={blurAmt}
                onChange={(v) => setBlurAmt(v)} />
            </div>
          </div>
        </div>
      </div>

      </>
  );
}