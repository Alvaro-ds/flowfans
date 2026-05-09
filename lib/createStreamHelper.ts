'use client';

// Shared helper to create a Stream. Reused from /create and /follow.
// Assumes the amounts are already validated (rate > 0, deposit covers
// at least one minute). Throws with a readable message if the payer's
// ATA doesn't exist or if the RPC call fails.

import { BN, Program } from '@coral-xyz/anchor';
import {
  Connection,
  PublicKey,
  SystemProgram,
  SYSVAR_RENT_PUBKEY,
} from '@solana/web3.js';
import {
  TOKEN_PROGRAM_ID,
  getAccount,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';

import { MINT_ADDRESS } from './constants';
import { getStreamPDA, getVaultPDA } from './pda';

export interface CreateStreamParams {
  program: Program;
  connection: Connection;
  payer: PublicKey;
  payee: PublicKey;
  // Both already in base units (caller does the human -> base conversion).
  ratePerSecond: BN;
  deposit: BN;
}

export interface CreateStreamResult {
  signature: string;
  streamPDA: PublicKey;
}

export async function createStream({
  program,
  connection,
  payer,
  payee,
  ratePerSecond,
  deposit,
}: CreateStreamParams): Promise<CreateStreamResult> {
  // Deterministic Stream ID via timestamp (good enough for the hackathon).
  const streamId = new BN(Date.now());
  const [streamPDA] = getStreamPDA(payer, payee, streamId);
  const [vaultPDA] = getVaultPDA(streamPDA);

  // Payer's ATA must exist; created by the mint script.
  const payerATA = getAssociatedTokenAddressSync(MINT_ADDRESS, payer);
  try {
    await getAccount(connection, payerATA);
  } catch {
    throw new Error("You don't have a token account. Request tokens first.");
  }

  const signature = await program.methods
    .createStream(streamId, ratePerSecond, deposit)
    .accounts({
      payer,
      payee,
      mint: MINT_ADDRESS,
      stream: streamPDA,
      vault: vaultPDA,
      payerTokenAccount: payerATA,
      systemProgram: SystemProgram.programId,
      tokenProgram: TOKEN_PROGRAM_ID,
      rent: SYSVAR_RENT_PUBKEY,
    })
    .rpc();

  return { signature, streamPDA };
}
