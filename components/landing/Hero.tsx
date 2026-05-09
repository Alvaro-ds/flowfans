'use client';

// Landing hero — first-impression block. The flow diagram on the right is
// purely decorative: a JS counter ticking every 100ms and CSS-animated dots
// flowing from FAN to CREATOR. No blockchain calls.

import { useEffect, useState } from 'react';
import Link from 'next/link';

import { PROGRAM_ID } from '@/lib/constants';

const DOT_COUNT = 6;
const DOT_DURATION_S = 2.4;

function truncateProgramId(id: string): string {
  return `${id.slice(0, 5)}…${id.slice(-6)}`;
}

export function Hero() {
  // Fake live counter for visual effect. Starts at $0.00428 and ticks up.
  const [counter, setCounter] = useState(0.00428);

  useEffect(() => {
    const id = setInterval(() => {
      setCounter((c) => c + 0.00001);
    }, 100);
    return () => clearInterval(id);
  }, []);

  return (
    <section className="relative min-h-screen flex flex-col">
      {/* Subtle radial purple glow in the background */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(168,85,247,0.18),transparent_60%)]"
      />

      {/* Top header */}
      <header className="relative z-10 max-w-6xl mx-auto w-full flex items-center justify-between px-6 py-6">
        <span className="text-2xl font-bold tracking-tight">Flowfans</span>
        <Link
          href="/streams"
          className="px-4 py-2 rounded-md bg-purple-600 hover:bg-purple-700 text-white text-sm font-medium transition-colors"
        >
          Launch app
        </Link>
      </header>

      {/* Hero content */}
      <div className="relative z-10 flex-1 max-w-6xl mx-auto w-full px-6 grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center pb-16 pt-8">
        {/* Left: copy */}
        <div className="flex flex-col gap-6">
          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight leading-[1.05]">
            On-chain Patreon.
          </h1>
          <p className="text-xl sm:text-2xl font-light text-gray-400 leading-snug">
            Pay per second. Cancel anytime. Only pay for what you consume.
          </p>
          <p className="text-base sm:text-lg text-gray-300/80 leading-relaxed max-w-xl">
            Continuous payment streams between fans and creators. Built on
            Solana because micro-payments per second are only viable when
            fees are sub-cent.
          </p>

          <div className="flex flex-wrap gap-3 mt-2">
            <Link
              href="/streams"
              className="px-5 py-3 rounded-md bg-purple-600 hover:bg-purple-700 text-white font-medium transition-colors"
            >
              Launch app →
            </Link>
            <Link
              href="/follow"
              className="px-5 py-3 rounded-md border border-gray-600 hover:border-gray-400 hover:bg-white/5 text-white font-medium transition-colors"
            >
              Try continuous tipping
            </Link>
          </div>

          <div className="flex items-center gap-2 text-xs text-gray-500 mt-4 font-mono">
            <span className="inline-block w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span>
              Live on Solana Devnet · Program:{' '}
              {truncateProgramId(PROGRAM_ID.toBase58())}
            </span>
          </div>
        </div>

        {/* Right: flow diagram */}
        <div className="relative w-full">
          <FlowDiagram counter={counter} />
        </div>
      </div>
    </section>
  );
}

function FlowDiagram({ counter }: { counter: number }) {
  return (
    <div className="relative flex items-center justify-between gap-3 sm:gap-4 px-2">
      {/* FAN */}
      <div className="flex flex-col items-center gap-2 z-10 shrink-0">
        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center text-white font-bold text-xs tracking-widest shadow-lg shadow-purple-500/30">
          FAN
        </div>
      </div>

      {/* Path with flowing dots */}
      <div className="flex-1 relative h-px bg-gradient-to-r from-purple-500/40 via-purple-300/60 to-pink-500/40">
        {Array.from({ length: DOT_COUNT }).map((_, i) => (
          <span
            key={i}
            aria-hidden
            className="absolute top-1/2 w-2 h-2 rounded-full bg-green-400"
            style={{
              left: '0%',
              transform: 'translate(-50%, -50%)',
              boxShadow: '0 0 8px rgba(74, 222, 128, 0.85)',
              animation: `flow-dot ${DOT_DURATION_S}s linear infinite`,
              animationDelay: `${(i * DOT_DURATION_S) / DOT_COUNT}s`,
            }}
          />
        ))}
      </div>

      {/* CREATOR with floating counter above */}
      <div className="flex flex-col items-center gap-2 z-10 shrink-0 relative">
        <span className="absolute -top-8 left-1/2 -translate-x-1/2 font-mono text-sm text-green-400 tabular-nums whitespace-nowrap">
          ${counter.toFixed(5)}
        </span>
        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-br from-pink-500 to-orange-500 flex items-center justify-center text-white font-bold text-[10px] tracking-widest shadow-lg shadow-pink-500/30">
          CREATOR
        </div>
      </div>
    </div>
  );
}
