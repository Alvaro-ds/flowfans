'use client';

// Global app header — mounted in app/layout.tsx so it appears on every
// route. Logo on the left, nav in the middle (md+ only), wallet button on
// the right. Sticky with a frosted-glass background.

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

// Reuse the existing client-only wrapper around WalletMultiButton to avoid
// the SSR hydration mismatch from wallet-adapter-react-ui in the App Router.
const WalletMultiButton = dynamic(
  () => import('@/components/WalletButton'),
  { ssr: false },
);

const NAV_LINKS: { href: string; label: string }[] = [
  { href: '/', label: 'Home' },
  { href: '/create', label: 'Create' },
  { href: '/streams', label: 'Streams' },
  { href: '/follow', label: 'Follow' },
];

export function Header() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-50 bg-black/70 backdrop-blur border-b border-white/10">
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-4 py-3 px-6">
        <Link
          href="/"
          className="text-xl font-bold tracking-tight text-white shrink-0"
        >
          Flowfans
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm">
          {NAV_LINKS.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={
                  isActive
                    ? 'text-white underline underline-offset-4 decoration-2'
                    : 'text-gray-400 hover:text-white transition-colors'
                }
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="shrink-0">
          <WalletMultiButton />
        </div>
      </div>
    </header>
  );
}
