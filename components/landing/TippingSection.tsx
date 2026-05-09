'use client';

// "Continuous tipping" pitch section. Three demo creator cards with fake
// live counters ticking up. Decorative — no on-chain calls.

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface Creator {
  name: string;
  gradient: string;
  start: number;
  step: number;
}

const CREATORS: Creator[] = [
  {
    name: 'Creator A',
    gradient: 'from-purple-500 to-pink-500',
    start: 0.00342,
    step: 0.00001,
  },
  {
    name: 'Creator B',
    gradient: 'from-cyan-500 to-blue-500',
    start: 0.00198,
    step: 0.000012,
  },
  {
    name: 'Creator C',
    gradient: 'from-emerald-500 to-green-500',
    start: 0.00567,
    step: 0.000008,
  },
];

export function TippingSection() {
  const [counters, setCounters] = useState<number[]>(() =>
    CREATORS.map((c) => c.start),
  );

  useEffect(() => {
    const id = setInterval(() => {
      setCounters((prev: number[]) =>
        prev.map((v, i) => v + CREATORS[i].step),
      );
    }, 100);
    return () => clearInterval(id);
  }, []);

  return (
    <section className="py-24 px-6 border-t border-gray-900">
      <div className="max-w-6xl mx-auto flex flex-col items-center gap-6">
        <h2 className="text-4xl md:text-5xl font-bold tracking-tight text-center bg-gradient-to-r from-purple-300 via-pink-300 to-purple-300 bg-clip-text text-transparent leading-[1.15]">
          A new social primitive: continuous tipping
        </h2>
        <p className="text-xl text-gray-300 text-center max-w-2xl">
          Follow a creator → automatically tip them while you follow.
        </p>
        <p className="text-base text-gray-400 text-center max-w-3xl leading-relaxed">
          0.10 tokens per day per creator. Trivial amounts that add up. Only
          viable on Solana, where transaction fees are a fraction of a cent.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-3xl mt-8">
          {CREATORS.map((c, i) => (
            <div
              key={c.name}
              className="border border-gray-800 rounded-xl p-5 flex flex-col items-center gap-3 bg-white/[0.02]"
            >
              <div
                aria-hidden
                className={`w-16 h-16 rounded-full bg-gradient-to-br ${c.gradient} shadow-lg shadow-black/30`}
              />
              <div className="text-sm font-medium">{c.name}</div>
              <div className="flex flex-col items-center gap-0.5 min-w-0">
                <span className="text-[10px] uppercase tracking-wider opacity-60">
                  Total tipped
                </span>
                <span className="font-mono tabular-nums text-green-400 text-sm truncate">
                  {counters[i].toFixed(5)} tokens
                </span>
              </div>
            </div>
          ))}
        </div>

        <Link
          href="/follow"
          className="mt-8 px-6 py-3 rounded-md bg-purple-600 hover:bg-purple-700 text-white font-medium transition-colors"
        >
          Try it →
        </Link>
      </div>
    </section>
  );
}
