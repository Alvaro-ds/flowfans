/**
 * Script to mint the mock USDC to an arbitrary pubkey on devnet.
 *
 * Usage:
 *   npm run mint -- <RECEIVER_PUBKEY> <HUMAN_AMOUNT>
 *
 * Example:
 *   npm run mint -- 7xKXt...abc 1000      ← mints 1000 tokens
 *
 * Requires scripts/playground-keypair.json (gitignored), which is the keypair
 * of the Solana Playground wallet = mint authority of the mock USDC.
 */

import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  Connection,
  Keypair,
  PublicKey,
  clusterApiUrl,
} from '@solana/web3.js';
import {
  getMint,
  getOrCreateAssociatedTokenAccount,
  mintTo,
} from '@solana/spl-token';

// Hardcoded constants (kept inline so the script doesn't depend on Next's
// path alias and can run directly with tsx).
const MINT_ADDRESS = new PublicKey(
  'BAsDyN7o5mXdwbjPneUzKawiRMLyFqtoAia7EVS6roBT',
);
const MINT_DECIMALS = 6;
const KEYPAIR_PATH = resolve(process.cwd(), 'scripts/playground-keypair.json');

function printUsageAndExit(): never {
  console.error('Usage: npm run mint -- <RECEIVER_PUBKEY> <HUMAN_AMOUNT>');
  console.error('Example: npm run mint -- 7xKXt...abc 1000');
  process.exit(1);
}

function loadKeypair(): Keypair {
  if (!existsSync(KEYPAIR_PATH)) {
    console.error('❌ Cannot find scripts/playground-keypair.json');
    console.error('');
    console.error('Place there the Solana Playground wallet keypair');
    console.error('(the one that is the mock USDC mint authority) as an');
    console.error('array of 64 numbers, same format as solana-keygen.');
    console.error('');
    console.error(`Expected path: ${KEYPAIR_PATH}`);
    process.exit(1);
  }

  const raw = readFileSync(KEYPAIR_PATH, 'utf-8');
  const parsed = JSON.parse(raw);

  if (!Array.isArray(parsed) || parsed.length !== 64) {
    console.error('❌ Keypair does not have the expected format.');
    console.error('Must be a JSON array of 64 numbers (solana-keygen format).');
    process.exit(1);
  }

  return Keypair.fromSecretKey(new Uint8Array(parsed));
}

async function main() {
  // 1) Validate arguments.
  const receiverArg = process.argv[2];
  const amountArg = process.argv[3];
  if (!receiverArg || !amountArg) printUsageAndExit();

  let receiver: PublicKey;
  try {
    receiver = new PublicKey(receiverArg);
  } catch {
    console.error(`❌ Invalid pubkey: ${receiverArg}`);
    process.exit(1);
  }

  const amountHuman = Number(amountArg);
  if (!Number.isFinite(amountHuman) || amountHuman <= 0) {
    console.error(`❌ Invalid amount: ${amountArg}`);
    process.exit(1);
  }

  // 2) Load the mint authority's keypair.
  const payer = loadKeypair();

  // 3) Connect to devnet.
  const connection = new Connection(clusterApiUrl('devnet'), 'confirmed');

  // 4) Verify the keypair really is the mint authority of this mint.
  const mintInfo = await getMint(connection, MINT_ADDRESS);
  if (!mintInfo.mintAuthority) {
    console.error('❌ This mint has no mint authority (it was revoked).');
    process.exit(1);
  }
  if (!mintInfo.mintAuthority.equals(payer.publicKey)) {
    console.error('❌ The loaded keypair is NOT the mint authority for this mint.');
    console.error(`  Expected authority: ${mintInfo.mintAuthority.toBase58()}`);
    console.error(`  Keypair pubkey:     ${payer.publicKey.toBase58()}`);
    process.exit(1);
  }

  // 5) Convert human amount to base units (bigint to avoid overflow).
  //    Math.round before BigInt avoids errors like 0.1*1e6 = 99999.99999.
  const amountBaseUnits = BigInt(
    Math.round(amountHuman * 10 ** MINT_DECIMALS),
  );

  // 6) Resolve/create the receiver's ATA. payer pays rent if it has to be created.
  console.log(`→ Resolving receiver ATA ${receiver.toBase58()}…`);
  const ata = await getOrCreateAssociatedTokenAccount(
    connection,
    payer,        // pays for ATA creation if it doesn't exist
    MINT_ADDRESS,
    receiver,     // ATA owner = receiver
  );
  console.log(`  ATA: ${ata.address.toBase58()}`);

  // 7) Mint.
  console.log(`→ Minting ${amountHuman} tokens (${amountBaseUnits} base units)…`);
  const txid = await mintTo(
    connection,
    payer,                  // tx payer
    MINT_ADDRESS,
    ata.address,
    payer.publicKey,        // mint authority (= payer in this case)
    amountBaseUnits,
  );

  // 8) Summary.
  console.log('');
  console.log('✅ Mint OK');
  console.log(`  txid:     ${txid}`);
  console.log(
    `  explorer: https://explorer.solana.com/tx/${txid}?cluster=devnet`,
  );
  console.log(`  receiver: ${receiver.toBase58()}`);
  console.log(`  amount:   ${amountHuman} tokens`);
}

main().catch((err) => {
  console.error('❌ Unexpected error:');
  console.error(err);
  process.exit(1);
});
