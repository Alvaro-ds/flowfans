// Helpers de conversión entre cantidades "humanas" (number, ej: 5.50) y
// cantidades en base units (BN, ej: 5500000) usando MINT_DECIMALS.

import { BN } from '@coral-xyz/anchor';

import { MINT_DECIMALS } from './constants';

const FACTOR = 10 ** MINT_DECIMALS; // 10^6 para 6 decimales

// Humano -> base units. Redondeamos para evitar floats raros tipo 0.1*1e6 = 99999.99.
export function toBaseUnits(amount: number): BN {
  return new BN(Math.round(amount * FACTOR));
}

// Base units -> humano. Pierde precisión si amount > 2^53; suficiente para UI.
export function fromBaseUnits(amount: BN | bigint): number {
  const asBigInt =
    typeof amount === 'bigint' ? amount : BigInt(amount.toString());
  return Number(asBigInt) / FACTOR;
}

// Mismo que fromBaseUnits pero formateado con N decimales para mostrar en UI.
export function formatAmount(amount: BN | bigint, decimals = 4): string {
  return fromBaseUnits(amount).toFixed(decimals);
}
