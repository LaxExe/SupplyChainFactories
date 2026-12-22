'use client';

import React from 'react';
import { useSoundMuted } from '@/lib/soundEffects';

export function SoundToggleButton({ compact = false }: { compact?: boolean }) {
  const [muted, toggleMuted] = useSoundMuted();

  return (
    <button
      type="button"
      onClick={toggleMuted}
      aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
      title={muted ? 'Sound off — click to turn on' : 'Sound on — click to mute'}
      className={
        compact
          ? 'w-6 h-6 rounded-full flex items-center justify-center cursor-pointer transition hover:bg-[var(--subtle-bg)]'
          : 'w-8 h-8 rounded-full border border-[var(--rule)] flex items-center justify-center cursor-pointer transition hover:bg-[var(--subtle-bg)]'
      }
      style={compact ? { color: 'var(--ink)' } : { background: 'var(--card)', color: 'var(--ink)' }}
    >
      {muted ? (
        <svg
          width={compact ? 14 : 15}
          height={compact ? 14 : 15}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M11 5L6 9H2v6h4l5 4V5z" />
          <path d="M22 9l-6 6M16 9l6 6" />
        </svg>
      ) : (
        <svg
          width={compact ? 14 : 15}
          height={compact ? 14 : 15}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M11 5L6 9H2v6h4l5 4V5z" />
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
        </svg>
      )}
    </button>
  );
}
