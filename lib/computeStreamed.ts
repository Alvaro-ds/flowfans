// Cálculo offchain del "streamed total" — debe coincidir con la fórmula
// del contrato. Lo usamos para el counter en vivo de StreamCard.
//
// streamed_raw       = (now - lastWithdrawnTime) * ratePerSecond
// streamed_pending   = min(streamed_raw, deposited - withdrawn)
// streamed_total     = withdrawn + streamed_pending
//
// Si el stream está pausado o inactivo, congelamos en `withdrawn` (el counter
// se queda quieto). Esto asume que pause() del contrato actualiza
// lastWithdrawnTime al momento de pausa, así que no hay accumulado pendiente
// "oculto"; si no es así, la diferencia se resincronizará en el próximo refresh
// onchain (los datos visibles vienen de la cuenta).

import { BN } from '@coral-xyz/anchor';

import type { StreamAccount } from './streams';

export function computeStreamed(stream: StreamAccount, nowSeconds: number): BN {
  if (!stream.isActive || stream.isPaused) {
    return stream.withdrawnAmount;
  }

  // Aproximación FRACCIONAL para que el counter visual se mueva fluido entre
  // segundos. El contrato usa segundos enteros, así que esto puede adelantarse
  // hasta ~1 segundo respecto al onchain — lo corrige el siguiente refresh
  // (cada 10s) y el guard "no ir hacia atrás" del componente.
  const lastSeconds = stream.lastWithdrawnTime.toNumber();
  const elapsedSeconds = nowSeconds - lastSeconds;
  if (elapsedSeconds <= 0) return stream.withdrawnAmount;

  // ratePerSecond para u64 reales del hackathon cabe en number (< 2^53).
  const ratePerSecondNum = stream.ratePerSecond.toNumber();
  const streamedRawNum = Math.floor(elapsedSeconds * ratePerSecondNum);
  const streamedRaw = new BN(streamedRawNum);

  const maxRemaining = stream.depositedAmount.sub(stream.withdrawnAmount);
  const streamedPending = BN.min(streamedRaw, maxRemaining);

  return stream.withdrawnAmount.add(streamedPending);
}
