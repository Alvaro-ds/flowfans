'use client';

// Wrapper client-only del WalletMultiButton.
// Lo importamos en app/page.tsx con next/dynamic + { ssr: false } para evitar
// el hydration mismatch típico de wallet-adapter-react-ui en App Router
// (el botón pinta un <i> distinto en SSR vs cliente).

import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';

export default WalletMultiButton;
