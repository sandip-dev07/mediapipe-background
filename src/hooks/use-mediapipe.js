import { useEffect, useRef, useCallback, useState } from "react";
import { SelfieSegmentation } from "@mediapipe/selfie_segmentation";
import { Camera } from "@mediapipe/camera_utils";

export function useMediaPipe({ onStatusChange } = {}) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const segmenterRef = useRef(null);
  const mpCameraRef = useRef(null);
  const offscreenRef = useRef(null);
  const blurCanvasRef = useRef(null);
  const currentBgRef = useRef("blur");
  const smoothRef = useRef(5);
  const blurAmtRef = useRef(10);

  const [isRunning, setIsRunning] = useState(false);

  const setCurrentBg = useCallback((bg) => {
    currentBgRef.current = bg;
  }, []);

  const setSmooth = useCallback((v) => {
    smoothRef.current = v;
  }, []);

  const setBlurAmt = useCallback((v) => {
    blurAmtRef.current = v;
  }, []);

  const onResults = useCallback((results) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = results.image.width;
    const h = results.image.height;
    canvas.width = w;
    canvas.height = h;

    if (!offscreenRef.current || offscreenRef.current.width !== w) {
      offscreenRef.current = document.createElement("canvas");
      offscreenRef.current.width = w;
      offscreenRef.current.height = h;
      blurCanvasRef.current = document.createElement("canvas");
      blurCanvasRef.current.width = w;
      blurCanvasRef.current.height = h;
    }

    const smooth = smoothRef.current;
    const blurAmt = blurAmtRef.current;
    const bg = currentBgRef.current;

    ctx.clearRect(0, 0, w, h);

    if (bg === "none") {
      ctx.drawImage(results.image, 0, 0, w, h);
      return;
    }

    if (bg === "blur") {
      const blurCtx = blurCanvasRef.current.getContext("2d");
      blurCtx.filter = `blur(${blurAmt}px)`;
      blurCtx.drawImage(results.image, 0, 0, w, h);
      blurCtx.filter = "none";
      ctx.drawImage(blurCanvasRef.current, 0, 0, w, h);
    } else {
      ctx.drawImage(bg, 0, 0, w, h);
    }

    const maskCanvas = document.createElement("canvas");
    maskCanvas.width = w;
    maskCanvas.height = h;
    const maskCtx = maskCanvas.getContext("2d");
    maskCtx.drawImage(results.image, 0, 0, w, h);
    maskCtx.globalCompositeOperation = "destination-in";
    maskCtx.filter = smooth > 0 ? `blur(${smooth}px)` : "none";
    maskCtx.drawImage(results.segmentationMask, 0, 0, w, h);
    maskCtx.filter = "none";

    ctx.drawImage(maskCanvas, 0, 0, w, h);
  }, []);

  const startCamera = useCallback(async () => {
    onStatusChange?.("loading");

    if (!segmenterRef.current) {
      const seg = new SelfieSegmentation({
        locateFile: (f) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${f}`,
      });
      seg.setOptions({ modelSelection: 1, selfieMode: true });
      seg.onResults(onResults);
      segmenterRef.current = seg;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720 },
      });
      const video = videoRef.current;
      video.srcObject = stream;

      mpCameraRef.current = new Camera(video, {
        onFrame: async () => {
          await segmenterRef.current.send({ image: video });
        },
        width: 1280,
        height: 720,
      });
      await mpCameraRef.current.start();

      setIsRunning(true);
      onStatusChange?.("live");
    } catch (err) {
      onStatusChange?.("error");
      alert("Camera error: " + err.message);
    }
  }, [onResults, onStatusChange]);

  const stopCamera = useCallback(() => {
    if (mpCameraRef.current) {
      mpCameraRef.current.stop();
      mpCameraRef.current = null;
    }
    if (videoRef.current?.srcObject) {
      videoRef.current.srcObject.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setIsRunning(false);
    onStatusChange?.("offline");
  }, [onStatusChange]);

  const captureFrame = useCallback(() => {
    if (!canvasRef.current) return;
    const link = document.createElement("a");
    link.download = `capture_${Date.now()}.png`;
    link.href = canvasRef.current.toDataURL("image/png");
    link.click();
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  return {
    videoRef,
    canvasRef,
    isRunning,
    startCamera,
    stopCamera,
    captureFrame,
    setCurrentBg,
    setSmooth,
    setBlurAmt,
  };
}