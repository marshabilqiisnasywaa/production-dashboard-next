"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { FaceDetector } from "@mediapipe/tasks-vision";

export type DetectorStatus = "off" | "loading" | "ready" | "error";
export type DetectFeedback =
  | "idle"
  | "holding"
  | "multiple"
  | "too_far"
  | "off_center"
  | "wait_exit";

interface UseAutoFaceDetectOptions {
  videoRef: RefObject<HTMLVideoElement | null>;
  enabled: boolean;
  cameraReady: boolean;
  scanning: boolean;
  hasOverlay: boolean;
  lastResultOk: boolean | null;
  sessionKey: number | null;
  onTrigger: () => void;
}

const DETECT_INTERVAL_MS = 180;
const STABLE_HOLD_MS = 450;
const FAIL_COOLDOWN_MS = 1200;
const EMPTY_FRAMES_TO_CLEAR = 2;
const MIN_FACE_WIDTH_RATIO = 0.16;
const MIN_CENTER_X = 0.22;
const MAX_CENTER_X = 0.78;
const MIN_CENTER_Y = 0.15;
const MAX_CENTER_Y = 0.85;

const WASM_ROOT = "/mediapipe/wasm";
const MODEL_PATH = "/mediapipe/models/blaze_face_short_range.tflite";

async function loadFaceDetector(delegate: "GPU" | "CPU"): Promise<FaceDetector> {
  const { FaceDetector: MediaPipeFaceDetector, FilesetResolver } = await import("@mediapipe/tasks-vision");
  const vision = await FilesetResolver.forVisionTasks(WASM_ROOT);
  return MediaPipeFaceDetector.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: MODEL_PATH,
      delegate,
    },
    runningMode: "VIDEO",
    minDetectionConfidence: 0.65,
  });
}

export function useAutoFaceDetect({
  videoRef,
  enabled,
  cameraReady,
  scanning,
  hasOverlay,
  lastResultOk,
  sessionKey,
  onTrigger,
}: UseAutoFaceDetectOptions) {
  const [status, setStatus] = useState<DetectorStatus>(enabled ? "loading" : "off");
  const [feedback, setFeedback] = useState<DetectFeedback>("idle");

  const detectorRef = useRef<FaceDetector | null>(null);
  const delegateRef = useRef<"GPU" | "CPU">("GPU");
  const onTriggerRef = useRef(onTrigger);
  onTriggerRef.current = onTrigger;

  const active = enabled && cameraReady && !scanning && !hasOverlay && sessionKey !== null;
  const activeRef = useRef(active);
  activeRef.current = active;

  const stableSinceRef = useRef<number | null>(null);
  const waitExitRef = useRef(false);
  const emptyFramesRef = useRef(0);
  const cooldownUntilRef = useRef(0);
  const lastOutcomeRef = useRef<"ok" | "fail" | null>(null);
  const prevOverlayRef = useRef(hasOverlay);
  const lastTimestampRef = useRef(0);
  const recoveringRef = useRef(false);

  useEffect(() => {
    if (lastResultOk !== null) {
      lastOutcomeRef.current = lastResultOk ? "ok" : "fail";
    }
  }, [lastResultOk]);

  useEffect(() => {
    if (scanning) {
      stableSinceRef.current = null;
      cooldownUntilRef.current = 0;
    }
  }, [scanning]);

  useEffect(() => {
    const wasOpen = prevOverlayRef.current;
    prevOverlayRef.current = hasOverlay;
    if (wasOpen && !hasOverlay) {
      if (lastOutcomeRef.current === "fail") {
        waitExitRef.current = false;
        cooldownUntilRef.current = Date.now() + FAIL_COOLDOWN_MS;
      } else {
        waitExitRef.current = true;
        emptyFramesRef.current = 0;
      }
      lastOutcomeRef.current = null;
    }
  }, [hasOverlay]);

  useEffect(() => {
    waitExitRef.current = false;
    stableSinceRef.current = null;
    emptyFramesRef.current = 0;
    cooldownUntilRef.current = 0;
    lastOutcomeRef.current = null;
    setFeedback("idle");
  }, [sessionKey, enabled]);

  useEffect(() => {
    if (!enabled) {
      setStatus("off");
      setFeedback("idle");
      return;
    }

    let cancelled = false;
    let loaded: FaceDetector | null = null;
    setStatus("loading");

    async function init() {
      try {
        try {
          loaded = await loadFaceDetector("GPU");
          delegateRef.current = "GPU";
        } catch {
          loaded = await loadFaceDetector("CPU");
          delegateRef.current = "CPU";
        }
        if (cancelled) {
          loaded.close();
          return;
        }
        detectorRef.current = loaded;
        setStatus("ready");
      } catch {
        if (!cancelled) {
          detectorRef.current = null;
          setStatus("error");
          setFeedback("idle");
        }
      }
    }

    void init();

    return () => {
      cancelled = true;
      const current = detectorRef.current;
      detectorRef.current = null;
      if (current) {
        current.close();
      } else if (loaded) {
        loaded.close();
      }
    };
  }, [enabled]);

  useEffect(() => {
    if (!active || status !== "ready") {
      stableSinceRef.current = null;
      setFeedback("idle");
      return;
    }

    const timer = window.setInterval(() => {
      if (!activeRef.current || document.hidden || recoveringRef.current) return;
      const video = videoRef.current;
      const detector = detectorRef.current;
      if (!video || !detector || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
        return;
      }

      const timestamp = Math.max(lastTimestampRef.current + 1, Math.round(performance.now()));
      lastTimestampRef.current = timestamp;

      let detections;
      try {
        detections = detector.detectForVideo(video, timestamp).detections;
      } catch {
        if (delegateRef.current === "GPU") {
          recoveringRef.current = true;
          detector.close();
          detectorRef.current = null;
          void loadFaceDetector("CPU")
            .then((cpuDetector) => {
              detectorRef.current = cpuDetector;
              delegateRef.current = "CPU";
            })
            .catch(() => {
              setStatus("error");
            })
            .finally(() => {
              recoveringRef.current = false;
            });
        } else {
          setStatus("error");
        }
        return;
      }

      if (detections.length === 0) {
        stableSinceRef.current = null;
        emptyFramesRef.current += 1;
        if (waitExitRef.current && emptyFramesRef.current >= EMPTY_FRAMES_TO_CLEAR) {
          waitExitRef.current = false;
        }
        setFeedback("idle");
        return;
      }

      emptyFramesRef.current = 0;

      if (waitExitRef.current) {
        stableSinceRef.current = null;
        setFeedback("wait_exit");
        return;
      }

      if (Date.now() < cooldownUntilRef.current) {
        stableSinceRef.current = null;
        setFeedback("idle");
        return;
      }

      if (detections.length > 1) {
        stableSinceRef.current = null;
        setFeedback("multiple");
        return;
      }

      const box = detections[0]?.boundingBox;
      if (!box) {
        stableSinceRef.current = null;
        setFeedback("idle");
        return;
      }

      const widthRatio = box.width / video.videoWidth;
      if (widthRatio < MIN_FACE_WIDTH_RATIO) {
        stableSinceRef.current = null;
        setFeedback("too_far");
        return;
      }

      const centerX = (box.originX + box.width / 2) / video.videoWidth;
      const centerY = (box.originY + box.height / 2) / video.videoHeight;
      if (
        centerX < MIN_CENTER_X ||
        centerX > MAX_CENTER_X ||
        centerY < MIN_CENTER_Y ||
        centerY > MAX_CENTER_Y
      ) {
        stableSinceRef.current = null;
        setFeedback("off_center");
        return;
      }

      const now = Date.now();
      if (stableSinceRef.current === null) {
        stableSinceRef.current = now;
        setFeedback("holding");
        return;
      }

      if (now - stableSinceRef.current >= STABLE_HOLD_MS) {
        stableSinceRef.current = null;
        setFeedback("idle");
        onTriggerRef.current();
        return;
      }

      setFeedback("holding");
    }, DETECT_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [active, status, videoRef]);

  return {
    detectorStatus: status,
    feedback,
    isFaceHolding: active && status === "ready" && feedback === "holding",
  };
}
