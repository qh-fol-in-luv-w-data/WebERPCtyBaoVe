"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type TorchCaps = MediaTrackCapabilities & { torch?: boolean };

export function useCamera(active: boolean) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [state, setState] = useState<"idle" | "starting" | "ready" | "error">(active ? "starting" : "idle");
  const [torch, setTorch] = useState({ supported: false, on: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const request = navigator.mediaDevices?.getUserMedia
      ? navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false })
      : Promise.reject(new Error("Thiết bị không hỗ trợ camera"));
    request
      .then(async (stream) => {
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) { video.srcObject = stream; await video.play().catch(() => undefined); }
        const caps = stream.getVideoTracks()[0]?.getCapabilities?.() as TorchCaps | undefined;
        setTorch({ supported: Boolean(caps?.torch), on: false });
        setState("ready");
      })
      .catch(() => { if (!cancelled) setState("error"); });
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [active, attempt]);

  const toggleTorch = useCallback(async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const on = !torch.on;
    await track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] }).catch(() => undefined);
    setTorch((t) => ({ ...t, on }));
  }, [torch.on]);

  return { videoRef, state, torch, toggleTorch, retry: () => { setState("starting"); setAttempt((a) => a + 1); } };
}
