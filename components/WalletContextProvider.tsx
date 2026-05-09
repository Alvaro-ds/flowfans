'use client';

// Provider que envuelve la app con la conexión a devnet y el adaptador de Phantom.
// Otros wallets compatibles con Wallet Standard (Solflare, Backpack…) se detectan solos.

import { ReactNode, useMemo } from 'react';
import { clusterApiUrl } from '@solana/web3.js';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import { PhantomWalletAdapter } from '@solana/wallet-adapter-wallets';

// Estilos del modal/botón. Sin esto, el "Select Wallet" sale sin estilos.
import '@solana/wallet-adapter-react-ui/styles.css';

export function WalletContextProvider({ children }: { children: ReactNode }) {
  // Endpoint fijo a devnet. Si en el futuro queremos mainnet, cambiar aquí.
  const endpoint = useMemo(() => clusterApiUrl('devnet'), []);

  // Lista de adapters explícitos. Phantom como principal.
  const wallets = useMemo(() => [new PhantomWalletAdapter()], []);

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
