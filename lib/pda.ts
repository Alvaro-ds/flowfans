// Helpers para derivar las PDAs del programa.
//
// Stream:  seeds = ["stream", payer (32B), payee (32B), streamId (u64 LE 8B)]
// Vault:   seeds = ["vault",  stream (32B)]

import { PublicKey } from '@solana/web3.js';
import { BN } from '@coral-xyz/anchor';

import { PROGRAM_ID } from './constants';

export function getStreamPDA(
  payer: PublicKey,
  payee: PublicKey,
  streamId: BN,
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [
      Buffer.from('stream'),
      payer.toBuffer(),
      payee.toBuffer(),
      // u64 little-endian, 8 bytes. Debe coincidir EXACTO con el contrato.
      streamId.toArrayLike(Buffer, 'le', 8),
    ],
    PROGRAM_ID,
  );
}

export function getVaultPDA(stream: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from('vault'), stream.toBuffer()],
    PROGRAM_ID,
  );
}
