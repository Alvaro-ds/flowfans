'use client';

// /create page — form to create a Stream by calling the program's createStream.
// Stream ID is auto-generated with Date.now() at submit time.

import { useState, type FormEvent } from 'react';
import dynamic from 'next/dynamic';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import {
  PublicKey,
  SystemProgram,
  SYSVAR_RENT_PUBKEY,
} from '@solana/web3.js';
import {
  TOKEN_PROGRAM_ID,
  getAccount,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';
import { BN } from '@coral-xyz/anchor';
import { toast } from 'sonner';

import { useProgram } from '@/lib/program';
import { MINT_ADDRESS } from '@/lib/constants';
import { getStreamPDA, getVaultPDA } from '@/lib/pda';
import { toBaseUnits } from '@/lib/tokens';

const WalletMultiButton = dynamic(
  () => import('@/components/WalletButton'),
  { ssr: false },
);

// Pulls a readable message out of the error returned by Anchor / web3.js.
function extractErrorMessage(err: unknown): string {
  if (!err) return 'Unknown error';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const e = err as any;
  // 1) Anchor wraps typed errors in e.error.errorMessage
  if (e.error?.errorMessage) return e.error.errorMessage as string;
  // 2) On SendTransactionError, the program logs carry "AnchorError thrown ..."
  if (Array.isArray(e.logs)) {
    const anchorLog = e.logs.find(
      (l: string) => typeof l === 'string' && l.includes('AnchorError'),
    );
    if (anchorLog) return anchorLog as string;
  }
  // 3) Generic fallback
  if (typeof e.message === 'string') return e.message;
  return 'Unknown error';
}

export default function CreateStreamPage() {
  const { publicKey, connected } = useWallet();
  const { connection } = useConnection();
  const program = useProgram();

  const [payeeStr, setPayeeStr] = useState('');
  const [ratePerDayStr, setRatePerDayStr] = useState('');
  const [depositStr, setDepositStr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // --- Derived validations (no extra state) ---
  const payeeError: string | null = (() => {
    if (!payeeStr) return null;
    try {
      // eslint-disable-next-line no-new
      new PublicKey(payeeStr);
      return null;
    } catch {
      return 'Invalid pubkey';
    }
  })();

  const ratePerDayNum = Number(ratePerDayStr);
  const depositNum = Number(depositStr);
  const validRate = Number.isFinite(ratePerDayNum) && ratePerDayNum > 0;
  const validDeposit = Number.isFinite(depositNum) && depositNum > 0;

  const canSubmit =
    connected &&
    !!program &&
    !!payeeStr &&
    payeeError === null &&
    validRate &&
    validDeposit &&
    !submitting;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!program || !publicKey) return;

    // 1) Parse payee
    let payeePubkey: PublicKey;
    try {
      payeePubkey = new PublicKey(payeeStr);
    } catch {
      toast.error('Invalid payee pubkey');
      return;
    }

    // 2) Convert human amounts -> base units BN
    const depositBN = toBaseUnits(depositNum);
    const rateBaseUnitsPerDay = toBaseUnits(ratePerDayNum);
    // 86400 seconds in a day
    const ratePerSecondBN = rateBaseUnitsPerDay.div(new BN(86400));

    if (ratePerSecondBN.isZero()) {
      toast.warning('Rate too low, try a higher value');
      return;
    }

    // 3) Validation: deposit must cover at least 1 minute of streaming
    const oneMinuteCost = ratePerSecondBN.mul(new BN(60));
    if (oneMinuteCost.gt(depositBN)) {
      toast.warning("Deposit doesn't cover even one minute of streaming");
      return;
    }

    setSubmitting(true);
    try {
      // 4) Deterministic Stream ID via timestamp (good enough for the hackathon)
      const streamId = new BN(Date.now());

      // 5) Derive PDAs
      const [streamPDA] = getStreamPDA(publicKey, payeePubkey, streamId);
      const [vaultPDA] = getVaultPDA(streamPDA);

      // 6) Payer's ATA (must exist; created by the mint script)
      const payerATA = getAssociatedTokenAddressSync(MINT_ADDRESS, publicKey);
      try {
        await getAccount(connection, payerATA);
      } catch {
        toast.error("You don't have a token account. Request tokens first.");
        setSubmitting(false);
        return;
      }

      // 7) Call the program
      const sig = await program.methods
        .createStream(streamId, ratePerSecondBN, depositBN)
        .accounts({
          payer: publicKey,
          payee: payeePubkey,
          mint: MINT_ADDRESS,
          stream: streamPDA,
          vault: vaultPDA,
          payerTokenAccount: payerATA,
          systemProgram: SystemProgram.programId,
          tokenProgram: TOKEN_PROGRAM_ID,
          rent: SYSVAR_RENT_PUBKEY,
        })
        .rpc();

      // 8) Green toast with explorer link
      toast.success('Stream created', {
        description: `Stream ${streamPDA.toBase58().slice(0, 8)}…`,
        action: {
          label: 'View on explorer',
          onClick: () =>
            window.open(
              `https://explorer.solana.com/tx/${sig}?cluster=devnet`,
              '_blank',
            ),
        },
        duration: 8000,
      });

      // 9) Reset the form
      setPayeeStr('');
      setRatePerDayStr('');
      setDepositStr('');
    } catch (err) {
      console.error(err);
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  // --- Render: no wallet, prompt + connect button ---
  if (!connected) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-6 p-8">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold">Create Stream</h1>
          <p className="text-sm opacity-70">
            Connect your wallet to create a stream
          </p>
        </div>
        <WalletMultiButton />
      </main>
    );
  }

  // --- Render: wallet connected, form ---
  return (
    <main className="min-h-screen flex flex-col items-center gap-8 p-8">
      <div className="text-center space-y-2 mt-8">
        <h1 className="text-3xl font-bold">Create Stream</h1>
        <p className="text-sm opacity-70">Pay a creator by the second</p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md flex flex-col gap-5"
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="payee" className="text-sm font-medium">
            Recipient (payee)
          </label>
          <input
            id="payee"
            type="text"
            value={payeeStr}
            onChange={(ev) => setPayeeStr(ev.target.value.trim())}
            placeholder="Creator pubkey (base58)"
            autoComplete="off"
            spellCheck={false}
            className="border border-gray-300 dark:border-gray-700 rounded-md px-3 py-2 bg-transparent font-mono text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
          {payeeError && (
            <span className="text-xs text-red-500">{payeeError}</span>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="rate" className="text-sm font-medium">
            Tokens per day
          </label>
          <input
            id="rate"
            type="number"
            min="0"
            step="any"
            value={ratePerDayStr}
            onChange={(ev) => setRatePerDayStr(ev.target.value)}
            placeholder="5"
            className="border border-gray-300 dark:border-gray-700 rounded-md px-3 py-2 bg-transparent focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="deposit" className="text-sm font-medium">
            Initial deposit (tokens)
          </label>
          <input
            id="deposit"
            type="number"
            min="0"
            step="any"
            value={depositStr}
            onChange={(ev) => setDepositStr(ev.target.value)}
            placeholder="30"
            className="border border-gray-300 dark:border-gray-700 rounded-md px-3 py-2 bg-transparent focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        </div>

        <button
          type="submit"
          disabled={!canSubmit}
          className="bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-md py-2.5 font-medium flex items-center justify-center gap-2 transition-colors"
        >
          {submitting && (
            <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          )}
          {submitting ? 'Creating…' : 'Create Stream'}
        </button>
      </form>
    </main>
  );
}
