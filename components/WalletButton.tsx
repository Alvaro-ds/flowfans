'use client';

// Client-only wrapper around WalletMultiButton.
// Imported in app/page.tsx via next/dynamic + { ssr: false } to avoid the
// typical hydration mismatch from wallet-adapter-react-ui in the App Router
// (the button renders a different <i> in SSR vs client).

import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';

export default WalletMultiButton;
