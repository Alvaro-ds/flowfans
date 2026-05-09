'use client';

// Minimal landing page: connect button + pubkey when a wallet is connected.
// The "pretty" landing will come in a later iteration (Priority 3).

import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useWallet } from '@solana/wallet-adapter-react';

import { PROGRAM_ID } from '@/lib/constants';
import { useProgram } from '@/lib/program';

// Dynamic import with ssr:false to avoid the WalletMultiButton hydration mismatch.
// SSR renders nothing and the client mounts the button after hydration.
const WalletMultiButton = dynamic(
  () => import('@/components/WalletButton'),
  { ssr: false }
);

export default function Home() {
  const { publicKey, connected } = useWallet();
  const program = useProgram();

  // Temporary log to confirm the Anchor client loads on connect.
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
          Onchain Patreon. Pay by the second. Cancel anytime.
        </p>
        <p className="text-xs opacity-50">cluster: devnet</p>
      </div>

      <WalletMultiButton />

      {/* Only show the pubkey once connected */}
      {connected && publicKey && (
        <div className="text-center">
          <p className="text-xs opacity-60">Connected as</p>
          <code className="text-sm break-all">{publicKey.toBase58()}</code>
        </div>
      )}

      {/* Temporary Anchor client debug — will be removed once we have real UI. */}
      <div className="text-center">
        {program ? (
          <p className="text-sm text-green-600">
            ✅ Anchor Program loaded — Program ID:{' '}
            <code className="break-all">{PROGRAM_ID.toBase58()}</code>
          </p>
        ) : (
          <p className="text-sm opacity-60">Waiting for wallet…</p>
        )}
      </div>
    </main>
  );
}
