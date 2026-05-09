// Conversion helpers between "human" amounts (number, e.g. 5.50) and
// base-unit amounts (BN, e.g. 5500000) using MINT_DECIMALS.

import { BN } from '@coral-xyz/anchor';

import { MINT_DECIMALS } from './constants';

const FACTOR = 10 ** MINT_DECIMALS; // 10^6 for 6 decimals

// Human -> base units. Round to avoid float quirks like 0.1*1e6 = 99999.99.
export function toBaseUnits(amount: number): BN {
  return new BN(Math.round(amount * FACTOR));
}

// Base units -> human. Loses precision if amount > 2^53; fine for UI.
export function fromBaseUnits(amount: BN | bigint): number {
  const asBigInt =
    typeof amount === 'bigint' ? amount : BigInt(amount.toString());
  return Number(asBigInt) / FACTOR;
}

// Same as fromBaseUnits but formatted with N decimals for UI display.
export function formatAmount(amount: BN | bigint, decimals = 4): string {
  return fromBaseUnits(amount).toFixed(decimals);
}
