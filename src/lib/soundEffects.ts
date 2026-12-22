'use client';

import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'scf_sound_muted';
const EVENT_NAME = 'scf-sound-change';

let sharedAudioCtx: AudioContext | null = null;
let cachedMuted: boolean | null = null;

function readMuted(): boolean {
  if (cachedMuted !== null) return cachedMuted;
  if (typeof window === 'undefined') return false;
  cachedMuted = window.localStorage.getItem(STORAGE_KEY) === '1';
  return cachedMuted;
}

export function isSoundMuted(): boolean {
  return readMuted();
}

export function setSoundMuted(muted: boolean): void {
  cachedMuted = muted;
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: muted }));
  }
}

export function toggleSoundMuted(): boolean {
  const next = !readMuted();
  setSoundMuted(next);
  if (!next) {
    playClick();
  }
  return next;
}

export function useSoundMuted(): [boolean, () => void] {
  const [muted, setMuted] = useState<boolean>(false);

  useEffect(() => {
    setMuted(readMuted());
    const handler = (e: Event) => {
      const custom = e as CustomEvent<boolean>;
      setMuted(typeof custom.detail === 'boolean' ? custom.detail : readMuted());
    };
    window.addEventListener(EVENT_NAME, handler);
    return () => window.removeEventListener(EVENT_NAME, handler);
  }, []);

  const toggle = useCallback(() => {
    setMuted(toggleSoundMuted());
  }, []);

  return [muted, toggle];
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined' || readMuted()) return null;
  if (!sharedAudioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      sharedAudioCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => undefined);
  }
  return sharedAudioCtx;
}

function playTone(
  ctx: AudioContext,
  opts: {
    freq: number;
    endFreq?: number;
    type?: OscillatorType;
    gain?: number;
    duration?: number;
    delay?: number;
  }
) {
  const now = ctx.currentTime + (opts.delay ?? 0);
  const dur = opts.duration ?? 0.08;
  const peak = opts.gain ?? 0.08;

  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = opts.type ?? 'triangle';
  osc.frequency.setValueAtTime(opts.freq, now);
  if (opts.endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), now + dur);
  }

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.linearRampToValueAtTime(peak, now + Math.min(0.008, dur * 0.2));
  amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.015);
}

function playNoiseBurst(
  ctx: AudioContext,
  opts: { duration?: number; gain?: number; filterFreq?: number; delay?: number }
) {
  const now = ctx.currentTime + (opts.delay ?? 0);
  const dur = opts.duration ?? 0.045;
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(opts.filterFreq ?? 1400, now);
  filter.Q.setValueAtTime(1.2, now);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(opts.gain ?? 0.05, now);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  src.connect(filter);
  filter.connect(amp);
  amp.connect(ctx.destination);
  src.start(now);
}

/** Crisp wooden tabletop tap for general buttons & controls */
export function playClick(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, { freq: 520, endFreq: 260, type: 'triangle', gain: 0.06, duration: 0.045 });
}

/** Soft cardstock slide for switching tabs or walkthrough slides */
export function playTabSwitch(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playNoiseBurst(ctx, { duration: 0.055, gain: 0.045, filterFreq: 1600 });
  playTone(ctx, { freq: 340, endFreq: 460, type: 'sine', gain: 0.04, duration: 0.055 });
}

/** Satisfying physical card snap when picking a card or crate */
export function playCardPick(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playNoiseBurst(ctx, { duration: 0.035, gain: 0.05, filterFreq: 2100 });
  playTone(ctx, { freq: 390, endFreq: 590, type: 'triangle', gain: 0.075, duration: 0.075 });
  playTone(ctx, { freq: 780, endFreq: 880, type: 'sine', gain: 0.04, duration: 0.09, delay: 0.025 });
}

/** Mechanical relay clack for machine Off (0) / Once (1) / Twice (2) */
export function playSwitchToggle(level: 0 | 1 | 2): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const baseFreq = level === 0 ? 250 : level === 1 ? 420 : 580;
  const endFreq = level === 0 ? 170 : level === 1 ? 520 : 760;
  playNoiseBurst(ctx, { duration: 0.022, gain: 0.04, filterFreq: 1800 });
  playTone(ctx, { freq: baseFreq, endFreq, type: 'triangle', gain: 0.07, duration: 0.06 });
}

/** Bright metallic coin clink for vendor buys/sells and cash transactions */
export function playCoin(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, { freq: 1180, endFreq: 1220, type: 'sine', gain: 0.055, duration: 0.11 });
  playTone(ctx, { freq: 1580, endFreq: 1640, type: 'sine', gain: 0.045, duration: 0.14, delay: 0.045 });
}

/** Wax-seal thump + warm chime for picking orders, deeds, or posting/accepting contracts */
export function playSeal(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, { freq: 190, endFreq: 95, type: 'sine', gain: 0.085, duration: 0.08 });
  playTone(ctx, { freq: 523.25, type: 'triangle', gain: 0.055, duration: 0.12, delay: 0.03 });
  playTone(ctx, { freq: 659.25, type: 'sine', gain: 0.05, duration: 0.16, delay: 0.075 });
}

/** Heavy brass stamp for finalizing a night, or crisp release for undoing */
export function playFinalize(finalizing: boolean): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (finalizing) {
    playTone(ctx, { freq: 160, endFreq: 80, type: 'triangle', gain: 0.095, duration: 0.09 });
    playTone(ctx, { freq: 440, type: 'triangle', gain: 0.055, duration: 0.14, delay: 0.035 });
    playTone(ctx, { freq: 554.37, type: 'triangle', gain: 0.05, duration: 0.16, delay: 0.07 });
    playTone(ctx, { freq: 659.25, type: 'sine', gain: 0.055, duration: 0.22, delay: 0.11 });
  } else {
    playTone(ctx, { freq: 440, endFreq: 310, type: 'triangle', gain: 0.06, duration: 0.09 });
  }
}

/** Warm celebratory arpeggio for night reveal or game start */
export function playReveal(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const notes = [392.0, 493.88, 587.33, 783.99];
  notes.forEach((freq, idx) => {
    playTone(ctx, {
      freq,
      type: idx === notes.length - 1 ? 'sine' : 'triangle',
      gain: 0.055,
      duration: 0.18,
      delay: idx * 0.055,
    });
  });
}

/** Subtle muted wooden knock for errors or discarding */
export function playError(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, { freq: 210, endFreq: 145, type: 'triangle', gain: 0.07, duration: 0.09 });
  playTone(ctx, { freq: 165, endFreq: 120, type: 'triangle', gain: 0.06, duration: 0.1, delay: 0.07 });
}
