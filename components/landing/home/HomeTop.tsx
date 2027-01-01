"use client";

import { useEffect, useRef, useState } from "react";

import { CHAPTERS, END, draw, loadImages, setFonts, sunrise } from "./explainer";
import css from "./home.module.css";

const PLAY = "M5 3l16 9-16 9z";
const PAUSE = "M5 3h5v18H5zM14 3h5v18h-5z";
/** The frame shown before anyone presses play: all five teams formed. */
const POSTER = 24.8;

type Player = { toggle: () => void; restart: () => void; chapter: (i: number) => void };

function fit(canvas: HTMLCanvasElement) {
  const d = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.round(canvas.clientWidth * d);
  const h = Math.round(canvas.clientHeight * d);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  return d;
}

/** The sunrise hero and the 45 second explainer, which share one animation loop. */
export function HomeTop() {
  const skyRef = useRef<HTMLCanvasElement>(null);
  const filmRef = useRef<HTMLCanvasElement>(null);
  const barsRef = useRef<(HTMLElement | null)[]>([]);
  const player = useRef<Player | null>(null);
  const [playing, setPlaying] = useState(false);
  const [covered, setCovered] = useState(true);
  const [current, setCurrent] = useState(-1);

  useEffect(() => {
    const sky = skyRef.current;
    const film = filmRef.current;
    const sc = sky?.getContext("2d");
    const fc = film?.getContext("2d");
    if (!sky || !film || !sc || !fc) return;

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let t = POSTER;
    let run = false;
    let fresh = true;
    let touched = false;
    let skySeen = true;
    let clock = 3;
    let last = performance.now();
    let frame = 0;

    const paintSky = () => {
      const d = fit(sky);
      sc.setTransform(d, 0, 0, d, 0, 0);
      sunrise(sc, sky.clientWidth, sky.clientHeight, clock, { sunX: sky.clientWidth < 700 ? 0.62 : 0.76 });
    };
    const paintFilm = () => {
      fit(film);
      draw(fc, film.width, film.height, t);
      let now = -1;
      CHAPTERS.forEach((ch, i) => {
        const end = CHAPTERS[i + 1]?.t ?? END;
        const bar = barsRef.current[i];
        if (bar) bar.style.width = `${fresh ? 0 : Math.max(0, Math.min(1, (t - ch.t) / (end - ch.t))) * 100}%`;
        if (!fresh && t >= ch.t && t < end) now = i;
      });
      setCurrent(now);
    };
    const sync = () => {
      setPlaying(run);
      setCovered(!run && (fresh || t >= END));
      paintFilm();
    };
    const restart = () => {
      touched = true;
      if (calm.matches) return;
      t = 0;
      fresh = false;
      run = true;
      sync();
    };
    player.current = {
      restart,
      toggle: () => {
        touched = true;
        if (fresh || t >= END) {
          t = 0;
          fresh = false;
          run = true;
        } else run = !run;
        sync();
      },
      // With reduced motion on, the steps work as a slideshow of stills.
      chapter: (i) => {
        touched = true;
        fresh = false;
        run = !calm.matches;
        t = calm.matches ? CHAPTERS[i].still : CHAPTERS[i].t;
        sync();
      },
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (skySeen && !calm.matches) {
        clock += dt;
        paintSky();
      }
      if (run) {
        t += dt;
        if (t >= END) {
          t = END;
          run = false;
          sync();
        } else paintFilm();
      }
      frame = requestAnimationFrame(loop);
    };

    const skyWatch = new IntersectionObserver((e) => {
      skySeen = e[0].isIntersecting;
    });
    const filmWatch = new IntersectionObserver(
      (e) => {
        if (e[0].isIntersecting && !touched) restart();
      },
      { threshold: 0.75 },
    );
    const resize = new ResizeObserver(() => {
      paintSky();
      paintFilm();
    });
    skyWatch.observe(sky);
    filmWatch.observe(film);
    resize.observe(sky);
    resize.observe(film);

    const styles = getComputedStyle(document.body);
    const display = `${styles.getPropertyValue("--font-oswald") || "Oswald"}, sans-serif`;
    const text = `${styles.getPropertyValue("--font-inter") || "Inter"}, sans-serif`;
    setFonts(display, text);
    void Promise.allSettled([
      loadImages(),
      ...[`700 40px ${display}`, `600 40px ${display}`, `500 40px ${text}`, `600 40px ${text}`].map((f) =>
        document.fonts.load(f),
      ),
    ]).then(paintFilm);
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      skyWatch.disconnect();
      filmWatch.disconnect();
      resize.disconnect();
      player.current = null;
    };
  }, []);

  return (
    <>
      <header className={css.hero}>
        <canvas ref={skyRef} aria-hidden="true" />
        <div className={css.in}>
          <h1>
            <span>Run your race.</span>
            <span>Your race, your pace.</span>
          </h1>
          <p>
            Everyone runs together. Then your finish time puts you on one of five teams, and every team has its own
            podium.
          </p>
          <div className={css.row}>
            <a className={`${css.btn} ${css.dark}`} href="#how" onClick={() => player.current?.restart()}>
              Watch how it works
            </a>
            <a className={`${css.btn} ${css.line}`} href="#land">
              See where you&apos;d land
            </a>
          </div>
          <a className={css.more} href="#first">
            Tell me when the first race is set
          </a>
        </div>
      </header>

      <section id="how" className={css.how}>
        <div className={css.in}>
          <h2>How it works, in 45 seconds</h2>
          <div className={`${css.screen} ${covered ? "" : css.on}`}>
            <canvas
              ref={filmRef}
              className={css.film}
              role="img"
              aria-label="Animation: 100 runners start together and finish at their own pace. The first five finishers fill the Alpha podium. Bravo through Echo are set when the last runner finishes, so there is no line to see and no way to sandbag. Alpha has 10 runners, Bravo 16, Charlie 27, Delta 32 and Echo 15. Each team has its own podium, first to fifth. One runner finishes 29th overall and 3rd on Team Charlie."
              onClick={() => player.current?.toggle()}
            />
            <button
              type="button"
              className={css.big}
              aria-label="Play the explainer"
              onClick={() => player.current?.toggle()}
            >
              <svg viewBox="0 0 24 24" fill="#0b2236" aria-hidden="true">
                <path d={PLAY} />
              </svg>
            </button>
          </div>
          <div className={css.steps}>
            <button
              type="button"
              className={css.play}
              aria-label={playing ? "Pause" : "Play"}
              onClick={() => player.current?.toggle()}
            >
              <svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
                <path d={playing ? PAUSE : PLAY} />
              </svg>
            </button>
            {CHAPTERS.map((ch, i) => (
              <button
                key={ch.name}
                type="button"
                className={i === current ? css.now : undefined}
                onClick={() => player.current?.chapter(i)}
              >
                <i>
                  <b
                    ref={(el) => {
                      barsRef.current[i] = el;
                    }}
                  />
                </i>
                {ch.name}
              </button>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
