// Helpers to list and decode the program's Stream accounts.
// Uses connection.getProgramAccounts with filters (dataSize + memcmp) so we
// don't pull accounts that aren't ours, then decodes each buffer with the
// Anchor coder (no extra RPC).

import { Connection, PublicKey } from '@solana/web3.js';
import type { BN, Program } from '@coral-xyz/anchor';

import { PROGRAM_ID } from './constants';

// On-disk layout of the Stream account (must match the contract):
// 8 (discriminator)
// + 32 payer + 32 payee + 32 mint
// + 8 streamId + 8 ratePerSecond + 8 startTime + 8 lastWithdrawnTime
// + 8 depositedAmount + 8 withdrawnAmount
// + 1 isActive + 1 isPaused + 1 bump
// = 155 bytes
const STREAM_DATA_SIZE = 8 + 32 * 3 + 8 * 6 + 1 * 3;

// Offsets from the start of the account, for memcmp filters.
const PAYER_OFFSET = 8; // after discriminator
const PAYEE_OFFSET = 8 + 32; // after discriminator + payer

// Decoded shape of the Stream account.
export interface StreamAccount {
  payer: PublicKey;
  payee: PublicKey;
  mint: PublicKey;
  streamId: BN;
  ratePerSecond: BN;
  startTime: BN;
  lastWithdrawnTime: BN;
  depositedAmount: BN;
  withdrawnAmount: BN;
  isActive: boolean;
  isPaused: boolean;
  bump: number;
}

export interface StreamWithPubkey {
  pubkey: PublicKey;
  account: StreamAccount;
}

// Anchor 0.29 is sometimes strict about the account name case in the coder.
// We try the IDL casing first ("Stream") and fall back to lowercase as a
// safety net.
function decodeStream(program: Program, data: Buffer): StreamAccount {
  try {
    return program.coder.accounts.decode('Stream', data) as StreamAccount;
  } catch {
    return program.coder.accounts.decode('stream', data) as StreamAccount;
  }
}

async function fetchStreamsByOffset(
  connection: Connection,
  program: Program,
  pubkey: PublicKey,
  offset: number,
): Promise<StreamWithPubkey[]> {
  const accounts = await connection.getProgramAccounts(PROGRAM_ID, {
    filters: [
      { dataSize: STREAM_DATA_SIZE },
      { memcmp: { offset, bytes: pubkey.toBase58() } },
    ],
  });

  return accounts.map((acc) => ({
    pubkey: acc.pubkey,
    // acc.account.data is a Buffer in Node and Uint8Array-like in the browser;
    // the Anchor coder accepts both.
    account: decodeStream(program, acc.account.data as Buffer),
  }));
}

export function fetchStreamsAsPayer(
  connection: Connection,
  program: Program,
  payer: PublicKey,
): Promise<StreamWithPubkey[]> {
  return fetchStreamsByOffset(connection, program, payer, PAYER_OFFSET);
}

export function fetchStreamsAsPayee(
  connection: Connection,
  program: Program,
  payee: PublicKey,
): Promise<StreamWithPubkey[]> {
  return fetchStreamsByOffset(connection, program, payee, PAYEE_OFFSET);
}

// Returns ALL streams where the wallet is payer OR payee. Fires both
// queries in parallel and dedupes by account pubkey (edge case: someone
// could be payer and payee of the same stream).
export async function fetchMyStreams(
  connection: Connection,
  program: Program,
  wallet: PublicKey,
): Promise<StreamWithPubkey[]> {
  const [asPayer, asPayee] = await Promise.all([
    fetchStreamsAsPayer(connection, program, wallet),
    fetchStreamsAsPayee(connection, program, wallet),
  ]);

  const map = new Map<string, StreamWithPubkey>();
  for (const s of [...asPayer, ...asPayee]) {
    map.set(s.pubkey.toBase58(), s);
  }
  return Array.from(map.values());
}
