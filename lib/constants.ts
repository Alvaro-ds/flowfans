// Constantes globales del proyecto. Cluster fijo a devnet por ahora.

import { PublicKey, clusterApiUrl } from '@solana/web3.js';

// Program ID del programa Anchor desplegado en devnet.
export const PROGRAM_ID = new PublicKey(
  '2cghsSQA9ZAer5AtG8v7x8Cm7DcdD3YotxGYZ3AXLxSi',
);

// Mint del token con el que se hacen los streams (mock USDC en devnet).
export const MINT_ADDRESS = new PublicKey(
  'BAsDyN7o5mXdwbjPneUzKawiRMLyFqtoAia7EVS6roBT',
);

// Endpoint RPC. Si en el futuro queremos mainnet, cambiar aquí y en el provider.
export const DEVNET_RPC = clusterApiUrl('devnet');

// Decimales del mint, igual que USDC real. Toda la conversión humana <-> base
// units se apoya en este número.
export const MINT_DECIMALS = 6;
