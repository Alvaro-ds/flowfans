import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Toaster } from "sonner";
import { WalletContextProvider } from "@/components/WalletContextProvider";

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
  title: "Flowfans — Patreon onchain",
  description: "Pagas por segundo. Cancelas cuando quieras.",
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
        {/* WalletContextProvider expone connection + wallet a toda la app */}
        <WalletContextProvider>
          {children}
          {/* Toaster global de sonner. richColors da verde/rojo nativos. */}
          <Toaster richColors position="bottom-right" />
        </WalletContextProvider>
      </body>
    </html>
  );
}
