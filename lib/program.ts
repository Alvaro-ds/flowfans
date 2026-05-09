'use client';

// Hook that returns an anchor.Program instance ready to call the Flowfans
// program. Returns null until a wallet is connected.

import { useMemo } from 'react';
import { AnchorProvider, Program } from '@coral-xyz/anchor';
import { useConnection, useAnchorWallet } from '@solana/wallet-adapter-react';

import { PROGRAM_ID } from './constants';
import { IDL } from './idl';

export function useProgram(): Program | null {
  const { connection } = useConnection();
  const wallet = useAnchorWallet(); // undefined when no wallet is connected

  return useMemo(() => {
    if (!wallet) return null;

    // AnchorProvider wraps connection + wallet to sign transactions.
    const provider = new AnchorProvider(
      connection,
      wallet,
      AnchorProvider.defaultOptions(),
    );

    // NOTE: in Anchor 0.29 the PROGRAM_ID is passed separately to the
    // constructor, not read from the IDL (0.30+ takes it from the IDL's
    // "address" field).
    return new Program(IDL, PROGRAM_ID, provider);
  }, [connection, wallet]);
}
