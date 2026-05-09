'use client';

// Página /create — formulario para crear un Stream llamando a createStream del programa.
// Stream ID se genera automáticamente con Date.now() en el momento del submit.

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

// Saca un mensaje legible del error que devuelve Anchor / web3.js.
function extractErrorMessage(err: unknown): string {
  if (!err) return 'Error desconocido';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const e = err as any;
  // 1) Anchor envuelve los errores tipados en e.error.errorMessage
  if (e.error?.errorMessage) return e.error.errorMessage as string;
  // 2) En SendTransactionError los logs del programa traen "AnchorError thrown ..."
  if (Array.isArray(e.logs)) {
    const anchorLog = e.logs.find(
      (l: string) => typeof l === 'string' && l.includes('AnchorError'),
    );
    if (anchorLog) return anchorLog as string;
  }
  // 3) Fallback genérico
  if (typeof e.message === 'string') return e.message;
  return 'Error desconocido';
}

export default function CreateStreamPage() {
  const { publicKey, connected } = useWallet();
  const { connection } = useConnection();
  const program = useProgram();

  const [payeeStr, setPayeeStr] = useState('');
  const [ratePerDayStr, setRatePerDayStr] = useState('');
  const [depositStr, setDepositStr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // --- Validaciones derivadas (sin estado extra) ---
  const payeeError: string | null = (() => {
    if (!payeeStr) return null;
    try {
      // eslint-disable-next-line no-new
      new PublicKey(payeeStr);
      return null;
    } catch {
      return 'Pubkey inválida';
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

    // 1) Parsear payee
    let payeePubkey: PublicKey;
    try {
      payeePubkey = new PublicKey(payeeStr);
    } catch {
      toast.error('Pubkey de payee inválida');
      return;
    }

    // 2) Convertir cantidades humanas -> base units BN
    const depositBN = toBaseUnits(depositNum);
    const rateBaseUnitsPerDay = toBaseUnits(ratePerDayNum);
    // 86400 segundos en un día
    const ratePerSecondBN = rateBaseUnitsPerDay.div(new BN(86400));

    if (ratePerSecondBN.isZero()) {
      toast.warning('Rate demasiado bajo, prueba con un valor mayor');
      return;
    }

    // 3) Validación: el depósito tiene que cubrir al menos 1 minuto de stream
    const oneMinuteCost = ratePerSecondBN.mul(new BN(60));
    if (oneMinuteCost.gt(depositBN)) {
      toast.warning('El depósito no cubre ni un minuto de stream');
      return;
    }

    setSubmitting(true);
    try {
      // 4) Stream ID determinístico por timestamp (basta para el hackathon)
      const streamId = new BN(Date.now());

      // 5) Derivar PDAs
      const [streamPDA] = getStreamPDA(publicKey, payeePubkey, streamId);
      const [vaultPDA] = getVaultPDA(streamPDA);

      // 6) ATA del payer (debe existir; la creó el script de mint)
      const payerATA = getAssociatedTokenAddressSync(MINT_ADDRESS, publicKey);
      try {
        await getAccount(connection, payerATA);
      } catch {
        toast.error('No tienes cuenta de tokens. Pide tokens primero.');
        setSubmitting(false);
        return;
      }

      // 7) Llamada al programa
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

      // 8) Toast verde con link al explorer
      toast.success('Stream creado', {
        description: `Stream ${streamPDA.toBase58().slice(0, 8)}…`,
        action: {
          label: 'Ver en explorer',
          onClick: () =>
            window.open(
              `https://explorer.solana.com/tx/${sig}?cluster=devnet`,
              '_blank',
            ),
        },
        duration: 8000,
      });

      // 9) Reset del formulario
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

  // --- Render: sin wallet, prompt + botón connect ---
  if (!connected) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-6 p-8">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold">Crear Stream</h1>
          <p className="text-sm opacity-70">
            Conecta tu wallet para crear un stream
          </p>
        </div>
        <WalletMultiButton />
      </main>
    );
  }

  // --- Render: con wallet, formulario ---
  return (
    <main className="min-h-screen flex flex-col items-center gap-8 p-8">
      <div className="text-center space-y-2 mt-8">
        <h1 className="text-3xl font-bold">Crear Stream</h1>
        <p className="text-sm opacity-70">Paga a un creator por segundo</p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md flex flex-col gap-5"
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="payee" className="text-sm font-medium">
            Receptor (payee)
          </label>
          <input
            id="payee"
            type="text"
            value={payeeStr}
            onChange={(ev) => setPayeeStr(ev.target.value.trim())}
            placeholder="Pubkey del creator (base58)"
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
            Tokens al día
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
            Depósito inicial (tokens)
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
          {submitting ? 'Creando…' : 'Create Stream'}
        </button>
      </form>
    </main>
  );
}
