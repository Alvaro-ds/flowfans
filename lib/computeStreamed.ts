// Offchain "streamed total" calculation — must match the contract's formula.
// Used for the live counter in StreamCard.
//
// streamed_raw       = (now - lastWithdrawnTime) * ratePerSecond
// streamed_pending   = min(streamed_raw, deposited - withdrawn)
// streamed_total     = withdrawn + streamed_pending
//
// If the stream is paused or inactive, we freeze at `withdrawn` (the counter
// stops). This assumes the contract's pause() updates lastWithdrawnTime at
// pause time, so there's no "hidden" accrued pending; if that's not the case,
// the difference will resync on the next onchain refresh (the displayed data
// comes from the account).

import { BN } from '@coral-xyz/anchor';

import type { StreamAccount } from './streams';

export function computeStreamed(stream: StreamAccount, nowSeconds: number): BN {
  if (!stream.isActive || stream.isPaused) {
    return stream.withdrawnAmount;
  }

  // FRACTIONAL approximation so the visual counter moves smoothly between
  // seconds. The contract uses whole seconds, so this can run up to ~1 second
  // ahead of onchain — corrected by the next refresh (every 10s) and by the
  // component's "never go backwards" guard.
  const lastSeconds = stream.lastWithdrawnTime.toNumber();
  const elapsedSeconds = nowSeconds - lastSeconds;
  if (elapsedSeconds <= 0) return stream.withdrawnAmount;

  // For realistic hackathon u64 values, ratePerSecond fits in a number (< 2^53).
  const ratePerSecondNum = stream.ratePerSecond.toNumber();
  const streamedRawNum = Math.floor(elapsedSeconds * ratePerSecondNum);
  const streamedRaw = new BN(streamedRawNum);

  const maxRemaining = stream.depositedAmount.sub(stream.withdrawnAmount);
  const streamedPending = BN.min(streamedRaw, maxRemaining);

  return stream.withdrawnAmount.add(streamedPending);
}
