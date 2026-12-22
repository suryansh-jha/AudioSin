import { useEffect, useRef, useState } from "react";
import WaveSurfer from "wavesurfer.js";
import { Play, Pause } from "lucide-react";
import api from "../api/api";

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
}

// Audio is downloaded only when the user requests playback.
// streamUrl is optional and supports evaluation query recordings.
function WaveformPlayer({ assetId, duration, streamUrl }) {
  const containerRef = useRef(null);
  const wavesurferRef = useRef(null);
  const controllerRef = useRef(null);
  const objectUrlRef = useRef(null);
  const loadingRef = useRef(false);
  const generationRef = useRef(0);

  const [isReady, setIsReady] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [loadError, setLoadError] = useState("");

  const url = streamUrl || (assetId ? `/assets/${assetId}/stream` : null);

  useEffect(() => {
    if (!containerRef.current || !url) return;

    const generation = ++generationRef.current;

    setIsReady(false);
    setIsLoading(false);
    setIsPlaying(false);
    setCurrentTime(0);
    setLoadError("");

    loadingRef.current = false;

    const wavesurfer = WaveSurfer.create({
      container: containerRef.current,
      height: 42,
      waveColor: "#333333",
      progressColor: "#72ff70",
      cursorColor: "#00ff41",
      barWidth: 2,
      barGap: 2,
      barRadius: 2,
      normalize: true
    });

    wavesurferRef.current = wavesurfer;

    wavesurfer.on("ready", () => {
      if (generation !== generationRef.current) return;
      setIsReady(true);
      setIsLoading(false);
      loadingRef.current = false;

      wavesurfer.play().catch(() => {
        setLoadError("Could not start playback");
      });
    });

    wavesurfer.on("play", () => {
      if (generation === generationRef.current) setIsPlaying(true);
    });

    wavesurfer.on("pause", () => {
      if (generation === generationRef.current) setIsPlaying(false);
    });

    wavesurfer.on("audioprocess", () => {
      if (generation === generationRef.current) {
        setCurrentTime(wavesurfer.getCurrentTime());
      }
    });

    wavesurfer.on("seeking", () => {
      if (generation === generationRef.current) {
        setCurrentTime(wavesurfer.getCurrentTime());
      }
    });

    wavesurfer.on("finish", () => {
      if (generation === generationRef.current) {
        setIsPlaying(false);
        setCurrentTime(0);
      }
    });

    wavesurfer.on("error", () => {
      if (generation === generationRef.current) {
        setLoadError("Audio unavailable");
        setIsLoading(false);
        loadingRef.current = false;
      }
    });

    return () => {
      generationRef.current += 1;

      controllerRef.current?.abort();
      controllerRef.current = null;

      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }

      loadingRef.current = false;
      wavesurfer.destroy();

      if (wavesurferRef.current === wavesurfer) {
        wavesurferRef.current = null;
      }
    };
  }, [url]);

  async function togglePlayback() {
    const wavesurfer = wavesurferRef.current;

    if (!wavesurfer || !url || loadingRef.current) return;

    if (isReady) {
      try {
        await wavesurfer.playPause();
      } catch {
        setLoadError("Could not start playback");
      }
      return;
    }

    // First click: fetch the audio through the authenticated API.
    loadingRef.current = true;
    setIsLoading(true);
    setLoadError("");

    const generation = generationRef.current;
    const controller = new AbortController();

    controllerRef.current = controller;

    try {
      const response = await api.get(url, {
        responseType: "blob",
        signal: controller.signal
      });

      if (generation !== generationRef.current || controller.signal.aborted) {
        return;
      }

      const objectUrl = URL.createObjectURL(response.data);
      objectUrlRef.current = objectUrl;

      await wavesurfer.load(objectUrl);
    } catch (error) {
      if (
        generation !== generationRef.current ||
        controller.signal.aborted ||
        error.name === "CanceledError"
      ) {
        return;
      }

      setLoadError("Audio unavailable");
      setIsLoading(false);
      loadingRef.current = false;
    }
  }

  return (
    <div className="bg-brand-dark border border-outline-variant rounded-lg p-3">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={togglePlayback}
          disabled={!url || isLoading}
          aria-label={
            isLoading
              ? "Loading audio"
              : isPlaying
                ? "Pause audio"
                : "Play audio"
          }
          className="w-9 h-9 rounded-full bg-brand-green text-brand-dark flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed shrink-0 hover:bg-brand-green/90 transition-colors"
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current translate-x-0.5" />
          )}
        </button>

        <div className="flex-1 min-w-0">
          <div ref={containerRef} className="w-full" />
        </div>

        <div className="font-mono text-[10px] text-on-surface-variant w-20 text-right shrink-0">
          {loadError ||
            (isLoading
              ? "Loading..."
              : `${formatTime(currentTime)} / ${formatTime(duration)}`)}
        </div>
      </div>
    </div>
  );
}

export default WaveformPlayer;