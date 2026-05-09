'use client';

// Provider that wraps the app with the devnet connection and the Phantom adapter.
// Other Wallet Standard compatible wallets (Solflare, Backpack…) are auto-detected.

import { ReactNode, useMemo } from 'react';
import { clusterApiUrl } from '@solana/web3.js';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import { PhantomWalletAdapter } from '@solana/wallet-adapter-wallets';

// Modal/button styles. Without this, "Select Wallet" renders unstyled.
import '@solana/wallet-adapter-react-ui/styles.css';

export function WalletContextProvider({ children }: { children: ReactNode }) {
  // Endpoint pinned to devnet. If we ever switch to mainnet, change here.
  const endpoint = useMemo(() => clusterApiUrl('devnet'), []);

  // Explicit adapter list. Phantom as the primary one.
  const wallets = useMemo(() => [new PhantomWalletAdapter()], []);

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
