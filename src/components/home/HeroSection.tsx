import { useEffect, useState, type SyntheticEvent } from 'react';
import { Link } from 'react-router-dom';
import './HeroSection.css';

const START_AT = 2; // seconds — matches the poster frame (skip dark intro)

// background hero clips — one is picked at random on every page load
const HERO_CLIPS = [
  {
    video: `${process.env.PUBLIC_URL}/assests/nothing.mp4?v=4`,
    poster: `${process.env.PUBLIC_URL}/assests/nothing-poster.jpg?v=4`,
  },
];

const randomClip = () => HERO_CLIPS[Math.floor(Math.random() * HERO_CLIPS.length)];

export default function Hero() {
  const [clip] = useState(randomClip);
  const [videoReady, setVideoReady] = useState(false);
  const [videoEnabled, setVideoEnabled] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  // Respect users who ask the OS to reduce motion: keep the still poster.
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduceMotion(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  // Let the poster paint first, then attach the video once the browser is idle.
  useEffect(() => {
    if (reduceMotion) return;

    const start = () => setVideoEnabled(true);
    const requestIdle = (window as any).requestIdleCallback;
    if (requestIdle) {
      const id = requestIdle(start, { timeout: 1500 });
      return () => (window as any).cancelIdleCallback?.(id);
    }

    const id = window.setTimeout(start, 400);
    return () => window.clearTimeout(id);
  }, [reduceMotion]);

  const handleLoadedMetadata = (e: SyntheticEvent<HTMLVideoElement>) => {
    const video = e.currentTarget;
    if (video.currentTime < START_AT) {
      video.currentTime = START_AT;
    }
  };

  return (
    <div className="hp-root">
      <h1 className="sr-only">UOM Store — shop phones, laptops, tablets and audio</h1>
      <section className="hp-hero">
        <Link to="/search" className="hp-hero-hit" aria-label="Shop all products">
          {(!videoReady || !videoEnabled) && (
            <img className="hp-hero-poster" src={clip.poster} alt="" />
          )}
          {videoEnabled && (
            <video
              key={clip.video}
              className="hp-hero-video"
              src={clip.video}
              poster={clip.poster}
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
              onLoadedMetadata={handleLoadedMetadata}
              onCanPlay={() => setVideoReady(true)}
            />
          )}
        </Link>

        <div className="hp-hero-cta-wrap">
          <Link to="/search" className="hp-hero-cta">
            Shop All
          </Link>
        </div>
      </section>
    </div>
  );
}
