'use client';

// Página /streams — lista los streams donde la wallet conectada es payer
// O payee, con counter en vivo en cada card y auto-refresh on-chain cada 10s.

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

  // Refresca la lista on-chain. Marca refreshing si no es la carga inicial,
  // así no parpadea el spinner en cada tick automático.
  const refresh = useCallback(
    async (initial = false) => {
      if (!program || !publicKey) return;
      if (!initial) setRefreshing(true);
      try {
        const data = await fetchMyStreams(connection, program, publicKey);
        // Ordenamos por streamId desc (los más nuevos primero).
        data.sort((a, b) =>
          b.account.streamId.cmp(a.account.streamId),
        );
        setStreams(data);
      } catch (err) {
        console.error('Error fetching streams:', err);
        toast.error('Error al cargar streams');
      } finally {
        if (initial) setLoading(false);
        else setRefreshing(false);
      }
    },
    [connection, program, publicKey],
  );

  // Carga inicial + auto-refresh cada 10s.
  useEffect(() => {
    if (!program || !publicKey) return;
    setLoading(true);
    void refresh(true);

    const id = setInterval(() => {
      void refresh(false);
    }, 10_000);
    return () => clearInterval(id);
  }, [program, publicKey, refresh]);

  // --- Render: sin wallet ---
  if (!connected) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-6 p-8">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold">Mis streams</h1>
          <p className="text-sm opacity-70">
            Conecta tu wallet para ver tus streams
          </p>
        </div>
        <WalletMultiButton />
      </main>
    );
  }

  // --- Render: con wallet ---
  return (
    <main className="min-h-screen flex flex-col gap-6 p-8 max-w-6xl mx-auto w-full">
      <header className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold">Mis streams</h1>
          <p className="text-sm opacity-70">
            Streams donde eres payer o payee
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
          <p className="text-lg opacity-70">Aún no tienes streams</p>
          <Link
            href="/create"
            className="px-4 py-2 rounded-md bg-purple-600 hover:bg-purple-700 text-white font-medium transition-colors"
          >
            Crear tu primer stream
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
