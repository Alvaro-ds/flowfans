// Helpers para listar y decodificar cuentas Stream del programa.
// Usa connection.getProgramAccounts con filters (dataSize + memcmp) para
// no traerse cuentas que no son nuestras, y luego decodifica cada buffer
// con el coder de Anchor (sin RPC adicional).

import { Connection, PublicKey } from '@solana/web3.js';
import type { BN, Program } from '@coral-xyz/anchor';

import { PROGRAM_ID } from './constants';

// Layout en disco del Stream account (debe coincidir con el contrato):
// 8 (discriminator)
// + 32 payer + 32 payee + 32 mint
// + 8 streamId + 8 ratePerSecond + 8 startTime + 8 lastWithdrawnTime
// + 8 depositedAmount + 8 withdrawnAmount
// + 1 isActive + 1 isPaused + 1 bump
// = 155 bytes
const STREAM_DATA_SIZE = 8 + 32 * 3 + 8 * 6 + 1 * 3;

// Offsets desde el inicio de la cuenta para los memcmp filters.
const PAYER_OFFSET = 8; // tras discriminator
const PAYEE_OFFSET = 8 + 32; // tras discriminator + payer

// Forma decodificada del Stream account.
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

// Anchor 0.29 a veces es estricto con el case del nombre del account en
// el coder. Probamos primero el case del IDL ("Stream") y caemos a
// lowercase como red de seguridad.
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
    // acc.account.data viene como Buffer en Node y como Uint8Array-like en
    // browser; ambos los acepta el coder de Anchor.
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

// Devuelve TODOS los streams donde la wallet es payer O payee.
// Lanza ambas queries en paralelo y deduplica por pubkey de la cuenta
// (caso edge: alguien podría ser payer y payee del mismo stream).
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
