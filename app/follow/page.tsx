'use client';

// /follow page — "continuous tipping" social primitive.
// "Following" a creator means opening a small stream towards them; "unfollow"
// cancels it. No on-chain program changes are needed — this layer is pure UX
// on top of the existing Stream primitive.

import { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { BN } from '@coral-xyz/anchor';
import { PublicKey } from '@solana/web3.js';
import {
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountInstruction,
  getAccount,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { toast } from 'sonner';

import { useProgram } from '@/lib/program';
import { MINT_ADDRESS } from '@/lib/constants';
import { getVaultPDA } from '@/lib/pda';
import { fetchStreamsAsPayer, type StreamWithPubkey } from '@/lib/streams';
import { computeStreamed } from '@/lib/computeStreamed';
import { formatAmount, fromBaseUnits, toBaseUnits } from '@/lib/tokens';
import { createStream } from '@/lib/createStreamHelper';
import { CreatorCard } from '@/components/CreatorCard';

const WalletMultiButton = dynamic(
  () => import('@/components/WalletButton'),
  { ssr: false },
);

// Heuristic to distinguish "tipping" streams from regular subscriptions.
// Streams with rate <= this threshold are considered tips. Temporary —
// a cleaner approach would tag the stream on-chain or keep an off-chain
// registry of "follow" streams. Bumping this number changes how many of
// the user's existing streams are surfaced in /follow.
const TIPPING_RATE_THRESHOLD_PER_DAY = 5;

// Deposit covers 30 days of tipping. Caller can top-up later if they want
// to keep tipping past that.
const DEPOSIT_DAYS = 30;

function explorerTxUrl(sig: string): string {
  return `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractErrorMessage(err: any): string {
  if (!err) return 'Unknown error';
  if (err.error?.errorMessage) return err.error.errorMessage as string;
  if (Array.isArray(err.logs)) {
    const anchorLog = err.logs.find(
      (l: string) => typeof l === 'string' && l.includes('AnchorError'),
    );
    if (anchorLog) return anchorLog as string;
  }
  if (typeof err.message === 'string') return err.message;
  return 'Unknown error';
}

export default function FollowPage() {
  const { publicKey, connected } = useWallet();
  const { connection } = useConnection();
  const program = useProgram();

  // --- Form state ---
  const [creatorStr, setCreatorStr] = useState('');
  const [tokensPerDay, setTokensPerDay] = useState(0.1);
  const [submitting, setSubmitting] = useState(false);

  // --- List state ---
  const [streams, setStreams] = useState<StreamWithPubkey[]>([]);
  const [loading, setLoading] = useState(true);
  const [unfollowingPubkey, setUnfollowingPubkey] = useState<string | null>(
    null,
  );

  // Page-level tick to drive the big total counter.
  const [nowSeconds, setNowSeconds] = useState(() => Date.now() / 1000);

  // Filter the user's "as payer" streams down to active tipping ones.
  const tippingStreams = useMemo(
    () =>
      streams.filter((s) => {
        if (!s.account.isActive) return false;
        const ratePerDay = fromBaseUnits(s.account.ratePerSecond.muln(86400));
        return ratePerDay <= TIPPING_RATE_THRESHOLD_PER_DAY;
      }),
    [streams],
  );

  // Live total tipped across all followed creators.
  const totalTipped = useMemo(() => {
    return tippingStreams.reduce(
      (acc, s) => acc.add(computeStreamed(s.account, nowSeconds)),
      new BN(0),
    );
  }, [tippingStreams, nowSeconds]);

  // --- Validation ---
  const creatorError: string | null = (() => {
    if (!creatorStr) return null;
    try {
      // eslint-disable-next-line no-new
      new PublicKey(creatorStr);
      return null;
    } catch {
      return 'Invalid pubkey';
    }
  })();

  const validRate = tokensPerDay >= 0.01 && tokensPerDay <= 5;

  const canSubmit =
    connected &&
    !!program &&
    !!publicKey &&
    !!creatorStr &&
    creatorError === null &&
    validRate &&
    !submitting;

  // --- Refresh on-chain ---
  const refresh = useCallback(async () => {
    if (!program || !publicKey) return;
    try {
      const list = await fetchStreamsAsPayer(connection, program, publicKey);
      // Sort by streamId desc (newest first).
      list.sort((a, b) => b.account.streamId.cmp(a.account.streamId));
      setStreams(list);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load tipping streams');
    } finally {
      setLoading(false);
    }
  }, [program, publicKey, connection]);

  // Initial load + auto-refresh every 10s while wallet is connected.
  useEffect(() => {
    if (!program || !publicKey) return;
    setLoading(true);
    void refresh();
    const id = setInterval(() => void refresh(), 10_000);
    return () => clearInterval(id);
  }, [program, publicKey, refresh]);

  // 100ms tick to drive the big top counter.
  useEffect(() => {
    const id = setInterval(() => setNowSeconds(Date.now() / 1000), 100);
    return () => clearInterval(id);
  }, []);

  // --- Follow & Tip ---
  const handleFollow = useCallback(async () => {
    if (!program || !publicKey || !canSubmit) return;

    let creator: PublicKey;
    try {
      creator = new PublicKey(creatorStr);
    } catch {
      toast.error('Invalid pubkey');
      return;
    }

    if (creator.equals(publicKey)) {
      toast.error("You can't tip yourself");
      return;
    }

    // Convert tokens/day -> ratePerSecond in base units.
    const ratePerDayBaseUnits = toBaseUnits(tokensPerDay);
    const ratePerSecond = ratePerDayBaseUnits.div(new BN(86400));
    if (ratePerSecond.isZero()) {
      toast.error('Rate too low, try a higher value');
      return;
    }
    // Deposit = rate * 30 days.
    const deposit = ratePerSecond.mul(new BN(DEPOSIT_DAYS * 86400));

    setSubmitting(true);
    try {
      const { signature, streamPDA } = await createStream({
        program,
        connection,
        payer: publicKey,
        payee: creator,
        ratePerSecond,
        deposit,
      });
      toast.success(`Now tipping ${tokensPerDay.toFixed(2)} tokens/day`, {
        description: `Stream ${streamPDA.toBase58().slice(0, 8)}…`,
        action: {
          label: 'View on explorer',
          onClick: () => window.open(explorerTxUrl(signature), '_blank'),
        },
        duration: 8000,
      });
      setCreatorStr('');
      void refresh();
    } catch (err) {
      console.error(err);
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }, [
    program,
    publicKey,
    creatorStr,
    tokensPerDay,
    canSubmit,
    connection,
    refresh,
  ]);

  // --- Unfollow (= cancel) ---
  const handleUnfollow = useCallback(
    async (s: StreamWithPubkey) => {
      if (!program || !publicKey) return;
      const ok = window.confirm(
        'Unfollow and cancel the tipping stream? Unconsumed tokens will be refunded.',
      );
      if (!ok) return;

      const key = s.pubkey.toBase58();
      setUnfollowingPubkey(key);
      try {
        const payerATA = getAssociatedTokenAddressSync(
          MINT_ADDRESS,
          s.account.payer,
        );
        const payeeATA = getAssociatedTokenAddressSync(
          MINT_ADDRESS,
          s.account.payee,
        );

        const preIxs = [];
        try {
          await getAccount(connection, payerATA);
        } catch {
          preIxs.push(
            createAssociatedTokenAccountInstruction(
              publicKey,
              payerATA,
              s.account.payer,
              MINT_ADDRESS,
            ),
          );
        }
        try {
          await getAccount(connection, payeeATA);
        } catch {
          preIxs.push(
            createAssociatedTokenAccountInstruction(
              publicKey,
              payeeATA,
              s.account.payee,
              MINT_ADDRESS,
            ),
          );
        }

        const [vaultPDA] = getVaultPDA(s.pubkey);
        const builder = program.methods.cancel().accounts({
          payer: publicKey,
          stream: s.pubkey,
          vault: vaultPDA,
          payerTokenAccount: payerATA,
          payeeTokenAccount: payeeATA,
          tokenProgram: TOKEN_PROGRAM_ID,
        });
        if (preIxs.length > 0) builder.preInstructions(preIxs);

        const sig = await builder.rpc();
        toast.success('Unfollowed', {
          action: {
            label: 'View on explorer',
            onClick: () => window.open(explorerTxUrl(sig), '_blank'),
          },
          duration: 8000,
        });
        void refresh();
      } catch (err) {
        console.error(err);
        toast.error(extractErrorMessage(err));
      } finally {
        setUnfollowingPubkey(null);
      }
    },
    [program, publicKey, connection, refresh],
  );

  // --- Render: no wallet ---
  if (!connected) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-6 p-8">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold">Continuous tipping</h1>
          <p className="text-sm opacity-70">Connect your wallet to continue</p>
        </div>
        <WalletMultiButton />
      </main>
    );
  }

  // --- Render: connected ---
  return (
    <main className="min-h-screen flex flex-col gap-8 p-8 max-w-4xl mx-auto w-full">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">Continuous tipping</h1>
        <p className="text-sm opacity-70">
          Follow creators and tip them automatically while you do
        </p>
      </header>

      {/* Big top counter, only with 2+ followed creators */}
      {tippingStreams.length >= 2 && (
        <section className="text-center py-8 px-4 rounded-2xl border border-purple-300/30 dark:border-purple-700/40 bg-gradient-to-br from-purple-50/70 to-transparent dark:from-purple-950/30 dark:to-transparent">
          <p className="text-xs uppercase tracking-wider opacity-70">
            Total tipped to all creators
          </p>
          <p className="text-5xl md:text-6xl font-bold font-mono tabular-nums mt-2 text-purple-700 dark:text-purple-300 truncate">
            {formatAmount(totalTipped, 6)}
          </p>
          <p className="text-sm opacity-60 mt-1">tokens</p>
        </section>
      )}

      {/* Follow form */}
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Follow a creator</h2>
        <div className="flex flex-col gap-4 border border-gray-200 dark:border-gray-800 rounded-xl p-5 bg-white/40 dark:bg-black/20">
          <div className="flex flex-col gap-1">
            <label htmlFor="creator" className="text-sm font-medium">
              Creator pubkey
            </label>
            <input
              id="creator"
              type="text"
              value={creatorStr}
              onChange={(ev) => setCreatorStr(ev.target.value.trim())}
              placeholder="e.g. 8KoHSfE5..."
              autoComplete="off"
              spellCheck={false}
              className="border border-gray-300 dark:border-gray-700 rounded-md px-3 py-2 bg-transparent font-mono text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            {creatorError && (
              <span className="text-xs text-red-500">{creatorError}</span>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="rate"
              className="text-sm font-medium flex justify-between items-baseline"
            >
              <span>Tokens per day</span>
              <span className="font-mono text-base">
                {tokensPerDay.toFixed(2)}
              </span>
            </label>
            <input
              id="rate"
              type="range"
              min="0.01"
              max="5"
              step="0.01"
              value={tokensPerDay}
              onChange={(ev) => setTokensPerDay(Number(ev.target.value))}
              className="accent-purple-600"
            />
            <div className="flex justify-between text-[10px] opacity-50 font-mono">
              <span>0.01</span>
              <span>5.00</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleFollow()}
            disabled={!canSubmit}
            className="bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-md py-2.5 font-medium flex items-center justify-center gap-2 transition-colors"
          >
            {submitting && (
              <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            )}
            {submitting ? 'Following…' : 'Follow & Tip'}
          </button>
        </div>
      </section>

      {/* Followed creators */}
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Creators you follow</h2>
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <span className="inline-block w-6 h-6 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : tippingStreams.length === 0 ? (
          <div className="border border-gray-200 dark:border-gray-800 rounded-xl p-6 text-center text-sm opacity-70">
            You&apos;re not following anyone yet. Paste a creator&apos;s pubkey
            above to start tipping continuously.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tippingStreams.map((s) => (
              <CreatorCard
                key={s.pubkey.toBase58()}
                stream={s}
                busy={unfollowingPubkey === s.pubkey.toBase58()}
                onUnfollow={() => void handleUnfollow(s)}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
