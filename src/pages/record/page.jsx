import { useState, useRef, useCallback, useEffect } from "react";
import { useAudioEnhance } from "../../hooks/use-audio-enhance";

// ─── Waveform Visualizer ──────────────────────────────────────────────────────
function WaveformVisualizer({ stream, isRecording, color }) {
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const analyserRef = useRef(null);
  const dataRef = useRef(null);

  useEffect(() => {
    if (!stream || !isRecording) {
      cancelAnimationFrame(animRef.current);
      // draw flat line when idle
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.moveTo(0, canvas.height / 2);
      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      return;
    }

    const audioCtx = new AudioContext();
    const source = audioCtx.createMediaStreamSource(stream);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.8;
    source.connect(analyser);
    analyserRef.current = analyser;
    dataRef.current = new Float32Array(analyser.fftSize);

    const draw = () => {
      animRef.current = requestAnimationFrame(draw);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      const W = canvas.width;
      const H = canvas.height;
      analyser.getFloatTimeDomainData(dataRef.current);

      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
      ctx.beginPath();

      const sliceWidth = W / dataRef.current.length;
      let x = 0;
      for (let i = 0; i < dataRef.current.length; i++) {
        const v = dataRef.current[i];
        const y = H / 2 + v * (H / 2) * 0.9;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        x += sliceWidth;
      }
      ctx.lineTo(W, H / 2);
      ctx.stroke();
    };

    draw();
    return () => {
      cancelAnimationFrame(animRef.current);
      audioCtx.close();
    };
  }, [stream, isRecording, color]);

  return (
    <canvas
      ref={canvasRef}
      width={600}
      height={100}
      style={{ width: "100%", height: "100px", display: "block" }}
    />
  );
}

// ─── Timer ────────────────────────────────────────────────────────────────────
function useTimer(running) {
  const [seconds, setSeconds] = useState(0);
  const ref = useRef(null);
  useEffect(() => {
    if (running) {
      ref.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    } else {
      clearInterval(ref.current);
      setSeconds(0);
    }
    return () => clearInterval(ref.current);
  }, [running]);
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

// ─── Recordings List ──────────────────────────────────────────────────────────
function RecordingItem({ rec, index, onDelete }) {
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef(null);

  const toggle = () => {
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    } else {
      audioRef.current.play();
    }
    setPlaying(!playing);
  };

  return (
    <div style={styles.recItem}>
      <audio
        ref={audioRef}
        src={rec.url}
        onEnded={() => setPlaying(false)}
        style={{ display: "none" }}
      />
      <div style={styles.recLeft}>
        <button onClick={toggle} style={styles.playBtn}>
          {playing ? "▐▐" : "▶"}
        </button>
        <div>
          <div style={styles.recName}>
            take_{String(index + 1).padStart(2, "0")}
            <span style={{
              ...styles.recBadge,
              background: rec.enhanced ? "rgba(0,245,180,0.12)" : "rgba(255,100,80,0.12)",
              color: rec.enhanced ? "#00f5b4" : "#ff6450",
              borderColor: rec.enhanced ? "rgba(0,245,180,0.3)" : "rgba(255,100,80,0.3)",
            }}>
              {rec.enhanced ? "✦ enhanced" : "raw"}
            </span>
          </div>
          <div style={styles.recMeta}>{rec.duration} · {rec.size}</div>
        </div>
      </div>
      <div style={styles.recRight}>
        <a href={rec.url} download={`take_${index + 1}.webm`} style={styles.iconBtn} title="Download">
          ↓
        </a>
        <button onClick={() => onDelete(rec.id)} style={{ ...styles.iconBtn, color: "#ff6450" }} title="Delete">
          ✕
        </button>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AudioRecorder() {
  const [enhanced, setEnhanced] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [recordings, setRecordings] = useState([]);
  const [activeStream, setActiveStream] = useState(null);
  const [rawStream, setRawStream] = useState(null);

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const recordStartRef = useRef(null);

  const { start, stop, isRunning, status, cleanStream } = useAudioEnhance();
  const timer = useTimer(isRecording);

  // ── Stream switching ──────────────────────────────────────────────────
  useEffect(() => {
    setActiveStream(enhanced && isRunning ? cleanStream : rawStream);
  }, [enhanced, isRunning, cleanStream, rawStream]);

  // ── Start recording ───────────────────────────────────────────────────
  const startRecording = useCallback(async () => {
    chunksRef.current = [];

    // Always get raw stream for non-enhanced mode / visualizer
    let raw = rawStream;
    if (!raw) {
      raw = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: false,
          autoGainControl: false,
          sampleRate: 48000,
        },
      });
      setRawStream(raw);
    }

    // Start enhancer if needed
    if (enhanced && !isRunning) {
      await start();
    }

    const stream = enhanced && cleanStream ? cleanStream : raw;
    setActiveStream(stream);

    const mr = new MediaRecorder(stream, { mimeType: "audio/webm;codecs=opus" });
    mr.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    mr.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: "audio/webm" });
      const url = URL.createObjectURL(blob);
      const duration = timer; // captured at stop time via closure below
      const sizeKb = (blob.size / 1024).toFixed(1);
      setRecordings((prev) => [
        ...prev,
        {
          id: Date.now(),
          url,
          enhanced,
          duration: recordDurationRef.current,
          size: `${sizeKb} KB`,
        },
      ]);
    };
    mr.start(100);
    mediaRecorderRef.current = mr;
    recordStartRef.current = Date.now();
    setIsRecording(true);
  }, [enhanced, isRunning, start, cleanStream, rawStream, timer]);

  // Capture duration at stop time
  const recordDurationRef = useRef("00:00");
  useEffect(() => {
    recordDurationRef.current = timer;
  }, [timer]);

  const stopRecording = useCallback(() => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  }, []);

  const deleteRecording = useCallback((id) => {
    setRecordings((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const toggleEnhanced = () => {
    if (isRecording) return; // don't switch mid-recording
    setEnhanced((v) => !v);
  };

  const statusLabel = {
    idle: "IDLE",
    loading: "LOADING…",
    rnnoise: "ML · RNNOISE",
    dsp: "DSP FALLBACK",
    error: "ERROR",
  }[status] ?? status.toUpperCase();

  const enhancerColor = status === "rnnoise"
    ? "#00f5b4"
    : status === "dsp"
    ? "#f5c400"
    : "#666";

  return (
    <div style={styles.root}>
      {/* ── Background grain ── */}
      <div style={styles.grain} />

      {/* ── Header ── */}
      <header style={styles.header}>
        <div style={styles.logo}>
          <span style={styles.logoAccent}>◉</span> RECORDER
        </div>
        <div style={styles.pill}>
          <span style={{ ...styles.pillDot, background: enhancerColor, boxShadow: `0 0 6px ${enhancerColor}` }} />
          {statusLabel}
        </div>
      </header>

      {/* ── Main card ── */}
      <main style={styles.card}>

        {/* Waveform */}
        <div style={styles.waveformWrap}>
          <div style={{
            ...styles.waveformGlow,
            opacity: isRecording ? 1 : 0,
            background: enhanced
              ? "radial-gradient(ellipse 80% 60% at 50% 100%, rgba(0,245,180,0.12) 0%, transparent 70%)"
              : "radial-gradient(ellipse 80% 60% at 50% 100%, rgba(255,100,80,0.10) 0%, transparent 70%)",
          }} />
          <WaveformVisualizer
            stream={activeStream}
            isRecording={isRecording}
            color={enhanced ? "#00f5b4" : "#ff6450"}
          />
        </div>

        {/* Timer */}
        <div style={styles.timerRow}>
          <span style={{
            ...styles.timer,
            color: isRecording ? "#fff" : "#333",
            textShadow: isRecording
              ? (enhanced ? "0 0 30px #00f5b4" : "0 0 30px #ff6450")
              : "none",
          }}>
            {timer}
          </span>
          {isRecording && (
            <span style={{
              ...styles.recDot,
              background: enhanced ? "#00f5b4" : "#ff6450",
              boxShadow: `0 0 8px ${enhanced ? "#00f5b4" : "#ff6450"}`,
            }} />
          )}
        </div>

        {/* Enhance toggle */}
        <div style={styles.toggleRow}>
          <span style={styles.toggleLabel}>RAW</span>
          <button
            onClick={toggleEnhanced}
            disabled={isRecording}
            style={{
              ...styles.toggleTrack,
              background: enhanced
                ? "linear-gradient(90deg, #00f5b4, #00c896)"
                : "#1e1e1e",
              border: enhanced ? "1px solid #00f5b4" : "1px solid #333",
              cursor: isRecording ? "not-allowed" : "pointer",
              opacity: isRecording ? 0.5 : 1,
            }}
            title={isRecording ? "Cannot switch mid-recording" : "Toggle audio enhancement"}
          >
            <span style={{
              ...styles.toggleThumb,
              transform: enhanced ? "translateX(22px)" : "translateX(2px)",
              background: enhanced ? "#fff" : "#555",
            }} />
          </button>
          <span style={{ ...styles.toggleLabel, color: enhanced ? "#00f5b4" : "#555" }}>
            ENHANCED
          </span>
          {enhanced && status === "rnnoise" && (
            <span style={styles.rnnoiseTag}>ML ✦</span>
          )}
          {enhanced && status === "dsp" && (
            <span style={{ ...styles.rnnoiseTag, background: "rgba(245,196,0,0.1)", color: "#f5c400", borderColor: "rgba(245,196,0,0.3)" }}>DSP</span>
          )}
        </div>

        {/* Record button */}
        <div style={styles.btnRow}>
          <button
            onClick={isRecording ? stopRecording : startRecording}
            style={{
              ...styles.recButton,
              background: isRecording
                ? (enhanced ? "#00f5b4" : "#ff6450")
                : "transparent",
              border: `2px solid ${isRecording
                ? (enhanced ? "#00f5b4" : "#ff6450")
                : "#333"}`,
              boxShadow: isRecording
                ? `0 0 40px ${enhanced ? "rgba(0,245,180,0.3)" : "rgba(255,100,80,0.3)"}`
                : "none",
            }}
          >
            <span style={{
              ...styles.recButtonInner,
              background: isRecording ? "#0a0a0a" : "#fff",
              borderRadius: isRecording ? "4px" : "50%",
              width: isRecording ? "18px" : "28px",
              height: isRecording ? "18px" : "28px",
            }} />
          </button>
          <span style={styles.recHint}>
            {isRecording ? "CLICK TO STOP" : "CLICK TO RECORD"}
          </span>
        </div>

        {/* Mode description */}
        <div style={styles.modeInfo}>
          {enhanced ? (
            <p>
              <span style={{ color: "#00f5b4" }}>✦ Enhancement ON — </span>
              {status === "rnnoise"
                ? "RNNoise ML model removing background noise in real-time"
                : status === "dsp"
                ? "DSP chain active: highpass + lowpass + compressor"
                : "Initializing noise suppressor…"}
            </p>
          ) : (
            <p>
              <span style={{ color: "#ff6450" }}>◌ Raw mode — </span>
              Recording direct microphone input, no processing applied
            </p>
          )}
        </div>
      </main>

      {/* ── Recordings ── */}
      {recordings.length > 0 && (
        <section style={styles.recordings}>
          <div style={styles.recHeader}>
            <span style={styles.recTitle}>TAKES</span>
            <span style={styles.recCount}>{recordings.length}</span>
          </div>
          {recordings.map((rec, i) => (
            <RecordingItem key={rec.id} rec={rec} index={i} onDelete={deleteRecording} />
          ))}
        </section>
      )}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=IBM+Plex+Mono:wght@300;400;500&display=swap');
        * { box-sizing: border-box; }
        body { margin: 0; background: #0a0a0a; }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.2} }
        @keyframes fadeUp {
          from { opacity:0; transform:translateY(16px); }
          to   { opacity:1; transform:translateY(0); }
        }
      `}</style>
    </div>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = {
  root: {
    minHeight: "100vh",
    background: "#0a0a0a",
    fontFamily: "'IBM Plex Mono', monospace",
    color: "#ccc",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    padding: "32px 16px 64px",
    position: "relative",
    overflow: "hidden",
  },
  grain: {
    position: "fixed",
    inset: 0,
    backgroundImage:
      "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.04'/%3E%3C/svg%3E\")",
    backgroundSize: "200px 200px",
    opacity: 0.6,
    pointerEvents: "none",
    zIndex: 0,
  },
  header: {
    width: "100%",
    maxWidth: 560,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 32,
    position: "relative",
    zIndex: 1,
  },
  logo: {
    fontFamily: "'Bebas Neue', sans-serif",
    fontSize: 28,
    letterSpacing: 6,
    color: "#fff",
    display: "flex",
    alignItems: "center",
    gap: 10,
  },
  logoAccent: {
    color: "#00f5b4",
    fontSize: 20,
    animation: "blink 3s infinite",
  },
  pill: {
    fontSize: 10,
    letterSpacing: 2,
    color: "#555",
    padding: "4px 12px",
    border: "1px solid #222",
    borderRadius: 20,
    display: "flex",
    alignItems: "center",
    gap: 6,
  },
  pillDot: {
    width: 6,
    height: 6,
    borderRadius: "50%",
    transition: "all 0.4s",
  },
  card: {
    width: "100%",
    maxWidth: 560,
    background: "#111",
    border: "1px solid #1e1e1e",
    borderRadius: 20,
    padding: "32px 28px",
    position: "relative",
    zIndex: 1,
    animation: "fadeUp 0.5s ease both",
  },
  waveformWrap: {
    position: "relative",
    marginBottom: 8,
    borderRadius: 10,
    overflow: "hidden",
    background: "#0d0d0d",
    border: "1px solid #1a1a1a",
  },
  waveformGlow: {
    position: "absolute",
    inset: 0,
    pointerEvents: "none",
    transition: "opacity 0.6s",
    zIndex: 0,
  },
  timerRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    margin: "20px 0 24px",
  },
  timer: {
    fontFamily: "'Bebas Neue', sans-serif",
    fontSize: 72,
    letterSpacing: 8,
    lineHeight: 1,
    transition: "color 0.3s, text-shadow 0.3s",
  },
  recDot: {
    width: 10,
    height: 10,
    borderRadius: "50%",
    animation: "blink 1s infinite",
    flexShrink: 0,
  },
  toggleRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    marginBottom: 28,
  },
  toggleLabel: {
    fontSize: 10,
    letterSpacing: 2,
    color: "#444",
    transition: "color 0.3s",
  },
  toggleTrack: {
    width: 48,
    height: 26,
    borderRadius: 13,
    padding: 0,
    position: "relative",
    transition: "background 0.3s, border 0.3s",
    outline: "none",
  },
  toggleThumb: {
    position: "absolute",
    top: 3,
    width: 18,
    height: 18,
    borderRadius: "50%",
    transition: "transform 0.25s, background 0.3s",
  },
  rnnoiseTag: {
    fontSize: 9,
    letterSpacing: 1.5,
    padding: "2px 8px",
    borderRadius: 4,
    background: "rgba(0,245,180,0.1)",
    color: "#00f5b4",
    border: "1px solid rgba(0,245,180,0.3)",
  },
  btnRow: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 14,
    marginBottom: 24,
  },
  recButton: {
    width: 72,
    height: 72,
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    transition: "all 0.25s",
    outline: "none",
  },
  recButtonInner: {
    transition: "all 0.25s",
    flexShrink: 0,
  },
  recHint: {
    fontSize: 9,
    letterSpacing: 3,
    color: "#333",
  },
  modeInfo: {
    fontSize: 11,
    lineHeight: 1.6,
    color: "#444",
    borderTop: "1px solid #1a1a1a",
    paddingTop: 16,
    textAlign: "center",
    minHeight: 36,
  },
  recordings: {
    width: "100%",
    maxWidth: 560,
    marginTop: 20,
    position: "relative",
    zIndex: 1,
    animation: "fadeUp 0.4s ease both",
  },
  recHeader: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
    padding: "0 4px",
  },
  recTitle: {
    fontSize: 10,
    letterSpacing: 3,
    color: "#444",
  },
  recCount: {
    fontSize: 10,
    background: "#1a1a1a",
    color: "#555",
    borderRadius: 4,
    padding: "1px 7px",
  },
  recItem: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    background: "#111",
    border: "1px solid #1a1a1a",
    borderRadius: 12,
    padding: "12px 16px",
    marginBottom: 8,
    transition: "border-color 0.2s",
  },
  recLeft: {
    display: "flex",
    alignItems: "center",
    gap: 14,
  },
  playBtn: {
    width: 34,
    height: 34,
    borderRadius: "50%",
    border: "1px solid #2a2a2a",
    background: "#161616",
    color: "#ccc",
    cursor: "pointer",
    fontSize: 11,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    outline: "none",
    transition: "border-color 0.2s",
    flexShrink: 0,
  },
  recName: {
    fontSize: 12,
    color: "#ccc",
    letterSpacing: 1,
    display: "flex",
    alignItems: "center",
    gap: 8,
    marginBottom: 3,
  },
  recBadge: {
    fontSize: 9,
    letterSpacing: 1,
    padding: "1px 7px",
    borderRadius: 4,
    border: "1px solid",
  },
  recMeta: {
    fontSize: 10,
    color: "#3a3a3a",
    letterSpacing: 1,
  },
  recRight: {
    display: "flex",
    gap: 6,
  },
  iconBtn: {
    width: 30,
    height: 30,
    border: "1px solid #222",
    borderRadius: 6,
    background: "transparent",
    color: "#555",
    cursor: "pointer",
    fontSize: 13,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    textDecoration: "none",
    transition: "color 0.2s, border-color 0.2s",
    outline: "none",
  },
};