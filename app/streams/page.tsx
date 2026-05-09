'use client';

// /streams page — lists streams where the connected wallet is payer
// OR payee, with a live counter on each card and on-chain auto-refresh every 10s.

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { toast } from 'sonner';

import { useProgram } from '@/lib/program';
import { fetchMyStreams, type StreamWithPubkey } from '@/lib/streams';
import { StreamCard } from '@/components/StreamCard';

const WalletMultiButton = dynamic(
  () => import('@/components/WalletButton'),
  { ssr: false },
);

export default function StreamsPage() {
  const { publicKey, connected } = useWallet();
  const { connection } = useConnection();
  const program = useProgram();

  const [streams, setStreams] = useState<StreamWithPubkey[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Refreshes the list on-chain. Sets refreshing only when it's not the
  // initial load, so the spinner doesn't flicker on every auto tick.
  const refresh = useCallback(
    async (initial = false) => {
      if (!program || !publicKey) return;
      if (!initial) setRefreshing(true);
      try {
        const data = await fetchMyStreams(connection, program, publicKey);
        // Sort by streamId desc (newest first).
        data.sort((a, b) =>
          b.account.streamId.cmp(a.account.streamId),
        );
        setStreams(data);
      } catch (err) {
        console.error('Error fetching streams:', err);
        toast.error('Failed to load streams');
      } finally {
        if (initial) setLoading(false);
        else setRefreshing(false);
      }
    },
    [connection, program, publicKey],
  );

  // Initial load + auto-refresh every 10s.
  useEffect(() => {
    if (!program || !publicKey) return;
    setLoading(true);
    void refresh(true);

    const id = setInterval(() => {
      void refresh(false);
    }, 10_000);
    return () => clearInterval(id);
  }, [program, publicKey, refresh]);

  // --- Render: no wallet ---
  if (!connected) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-6 p-8">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold">My streams</h1>
          <p className="text-sm opacity-70">
            Connect your wallet to view your streams
          </p>
        </div>
        <WalletMultiButton />
      </main>
    );
  }

  // --- Render: wallet connected ---
  return (
    <main className="min-h-screen flex flex-col gap-6 p-8 max-w-6xl mx-auto w-full">
      <header className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold">My streams</h1>
          <p className="text-sm opacity-70">
            Streams where you&apos;re payer or payee
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh(false)}
          disabled={loading || refreshing}
          className="px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
        >
          <span
            className={refreshing ? 'inline-block animate-spin' : 'inline-block'}
          >
            ↻
          </span>
          Refresh
        </button>
      </header>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <span className="inline-block w-6 h-6 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : streams.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
          <p className="text-lg opacity-70">You don&apos;t have any streams yet</p>
          <Link
            href="/create"
            className="px-4 py-2 rounded-md bg-purple-600 hover:bg-purple-700 text-white font-medium transition-colors"
          >
            Create your first stream
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {streams.map((s) => (
            <StreamCard
              key={s.pubkey.toBase58()}
              stream={s}
              onAction={() => void refresh(false)}
            />
          ))}
        </div>
      )}
    </main>
  );
}
