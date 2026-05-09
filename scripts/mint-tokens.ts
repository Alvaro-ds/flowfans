/**
 * Script para mintear el mock USDC a una pubkey arbitraria en devnet.
 *
 * Uso:
 *   npm run mint -- <RECEIVER_PUBKEY> <AMOUNT_HUMANO>
 *
 * Ejemplo:
 *   npm run mint -- 7xKXt...abc 1000      ← mintea 1000 tokens
 *
 * Requiere scripts/playground-keypair.json (gitignored), que es el keypair
 * de la wallet del Solana Playground = mint authority del mock USDC.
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

// Constantes hardcoded (las leemos sueltas para que el script no dependa
// del path alias de Next y se pueda ejecutar con tsx directamente).
const MINT_ADDRESS = new PublicKey(
  'BAsDyN7o5mXdwbjPneUzKawiRMLyFqtoAia7EVS6roBT',
);
const MINT_DECIMALS = 6;
const KEYPAIR_PATH = resolve(process.cwd(), 'scripts/playground-keypair.json');

function printUsageAndExit(): never {
  console.error('Uso: npm run mint -- <RECEIVER_PUBKEY> <AMOUNT_HUMANO>');
  console.error('Ejemplo: npm run mint -- 7xKXt...abc 1000');
  process.exit(1);
}

function loadKeypair(): Keypair {
  if (!existsSync(KEYPAIR_PATH)) {
    console.error('❌ No encuentro scripts/playground-keypair.json');
    console.error('');
    console.error('Coloca ahí el keypair de la wallet del Solana Playground');
    console.error('(la que es mint authority del mock USDC) en formato array');
    console.error('de 64 números, igual que solana-keygen.');
    console.error('');
    console.error(`Path esperado: ${KEYPAIR_PATH}`);
    process.exit(1);
  }

  const raw = readFileSync(KEYPAIR_PATH, 'utf-8');
  const parsed = JSON.parse(raw);

  if (!Array.isArray(parsed) || parsed.length !== 64) {
    console.error('❌ El keypair no tiene el formato esperado.');
    console.error('Debe ser un array JSON de 64 números (formato solana-keygen).');
    process.exit(1);
  }

  return Keypair.fromSecretKey(new Uint8Array(parsed));
}

async function main() {
  // 1) Validar argumentos.
  const receiverArg = process.argv[2];
  const amountArg = process.argv[3];
  if (!receiverArg || !amountArg) printUsageAndExit();

  let receiver: PublicKey;
  try {
    receiver = new PublicKey(receiverArg);
  } catch {
    console.error(`❌ Pubkey inválida: ${receiverArg}`);
    process.exit(1);
  }

  const amountHuman = Number(amountArg);
  if (!Number.isFinite(amountHuman) || amountHuman <= 0) {
    console.error(`❌ Cantidad inválida: ${amountArg}`);
    process.exit(1);
  }

  // 2) Cargar keypair de la mint authority.
  const payer = loadKeypair();

  // 3) Conectar a devnet.
  const connection = new Connection(clusterApiUrl('devnet'), 'confirmed');

  // 4) Verificar que el keypair es realmente la mint authority del mint.
  const mintInfo = await getMint(connection, MINT_ADDRESS);
  if (!mintInfo.mintAuthority) {
    console.error('❌ Este mint no tiene mint authority (fue revocada).');
    process.exit(1);
  }
  if (!mintInfo.mintAuthority.equals(payer.publicKey)) {
    console.error('❌ El keypair cargado NO es la mint authority de este mint.');
    console.error(`  Authority esperada: ${mintInfo.mintAuthority.toBase58()}`);
    console.error(`  Pubkey del keypair: ${payer.publicKey.toBase58()}`);
    process.exit(1);
  }

  // 5) Convertir cantidad humana a base units (bigint para evitar overflow).
  //    Math.round antes del BigInt evita errores tipo 0.1*1e6 = 99999.99999.
  const amountBaseUnits = BigInt(
    Math.round(amountHuman * 10 ** MINT_DECIMALS),
  );

  // 6) Resolver/crear la ATA del receptor. payer paga el rent si hay que crearla.
  console.log(`→ Resolviendo ATA del receptor ${receiver.toBase58()}…`);
  const ata = await getOrCreateAssociatedTokenAccount(
    connection,
    payer,        // paga creación de la ATA si no existe
    MINT_ADDRESS,
    receiver,     // owner de la ATA = receptor
  );
  console.log(`  ATA: ${ata.address.toBase58()}`);

  // 7) Mintear.
  console.log(`→ Minteando ${amountHuman} tokens (${amountBaseUnits} base units)…`);
  const txid = await mintTo(
    connection,
    payer,                  // payer de la tx
    MINT_ADDRESS,
    ata.address,
    payer.publicKey,        // mint authority (= payer en este caso)
    amountBaseUnits,
  );

  // 8) Resumen.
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
  console.error('❌ Error inesperado:');
  console.error(err);
  process.exit(1);
});
