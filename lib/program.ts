'use client';

// Hook que devuelve la instancia de anchor.Program lista para llamar al
// programa de Flowfans. Devuelve null mientras no haya wallet conectada.

import { useMemo } from 'react';
import { AnchorProvider, Program } from '@coral-xyz/anchor';
import { useConnection, useAnchorWallet } from '@solana/wallet-adapter-react';

import { PROGRAM_ID } from './constants';
import { IDL } from './idl';

export function useProgram(): Program | null {
  const { connection } = useConnection();
  const wallet = useAnchorWallet(); // undefined si no hay wallet conectada

  return useMemo(() => {
    if (!wallet) return null;

    // AnchorProvider envuelve connection + wallet para firmar transacciones.
    const provider = new AnchorProvider(
      connection,
      wallet,
      AnchorProvider.defaultOptions(),
    );

    // OJO: en Anchor 0.29 el PROGRAM_ID se pasa por separado al constructor,
    // no se lee del IDL (en 0.30+ sí va en el campo "address" del IDL).
    return new Program(IDL, PROGRAM_ID, provider);
  }, [connection, wallet]);
}
