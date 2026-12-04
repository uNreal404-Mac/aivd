"use client";

import { Maximize, Minimize, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import "./unified-video-player.css";

function clock(seconds: number) {
  const value = Number.isFinite(seconds) ? Math.floor(seconds) : 0;
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}

export function UnifiedVideoPlayer({ url, zh, autoPlay = false, loop = false, startMuted = false, hoverPlay = false, className = "" }: {
  url: string; zh: boolean; autoPlay?: boolean; loop?: boolean; startMuted?: boolean; hoverPlay?: boolean; className?: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(startMuted);
  const [volume, setVolume] = useState(0.3);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    if (video.current) video.current.volume = volume;
  }, [url, volume]);
  useEffect(() => {
    const update = () => setFullscreen(document.fullscreenElement === frame.current);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);

  const togglePlay = () => {
    const player = video.current;
    if (!player) return;
    if (player.paused) void player.play().catch(() => setPlaying(false));
    else player.pause();
  };
  const toggleFullscreen = () => {
    if (document.fullscreenElement === frame.current) void document.exitFullscreen().catch(() => {});
    else void frame.current?.requestFullscreen().catch(() => {});
  };

  return <div ref={frame} className={`uvp ${className}`}
    onMouseEnter={() => { if (hoverPlay) void video.current?.play().catch(() => {}); }}
    onMouseLeave={() => { if (hoverPlay) video.current?.pause(); }}>
    <video ref={video} className="uvp-video" src={url} muted={muted} autoPlay={autoPlay} loop={loop} playsInline preload="metadata" draggable={false}
      onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
      onLoadedMetadata={(event) => { event.currentTarget.volume = volume; setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0); }}
      onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)} />
    <div className="uvp-controls nodrag nowheel" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
      <button type="button" onClick={togglePlay} aria-label={playing ? zh ? "暂停" : "Pause" : zh ? "播放" : "Play"}>
        {playing ? <Pause size={16} fill="currentColor"/> : <Play size={16} fill="currentColor"/>}
      </button>
      <input className="uvp-progress" type="range" min={0} max={duration || 1} step={0.01} value={Math.min(position, duration || 1)}
        aria-label={zh ? "播放进度" : "Playback progress"} onChange={(event) => { if (video.current) video.current.currentTime = Number(event.target.value); setPosition(Number(event.target.value)); }}/>
      <time>{clock(position)} / {clock(duration)}</time>
      <div className="uvp-volume-wrap">
        <div className="uvp-volume-pop"><input type="range" min={0} max={1} step={0.01} value={volume} aria-label={zh ? "音量" : "Volume"}
          onChange={(event) => { const next = Number(event.target.value); setVolume(next); setMuted(next === 0); }}/></div>
        <button type="button" onClick={() => setMuted((value) => !value)} aria-label={muted ? zh ? "开启声音" : "Unmute" : zh ? "静音" : "Mute"}>
          {muted || volume === 0 ? <VolumeX size={17}/> : <Volume2 size={17}/>}
        </button>
      </div>
      <button type="button" onClick={toggleFullscreen} aria-label={fullscreen ? zh ? "退出全屏" : "Exit fullscreen" : zh ? "全屏" : "Fullscreen"}>
        {fullscreen ? <Minimize size={16}/> : <Maximize size={16}/>}
      </button>
    </div>
  </div>;
}
