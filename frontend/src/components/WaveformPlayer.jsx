import { useEffect, useRef, useState } from "react";
import WaveSurfer from "wavesurfer.js";
import { Play, Pause } from "lucide-react";

function formatTime(seconds) {
  if (!seconds || Number.isNaN(seconds)) return "0:00";

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
}

function WaveformPlayer({ src, duration }) {
  const containerRef = useRef(null);
  const wavesurferRef = useRef(null);

  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    if (!containerRef.current || !src) return;

    const wavesurfer = WaveSurfer.create({
      container: containerRef.current,
      url: src,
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
      setIsReady(true);
    });

    wavesurfer.on("audioprocess", () => {
      setCurrentTime(wavesurfer.getCurrentTime());
    });

    wavesurfer.on("seek", () => {
      setCurrentTime(wavesurfer.getCurrentTime());
    });

    wavesurfer.on("finish", () => {
      setIsPlaying(false);
      setCurrentTime(0);
    });

    return () => {
      wavesurfer.destroy();
      wavesurferRef.current = null;
      setIsReady(false);
      setIsPlaying(false);
      setCurrentTime(0);
    };
  }, [src]);

  function togglePlayback() {
    if (!wavesurferRef.current || !isReady) return;

    wavesurferRef.current.playPause();
    setIsPlaying(wavesurferRef.current.isPlaying());
  }

  return (
    <div className="bg-brand-dark border border-outline-variant rounded-lg p-3">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={togglePlayback}
          disabled={!isReady}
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
          {formatTime(currentTime)} / {formatTime(duration)}
        </div>
      </div>
    </div>
  );
}

export default WaveformPlayer;