'use client';

// CreatorCard — compact card for /follow showing a creator we're tipping.
// Generated avatar (HSL from the pubkey hash + first letter), live "total
// tipped" counter, rate, and a subtle unfollow button.
// Different design from StreamCard, so it stays as its own component.

import { useEffect, useState } from 'react';
import { BN } from '@coral-xyz/anchor';

import { computeStreamed } from '@/lib/computeStreamed';
import { formatAmount, fromBaseUnits } from '@/lib/tokens';
import type { StreamWithPubkey } from '@/lib/streams';

interface Props {
  stream: StreamWithPubkey;
  onUnfollow: () => void;
  busy: boolean;
}

// Deterministic HSL color from the first 6 chars of the pubkey.
// Avoids depending on dicebear or any external library.
function avatarColor(pubkey: string): string {
  const seed = pubkey.slice(0, 6);
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  const hue = ((hash % 360) + 360) % 360;
  return `hsl(${hue}, 70%, 55%)`;
}

function truncatePubkey(pk: string): string {
  return `${pk.slice(0, 4)}…${pk.slice(-4)}`;
}

export function CreatorCard({ stream, onUnfollow, busy }: Props) {
  const account = stream.account;
  const payeeStr = account.payee.toBase58();

  // Live "total tipped" counter: withdrawn + accrued pending.
  // Same monotonic guard as StreamCard (never decrease visually).
  const [totalTipped, setTotalTipped] = useState<BN>(
    () => account.withdrawnAmount,
  );

  useEffect(() => {
    setTotalTipped((prev: BN) => {
      const init = computeStreamed(account, Date.now() / 1000);
      return init.gt(prev) ? init : prev;
    });
  }, [account]);

  useEffect(() => {
    const id = setInterval(() => {
      const next = computeStreamed(account, Date.now() / 1000);
      setTotalTipped((prev: BN) => (next.gt(prev) ? next : prev));
    }, 100);
    return () => clearInterval(id);
  }, [account]);

  const ratePerDay = fromBaseUnits(account.ratePerSecond.muln(86400));

  return (
    <div className="border border-gray-200 dark:border-gray-800 rounded-xl p-5 flex items-center gap-4 bg-white/40 dark:bg-black/20 hover:border-gray-400 dark:hover:border-gray-600 transition-colors">
      {/* Avatar */}
      <div
        aria-hidden
        className="w-16 h-16 rounded-full flex items-center justify-center text-2xl font-bold text-white shrink-0 select-none"
        style={{ backgroundColor: avatarColor(payeeStr) }}
      >
        {payeeStr[0]?.toUpperCase()}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="font-mono text-sm opacity-80 truncate">
          {truncatePubkey(payeeStr)}
        </div>
        <div className="text-xs opacity-60 mt-0.5">
          {ratePerDay.toFixed(2)} tokens/day
        </div>
        <div className="mt-2 min-w-0">
          <div className="text-[10px] uppercase tracking-wider opacity-60">
            Total tipped
          </div>
          <div className="text-lg font-bold font-mono tabular-nums truncate">
            {formatAmount(totalTipped, 6)} tokens
          </div>
        </div>
      </div>

      {/* Subtle unfollow */}
      <button
        type="button"
        onClick={onUnfollow}
        disabled={busy}
        className="self-start text-xs text-red-600 hover:text-red-800 dark:text-red-500 dark:hover:text-red-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors px-2 py-1"
      >
        {busy ? 'Unfollowing…' : 'Unfollow'}
      </button>
    </div>
  );
}
