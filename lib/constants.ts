// Project-wide constants. Cluster pinned to devnet for now.

import { PublicKey, clusterApiUrl } from '@solana/web3.js';

// Program ID of the Anchor program deployed to devnet.
export const PROGRAM_ID = new PublicKey(
  '2cghsSQA9ZAer5AtG8v7x8Cm7DcdD3YotxGYZ3AXLxSi',
);

// Mint of the token used for streams (mock USDC on devnet).
export const MINT_ADDRESS = new PublicKey(
  'BAsDyN7o5mXdwbjPneUzKawiRMLyFqtoAia7EVS6roBT',
);

// RPC endpoint. If we ever switch to mainnet, change here and in the provider.
export const DEVNET_RPC = clusterApiUrl('devnet');

// Mint decimals, matches real USDC. All human <-> base unit conversion
// relies on this number.
export const MINT_DECIMALS = 6;
