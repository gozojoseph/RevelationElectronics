"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

/** How far the lamp can move down (px). */
const MAX_PULL = 92;
/** The pull distance that switches the light (px). */
const SWITCH_AT = 46;
/** Cord length when the lamp hangs still (px). */
const CORD_BASE = 132;

/** Draws the coiled cord as a smooth wave that runs from top to bottom. */
function coilPath(height: number, turns = 7): string {
  const cx = 22;
  const amp = 8;
  const steps = turns * 20;
  let d = "";
  for (let i = 0; i <= steps; i += 1) {
    const t = (i / steps) * turns * Math.PI * 2;
    const x = cx + amp * Math.sin(t);
    const y = (i / steps) * height;
    d += `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

/**
 * A pendant lamp in the hero. Hold it and drag it down to switch the light.
 * A second pull switches the light off. The light also clears up the photo
 * behind the hero copy.
 */
export function HeroLamp() {
  const [on, setOn] = useState(false);
  const [pull, setPull] = useState(0);
  const [used, setUsed] = useState(false);

  const root = useRef<HTMLDivElement | null>(null);
  const section = useRef<HTMLElement | null>(null);
  const frame = useRef<number | null>(null);
  const pullRef = useRef(0);
  const drag = useRef({ active: false, startY: 0, from: 0, moved: false });

  const setPullValue = useCallback((value: number) => {
    pullRef.current = value;
    setPull(value);
  }, []);

  const toggle = useCallback(() => {
    setOn((value) => !value);
    setUsed(true);
  }, []);

  useEffect(() => {
    section.current = root.current?.closest("section") ?? null;
    return () => {
      if (section.current) section.current.dataset.light = "off";
    };
  }, []);

  useEffect(() => {
    if (section.current) section.current.dataset.light = on ? "on" : "off";
  }, [on]);

  // Spring the lamp back to its resting place after a pull.
  const settle = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPullValue(0);
      return;
    }
    let value = pullRef.current;
    let velocity = 0;
    const step = () => {
      velocity = (velocity - value * 0.18) * 0.86;
      value += velocity;
      if (Math.abs(value) < 0.5 && Math.abs(velocity) < 0.5) {
        setPullValue(0);
        frame.current = null;
        return;
      }
      setPullValue(value);
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, [setPullValue]);

  useEffect(() => {
    return () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, []);

  function onPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    if (frame.current !== null) {
      cancelAnimationFrame(frame.current);
      frame.current = null;
    }
    drag.current = { active: true, startY: event.clientY, from: pullRef.current, moved: false };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // The pointer can end before capture starts. The drag still works without it.
    }
  }

  function onPointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!drag.current.active) return;
    const dy = event.clientY - drag.current.startY;
    if (Math.abs(dy) > 4) drag.current.moved = true;
    setPullValue(Math.max(-16, Math.min(MAX_PULL, drag.current.from + dy)));
  }

  function onPointerUp() {
    if (!drag.current.active) return;
    drag.current.active = false;
    if (drag.current.moved && pullRef.current >= SWITCH_AT) toggle();
    settle();
  }

  function onClick() {
    if (drag.current.moved) {
      drag.current.moved = false;
      return;
    }
    toggle();
  }

  const cordHeight = Math.max(60, CORD_BASE + pull);
  const ready = pull >= SWITCH_AT;

  return (
    <div
      ref={root}
      className="pointer-events-none absolute top-0 right-[4%] z-20 hidden flex-col items-center select-none sm:flex lg:right-[11%]"
    >
      {/* Ceiling mount */}
      <div className="h-2 w-14 rounded-b-sm bg-gradient-to-b from-navy-700 to-navy-950 ring-1 ring-white/10" />
      <div className="h-1.5 w-6 bg-navy-900" />

      {/* Coiled cord: it stretches while you pull */}
      <svg
        width="44"
        height={cordHeight}
        viewBox={`0 0 44 ${cordHeight}`}
        fill="none"
        aria-hidden="true"
        className="overflow-visible"
      >
        <defs>
          <linearGradient id="lamp-cord" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8f5d0d" />
            <stop offset="0.5" stopColor="#f7c024" />
            <stop offset="1" stopColor="#b07807" />
          </linearGradient>
        </defs>
        <path
          d={coilPath(cordHeight)}
          stroke="url(#lamp-cord)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <button
        type="button"
        onClick={onClick}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        aria-pressed={on}
        aria-label={on ? "Pull the lamp down to switch the light off" : "Pull the lamp down to switch the light on"}
        className="pointer-events-auto relative flex cursor-grab touch-none flex-col items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-400 active:cursor-grabbing"
        style={{ touchAction: "none" }}
      >
        {/* Warm glow that fills the lamp area when the light is on */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-6 left-1/2 -z-10 h-80 w-80 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,214,102,0.5),rgba(255,197,56,0)_65%)] blur-md transition-opacity duration-700 ${
            on ? "opacity-100" : "opacity-0"
          }`}
        />
        {/* Light cone that falls on the photo below the lamp */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-24 left-1/2 -z-10 h-72 w-80 -translate-x-1/2 bg-gradient-to-b from-gold-300/30 via-gold-300/10 to-transparent blur-2xl transition-opacity duration-700 [clip-path:polygon(42%_0,58%_0,100%_100%,0_100%)] ${
            on ? "opacity-100" : "opacity-0"
          }`}
        />

        {/* Socket and shade top */}
        <span className="h-4 w-12 rounded-t-md bg-gradient-to-b from-navy-700 to-navy-900 ring-1 ring-white/10" />
        <span className="h-7 w-11 rounded-md bg-gradient-to-b from-gold-700 via-gold-400 to-gold-700 shadow-[inset_0_-2px_3px_rgba(0,0,0,0.35)]" />
        <span className="h-1.5 w-9 bg-navy-900/80" />

        {/* Bulb */}
        <span
          className={`relative h-16 w-12 rounded-t-[0.9rem] rounded-b-full ring-1 transition duration-500 ${
            on
              ? "bg-[radial-gradient(circle_at_50%_62%,#fff7d1_0%,#ffd54d_48%,#e8a300_100%)] ring-gold-200/80 shadow-[0_0_36px_10px_rgba(255,197,56,0.45)]"
              : "bg-white/10 ring-white/25"
          }`}
        >
          <svg viewBox="0 0 24 18" aria-hidden="true" className="absolute inset-0 m-auto h-4 w-6">
            <path
              d="M4 15 Q8 4 12 10 Q16 16 20 15"
              fill="none"
              stroke={on ? "#f2a900" : "rgba(255,255,255,0.3)"}
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </span>

        {/* Pull cord and bead under the lamp */}
        <span className={`h-6 w-0.5 ${ready ? "bg-gold-300" : "bg-white/25"}`} />
        <span
          className={`h-3 w-3 rounded-full ring-1 transition ${
            ready ? "bg-gold-300 ring-gold-100" : "bg-gold-700 ring-gold-500/50"
          }`}
        />

        {!used ? (
          <span className="absolute top-full mt-3 rounded-full border border-white/15 bg-navy-950/70 px-2.5 py-1 text-[10px] font-semibold tracking-wide whitespace-nowrap text-white/70">
            Pull down
          </span>
        ) : null}
      </button>
    </div>
  );
}
