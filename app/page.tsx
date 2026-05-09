'use client';

// Página inicial mínima: botón de conexión + pubkey si hay wallet conectada.
// La landing "bonita" la haremos en una iteración posterior (Prioridad 3).

import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useWallet } from '@solana/wallet-adapter-react';

import { PROGRAM_ID } from '@/lib/constants';
import { useProgram } from '@/lib/program';

// Dynamic import con ssr:false para evitar hydration mismatch del WalletMultiButton.
// El SSR no renderiza nada y el cliente monta el botón tras hidratar.
const WalletMultiButton = dynamic(
  () => import('@/components/WalletButton'),
  { ssr: false }
);

export default function Home() {
  const { publicKey, connected } = useWallet();
  const program = useProgram();

  // Log temporal para confirmar que el cliente Anchor se carga al conectar.
  useEffect(() => {
    if (program) {
      console.log(
        `✅ Anchor Program loaded — Program ID: ${PROGRAM_ID.toBase58()}`,
      );
    }
  }, [program]);

  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-8 p-8">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-bold">Flowfans</h1>
        <p className="text-sm opacity-70">
          Patreon onchain. Pagas por segundo. Cancelas cuando quieras.
        </p>
        <p className="text-xs opacity-50">cluster: devnet</p>
      </div>

      <WalletMultiButton />

      {/* Solo mostramos la pubkey una vez conectados */}
      {connected && publicKey && (
        <div className="text-center">
          <p className="text-xs opacity-60">Conectado como</p>
          <code className="text-sm break-all">{publicKey.toBase58()}</code>
        </div>
      )}

      {/* Debug temporal del cliente Anchor — lo quitaremos cuando haya UI real. */}
      <div className="text-center">
        {program ? (
          <p className="text-sm text-green-600">
            ✅ Anchor Program loaded — Program ID:{' '}
            <code className="break-all">{PROGRAM_ID.toBase58()}</code>
          </p>
        ) : (
          <p className="text-sm opacity-60">Esperando wallet…</p>
        )}
      </div>
    </main>
  );
}
