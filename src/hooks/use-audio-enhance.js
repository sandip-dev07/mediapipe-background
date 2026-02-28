import { useRef, useState, useCallback, useEffect } from "react";

/**
 * useAudioEnhance
 *
 * Applies real-time noise suppression to a microphone stream using RNNoise WASM.
 * Falls back to a Web Audio DSP chain (compressor + highpass filter) if the
 * worklet fails to load.
 *
 * Install:
 *   npm install @timephy/rnnoise-wasm
 *
 * Vite users: the ?worker&url import below works out of the box.
 * CRA users:  see the CRA section at the bottom of this file.
 *
 * Usage:
 *   const { start, stop, isRunning, cleanStream, status } = useAudioEnhance();
 *   await start();
 *   // cleanStream is a MediaStream with denoised audio — pipe it anywhere
 */

// ─── Worklet URL ────────────────────────────────────────────────────────────
// Vite: this import gives us the compiled worker URL at build time.
// If you're on CRA or Webpack, replace this with the manual public/ approach
// described at the bottom of this file.
let workletUrl = null;
let WorkletName = null;

async function loadWorkletDeps() {
  if (workletUrl) return { workletUrl, WorkletName };
  try {
    // Dynamic import so bundlers that don't support ?worker&url don't explode
    const mod = await import("@timephy/rnnoise-wasm");
    WorkletName = mod.NoiseSuppressorWorklet_Name;

    // Vite handles `?worker&url` at build time
    const workerMod = await import(
      /* @vite-ignore */
      "@timephy/rnnoise-wasm/NoiseSuppressorWorklet?worker&url"
    );
    workletUrl = workerMod.default;
    return { workletUrl, WorkletName };
  } catch {
    // Package not installed or bundler doesn't support the import
    return null;
  }
}

// ─── DSP fallback chain (no ML, but still helps a lot) ──────────────────────
function buildDspChain(ctx, source) {
  // 1. High-pass filter — removes low-freq rumble (AC hum, desk vibration)
  const highpass = ctx.createBiquadFilter();
  highpass.type = "highpass";
  highpass.frequency.value = 100; // Hz

  // 2. Low-pass filter — removes high-freq hiss
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = 7000; // Hz

  // 3. Dynamics compressor — tames sudden loud noise spikes
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -30; // dB — start compressing here
  compressor.knee.value = 10;       // dB — smooth transition
  compressor.ratio.value = 4;       // 4:1 compression ratio
  compressor.attack.value = 0.003;  // 3ms
  compressor.release.value = 0.15;  // 150ms

  // 4. Gain — recover any level lost from compression
  const gain = ctx.createGain();
  gain.gain.value = 1.2;

  source
    .connect(highpass)
    .connect(lowpass)
    .connect(compressor)
    .connect(gain);

  return gain; // final node — connect to destination
}

// ─── Hook ────────────────────────────────────────────────────────────────────
export function useAudioEnhance() {
  const [isRunning, setIsRunning] = useState(false);
  const [status, setStatus] = useState("idle"); // idle | loading | rnnoise | dsp | error

  const audioCtxRef = useRef(null);
  const rawStreamRef = useRef(null);     // original mic stream
  const cleanStreamRef = useRef(null);   // processed output stream
  const destinationRef = useRef(null);   // MediaStreamAudioDestinationNode
  const workletNodeRef = useRef(null);

  // ── Cleanup helper ──────────────────────────────────────────────────────
  const teardown = useCallback(() => {
    workletNodeRef.current?.disconnect();
    workletNodeRef.current = null;

    if (audioCtxRef.current) {
      audioCtxRef.current.close();
      audioCtxRef.current = null;
    }

    rawStreamRef.current?.getTracks().forEach((t) => t.stop());
    rawStreamRef.current = null;
    cleanStreamRef.current = null;
    destinationRef.current = null;

    setIsRunning(false);
    setStatus("idle");
  }, []);

  // ── Start ───────────────────────────────────────────────────────────────
  const start = useCallback(async ({ deviceId } = {}) => {
    if (isRunning) return;
    setStatus("loading");

    try {
      // 1. Get raw mic stream
      const constraints = {
        audio: {
          echoCancellation: true,   // browser-native echo cancel
          noiseSuppression: false,  // we handle this ourselves
          autoGainControl: false,   // we handle this ourselves
          sampleRate: 48000,
          ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
        },
      };
      const rawStream = await navigator.mediaDevices.getUserMedia(constraints);
      rawStreamRef.current = rawStream;

      // 2. Build Web Audio graph
      const ctx = new AudioContext({ sampleRate: 48000 });
      audioCtxRef.current = ctx;

      const source = ctx.createMediaStreamSource(rawStream);
      const destination = ctx.createMediaStreamDestination();
      destinationRef.current = destination;

      // 3. Try RNNoise worklet first
      const deps = await loadWorkletDeps();
      let rnnoiseLoaded = false;

      if (deps) {
        try {
          await ctx.audioWorklet.addModule(deps.workletUrl);
          const workletNode = new AudioWorkletNode(ctx, deps.WorkletName);
          workletNodeRef.current = workletNode;
          source.connect(workletNode).connect(destination);
          rnnoiseLoaded = true;
          setStatus("rnnoise");
        } catch (workletErr) {
          console.warn("[useAudioEnhance] RNNoise worklet failed, falling back to DSP:", workletErr);
        }
      }

      // 4. DSP fallback
      if (!rnnoiseLoaded) {
        const dspOut = buildDspChain(ctx, source);
        dspOut.connect(destination);
        setStatus("dsp");
      }

      // 5. Expose clean stream
      cleanStreamRef.current = destination.stream;
      setIsRunning(true);
    } catch (err) {
      console.error("[useAudioEnhance] Failed to start:", err);
      setStatus("error");
      teardown();
    }
  }, [isRunning, teardown]);

  // ── Stop ────────────────────────────────────────────────────────────────
  const stop = useCallback(() => {
    teardown();
  }, [teardown]);

  // ── Mute / unmute the raw mic track ────────────────────────────────────
  const setMuted = useCallback((muted) => {
    rawStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !muted;
    });
  }, []);

  // ── Cleanup on unmount ──────────────────────────────────────────────────
  useEffect(() => () => teardown(), [teardown]);

  return {
    /** Start capturing + processing mic audio */
    start,
    /** Stop and release all resources */
    stop,
    /** Mute/unmute mic input without stopping */
    setMuted,
    /** Whether the pipeline is active */
    isRunning,
    /**
     * Active processing mode:
     *   "idle"    — not started
     *   "loading" — initializing
     *   "rnnoise" — ML-based noise suppression (best quality)
     *   "dsp"     — Web Audio DSP fallback (good quality)
     *   "error"   — something went wrong
     */
    status,
    /**
     * The processed MediaStream — use this instead of the raw mic stream.
     * Pipe to a <video> element, WebRTC peer, MediaRecorder, etc.
     */
    get cleanStream() {
      return cleanStreamRef.current;
    },
  };
}


/* ─────────────────────────────────────────────────────────────────────────────
   CRA / Webpack users — manual setup (skip if you're on Vite)
   ─────────────────────────────────────────────────────────────────────────────

   1. Copy the worklet file into your public folder:
        cp node_modules/@timephy/rnnoise-wasm/dist/NoiseSuppressorWorklet.js public/

   2. Replace the loadWorkletDeps() function above with:

        async function loadWorkletDeps() {
          const mod = await import("@timephy/rnnoise-wasm");
          return {
            workletUrl: "/NoiseSuppressorWorklet.js",
            WorkletName: mod.NoiseSuppressorWorklet_Name,
          };
        }

   That's it — no other changes needed.
   ───────────────────────────────────────────────────────────────────────────── */


/* ─────────────────────────────────────────────────────────────────────────────
   Example usage in a component
   ─────────────────────────────────────────────────────────────────────────────

   import { useAudioEnhance } from "./hooks/use-audio-enhance";

   function MicButton() {
     const { start, stop, isRunning, status, cleanStream } = useAudioEnhance();

     const handleStart = async () => {
       await start();
       // cleanStream is now a denoised MediaStream
       // e.g. pipe to a MediaRecorder:
       // const recorder = new MediaRecorder(cleanStream);
     };

     return (
       <div>
         <button onClick={isRunning ? stop : handleStart}>
           {isRunning ? "Stop" : "Start Mic"}
         </button>
         <p>Mode: {status}</p>
       </div>
     );
   }
   ───────────────────────────────────────────────────────────────────────────── */