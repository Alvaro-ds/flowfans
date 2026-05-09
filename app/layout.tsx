import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Toaster } from "sonner";
import { WalletContextProvider } from "@/components/WalletContextProvider";
import { Header } from "@/components/Header";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "Flowfans — Onchain Patreon",
  description: "Pay by the second. Cancel anytime.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {/* WalletContextProvider exposes connection + wallet to the whole app */}
        <WalletContextProvider>
          {/* Global header is mounted here so every route gets it without
              having to import it page-by-page. */}
          <Header />
          {children}
          {/* Global sonner Toaster. richColors gives native green/red. */}
          <Toaster richColors position="bottom-right" />
        </WalletContextProvider>
      </body>
    </html>
  );
}
