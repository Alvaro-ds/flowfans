'use client';

// StreamCard — a stream's card with live counter and action buttons.
// The counter updates every 100ms via offchain calculation. The actions
// (withdraw / cancel / pause / resume / topUp) call the Anchor program.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { BN } from '@coral-xyz/anchor';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import {
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountInstruction,
  getAccount,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';
import { toast } from 'sonner';

import { useProgram } from '@/lib/program';
import { MINT_ADDRESS } from '@/lib/constants';
import { getVaultPDA } from '@/lib/pda';
import { formatAmount, fromBaseUnits, toBaseUnits } from '@/lib/tokens';
import { computeStreamed } from '@/lib/computeStreamed';
import type { StreamWithPubkey } from '@/lib/streams';

interface Props {
  stream: StreamWithPubkey;
  // Callback so the parent page can refresh the list after an action.
  onAction: () => void;
}

// Pulls a readable message out of Anchor / web3.js errors.
function extractErrorMessage(err: unknown): string {
  if (!err) return 'Unknown error';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const e = err as any;
  if (e.error?.errorMessage) return e.error.errorMessage as string;
  if (Array.isArray(e.logs)) {
    const anchorLog = e.logs.find(
      (l: string) => typeof l === 'string' && l.includes('AnchorError'),
    );
    if (anchorLog) return anchorLog as string;
  }
  if (typeof e.message === 'string') return e.message;
  return 'Unknown error';
}

function truncatePubkey(pk: string): string {
  return `${pk.slice(0, 4)}…${pk.slice(-4)}`;
}

function explorerTxUrl(sig: string): string {
  return `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
}

export function StreamCard({ stream, onAction }: Props) {
  const { publicKey } = useWallet();
  const { connection } = useConnection();
  const program = useProgram();

  const account = stream.account;

  const isPayer = useMemo(
    () => (publicKey ? publicKey.equals(account.payer) : false),
    [publicKey, account.payer],
  );
  const isPayee = useMemo(
    () => (publicKey ? publicKey.equals(account.payee) : false),
    [publicKey, account.payee],
  );

  // Visual counter for the "streamed total". Never decreases.
  const [streamedDisplay, setStreamedDisplay] = useState<BN>(
    () => account.withdrawnAmount,
  );

  // Reset when the account changes (on-chain refresh).
  useEffect(() => {
    setStreamedDisplay((prev: BN) => {
      const init = computeStreamed(account, Date.now() / 1000);
      return init.gt(prev) ? init : prev;
    });
  }, [account]);

  // 100ms tick — no RPC.
  useEffect(() => {
    const id = setInterval(() => {
      const next = computeStreamed(account, Date.now() / 1000);
      setStreamedDisplay((prev: BN) => (next.gt(prev) ? next : prev));
    }, 100);
    return () => clearInterval(id);
  }, [account]);

  // What hasn't flowed yet — drops as streamed rises.
  const available = useMemo(() => {
    const diff = account.depositedAmount.sub(streamedDisplay);
    return diff.isNeg() ? new BN(0) : diff;
  }, [account.depositedAmount, streamedDisplay]);

  // Rate per day = ratePerSecond * 86400, in base units.
  const ratePerDay = useMemo(
    () => account.ratePerSecond.muln(86400),
    [account.ratePerSecond],
  );

  // Visual status.
  const status: 'active' | 'paused' | 'cancelled' = !account.isActive
    ? 'cancelled'
    : account.isPaused
      ? 'paused'
      : 'active';

  // --- Actions ---
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const isBusy = busyAction !== null;

  // Shared helper that wraps an async action with toasts and refresh.
  const runAction = useCallback(
    async (
      label: string,
      successText: string,
      fn: () => Promise<string>,
    ) => {
      if (isBusy) return;
      setBusyAction(label);
      try {
        const sig = await fn();
        toast.success(successText, {
          action: {
            label: 'View on explorer',
            onClick: () => window.open(explorerTxUrl(sig), '_blank'),
          },
          duration: 8000,
        });
        onAction();
      } catch (err) {
        console.error(err);
        toast.error(extractErrorMessage(err));
      } finally {
        setBusyAction(null);
      }
    },
    [isBusy, onAction],
  );

  // Withdraw — only the payee can call this.
  const handleWithdraw = useCallback(() => {
    if (!program || !publicKey) return;
    void runAction('withdraw', 'Withdrawal complete', async () => {
      const payeeATA = getAssociatedTokenAddressSync(MINT_ADDRESS, publicKey);
      const [vaultPDA] = getVaultPDA(stream.pubkey);

      // If the payee's ATA doesn't exist, create it in the same tx.
      let needsCreateATA = false;
      try {
        await getAccount(connection, payeeATA);
      } catch {
        needsCreateATA = true;
      }

      const builder = program.methods.withdraw().accounts({
        payee: publicKey,
        stream: stream.pubkey,
        vault: vaultPDA,
        payeeTokenAccount: payeeATA,
        tokenProgram: TOKEN_PROGRAM_ID,
      });

      if (needsCreateATA) {
        builder.preInstructions([
          createAssociatedTokenAccountInstruction(
            publicKey, // pays the rent
            payeeATA,
            publicKey, // owner = payee
            MINT_ADDRESS,
          ),
        ]);
      }

      return builder.rpc();
    });
  }, [program, publicKey, connection, stream.pubkey, runAction]);

  // Cancel — payer only. Confirmation because it's destructive.
  const handleCancel = useCallback(() => {
    if (!program || !publicKey) return;
    const ok = window.confirm(
      'Are you sure? This closes the stream and refunds the unconsumed amount.',
    );
    if (!ok) return;

    void runAction('cancel', 'Stream cancelled', async () => {
      const payerATA = getAssociatedTokenAddressSync(
        MINT_ADDRESS,
        account.payer,
      );
      const payeeATA = getAssociatedTokenAddressSync(
        MINT_ADDRESS,
        account.payee,
      );

      // Check/create ATAs (the payer signs and pays the rent).
      const preIxs = [];
      try {
        await getAccount(connection, payerATA);
      } catch {
        preIxs.push(
          createAssociatedTokenAccountInstruction(
            publicKey,
            payerATA,
            account.payer,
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
            account.payee,
            MINT_ADDRESS,
          ),
        );
      }

      const [vaultPDA] = getVaultPDA(stream.pubkey);

      const builder = program.methods.cancel().accounts({
        payer: publicKey,
        stream: stream.pubkey,
        vault: vaultPDA,
        payerTokenAccount: payerATA,
        payeeTokenAccount: payeeATA,
        tokenProgram: TOKEN_PROGRAM_ID,
      });

      if (preIxs.length > 0) builder.preInstructions(preIxs);

      return builder.rpc();
    });
  }, [
    program,
    publicKey,
    connection,
    stream.pubkey,
    account.payer,
    account.payee,
    runAction,
  ]);

  // Pause / Resume — payer only.
  const handlePause = useCallback(() => {
    if (!program || !publicKey) return;
    void runAction('pause', 'Stream paused', async () =>
      program.methods
        .pause()
        .accounts({ payer: publicKey, stream: stream.pubkey })
        .rpc(),
    );
  }, [program, publicKey, stream.pubkey, runAction]);

  const handleResume = useCallback(() => {
    if (!program || !publicKey) return;
    void runAction('resume', 'Stream resumed', async () =>
      program.methods
        .resume()
        .accounts({ payer: publicKey, stream: stream.pubkey })
        .rpc(),
    );
  }, [program, publicKey, stream.pubkey, runAction]);

  // TopUp — payer only. Asks for the amount via a native prompt.
  const handleTopUp = useCallback(() => {
    if (!program || !publicKey) return;
    const input = window.prompt('How many tokens to add?');
    if (input === null) return; // cancel
    const amount = Number(input);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('Invalid amount');
      return;
    }

    void runAction('topup', `+${amount} tokens added`, async () => {
      const payerATA = getAssociatedTokenAddressSync(MINT_ADDRESS, publicKey);
      const [vaultPDA] = getVaultPDA(stream.pubkey);
      const amountBN = toBaseUnits(amount);

      return program.methods
        .topUp(amountBN)
        .accounts({
          payer: publicKey,
          stream: stream.pubkey,
          vault: vaultPDA,
          payerTokenAccount: payerATA,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();
    });
  }, [program, publicKey, stream.pubkey, runAction]);

  // --- Render helpers ---

  const counterParty = isPayer ? account.payee : account.payer;
  const counterPartyLabel = isPayer ? 'To' : 'From';
  const roleBadgeClass = isPayer
    ? 'bg-pink-100 text-pink-700 dark:bg-pink-900/40 dark:text-pink-300'
    : 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300';
  const roleBadgeText = isPayer ? 'Sending' : 'Receiving';

  const statusBadge = {
    active: {
      label: 'Active',
      className:
        'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
    },
    paused: {
      label: 'Paused',
      className:
        'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
    },
    cancelled: {
      label: 'Cancelled',
      className:
        'bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-400',
    },
  }[status];

  // Anything to withdraw right now? Only relevant for Withdraw.
  const pendingForPayee = streamedDisplay.sub(account.withdrawnAmount);
  const canWithdraw =
    isPayee && account.isActive && !account.isPaused && pendingForPayee.gtn(0);

  return (
    <div className="border border-gray-200 dark:border-gray-800 rounded-xl p-6 flex flex-col gap-4 bg-white/40 dark:bg-black/20 hover:border-gray-400 dark:hover:border-gray-600 transition-colors">
      {/* Cabecera: rol + status */}
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-xs font-semibold px-2 py-0.5 rounded-full ${roleBadgeClass}`}
        >
          {roleBadgeText}
        </span>
        <span
          className={`text-xs font-semibold px-2 py-0.5 rounded-full ${statusBadge.className}`}
        >
          {statusBadge.label}
        </span>
      </div>

      {/* Contraparte */}
      <div className="text-sm">
        <span className="opacity-60">{counterPartyLabel}:</span>{' '}
        <code className="font-mono">
          {truncatePubkey(counterParty.toBase58())}
        </code>
      </div>

      {/* Three large numbers */}
      <div className="grid grid-cols-3 gap-4 py-2">
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="text-[10px] uppercase tracking-wider opacity-60">
            Streamed
          </span>
          <span className="text-lg md:text-xl font-bold font-mono tabular-nums truncate">
            {formatAmount(streamedDisplay, 6)}
          </span>
        </div>
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="text-[10px] uppercase tracking-wider opacity-60">
            Withdrawn
          </span>
          <span className="text-lg md:text-xl font-bold font-mono tabular-nums opacity-80 truncate">
            {formatAmount(account.withdrawnAmount, 6)}
          </span>
        </div>
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="text-[10px] uppercase tracking-wider opacity-60">
            Available
          </span>
          <span className="text-lg md:text-xl font-bold font-mono tabular-nums truncate">
            {formatAmount(available, 6)}
          </span>
        </div>
      </div>

      {/* Rate */}
      <div className="text-sm opacity-70">
        {fromBaseUnits(ratePerDay).toFixed(2)} tokens/day
      </div>

      {/* Buttons depending on role and status */}
      <div className="flex flex-wrap gap-2 mt-2">
        {isPayee && account.isActive && (
          <button
            type="button"
            onClick={handleWithdraw}
            disabled={isBusy || !canWithdraw}
            className="px-3 py-1.5 text-sm rounded-md bg-green-600 hover:bg-green-700 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            title={
              !canWithdraw && account.isActive && !account.isPaused
                ? 'Nothing to withdraw yet'
                : undefined
            }
          >
            {busyAction === 'withdraw' ? 'Withdrawing…' : 'Withdraw'}
          </button>
        )}

        {isPayer && account.isActive && (
          <>
            <button
              type="button"
              onClick={handleCancel}
              disabled={isBusy}
              className="px-3 py-1.5 text-sm rounded-md bg-red-600 hover:bg-red-700 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {busyAction === 'cancel' ? 'Cancelling…' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={handleTopUp}
              disabled={isBusy}
              className="px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {busyAction === 'topup' ? 'Adding…' : 'Top Up'}
            </button>
            {account.isPaused ? (
              <button
                type="button"
                onClick={handleResume}
                disabled={isBusy}
                className="px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {busyAction === 'resume' ? 'Resuming…' : 'Resume'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePause}
                disabled={isBusy}
                className="px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {busyAction === 'pause' ? 'Pausing…' : 'Pause'}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
