# Flowfans

> On-chain Patreon. Pay per second. Cancel anytime.

![Solana](https://img.shields.io/badge/Solana-Devnet-9945FF?logo=solana&logoColor=white)
![Anchor](https://img.shields.io/badge/Anchor-0.29-512BD4)
![Next.js](https://img.shields.io/badge/Next.js-14-000000?logo=next.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-22C55E)

Continuous payment streams between fans and creators. Tokens flow tick-by-tick, on-chain, with no middlemen — fans only pay for what they actually consume.

---

## Why

- Patreon charges creators an **8% platform fee** on every dollar fans send.
- Subscriptions are **all-or-nothing**: cancel mid-month and you lose what you paid for unused days.
- Creator payouts are **delayed up to 30 days**.

## How Flowfans solves it

- **No platform fee.** Tokens move directly from a fan-funded escrow vault to the creator on-chain. The protocol takes nothing.
- **Pro-rata cancellation.** Cancel after 12 days of a 30-day plan and the creator keeps 12 days; you get the remaining 18 back, instantly.
- **Continuous payouts.** Earnings accrue every second. Creators can withdraw any time — no monthly batching.

---

## What makes this different

### Pro-rata cancellation
Web2 subscriptions are accounting fictions: you "buy a month" and that's it. On Flowfans the contract tracks the exact streamed amount in real time. Cancel mid-stream and the math splits the deposit precisely between consumed and unconsumed — settled atomically in a single on-chain transaction.

### Continuous tipping
A new social primitive: **follow a creator → automatically tip them while you follow**. 0.10 tokens per day per creator. Trivial individually, meaningful in aggregate. Only viable on Solana, where transaction fees are sub-cent. Implemented as small streams that get cancelled when you unfollow — zero changes to the on-chain program.

---

## Live on Solana Devnet

- **Program ID:** `2cghsSQA9ZAer5AtG8v7x8Cm7DcdD3YotxGYZ3AXLxSi`
- **Mock USDC mint (devnet):** `BAsDyN7o5mXdwbjPneUzKawiRMLyFqtoAia7EVS6roBT`
- **Frontend:** [flowfans.vercel.app](https://flowfans.vercel.app)
- **Demo video:** [Watch on Loom](https://www.loom.com/share/e0bf2a71869644ccb0150667cef75e47)
- **GitHub:** [Alvaro-ds/flowfans](https://github.com/Alvaro-ds/flowfans)

---

## Architecture

### On-chain program
- Rust + Anchor.
- 6 instructions: `createStream`, `withdraw`, `topUp`, `cancel`, `pause`, `resume`.
- 2 PDAs per stream: a `Stream` account (state) and a `Vault` token account (escrow under program authority).
- Fully on-chain accounting:
  ```
  streamed = (now - lastWithdrawnTime) × ratePerSecond
  ```
  No off-chain server is involved at any point.

### Frontend
- Next.js 14 App Router + TypeScript.
- `@coral-xyz/anchor` 0.29 client.
- Wallet integration via `@solana/wallet-adapter`.
- **Live counters** computed off-chain mirroring the contract's exact formula, so the UI updates every 100ms without RPC calls; the on-chain account is re-fetched every 10 s to stay authoritative.

---

## Quick start

### Prerequisites
- Node.js 20+
- A Solana wallet with devnet SOL (Phantom recommended)

### Run locally

```bash
git clone https://github.com/Alvaro-ds/flowfans.git
cd flowfans
npm install
npm run dev
```

Open <http://localhost:3000>.

### Get test tokens

The repo ships with a script that mints the devnet mock USDC to any wallet, using the mint authority's keypair.

```bash
# 1. Place the mint-authority keypair in scripts/playground-keypair.json
#    (gitignored — solana-keygen format: 64-byte JSON array).
# 2. Mint 1000 mock USDC to your Phantom wallet:
npm run mint -- <YOUR_PHANTOM_PUBKEY> 1000
```

The script verifies the keypair really is the mint authority before sending the transaction.

---

## Project structure

```
app/
  page.tsx                # Landing
  layout.tsx              # Root layout, mounts global Header + WalletProvider
  create/page.tsx         # Create a custom stream
  streams/page.tsx        # List streams (as payer or payee)
  follow/page.tsx         # Continuous tipping
components/
  Header.tsx              # Sticky global nav + wallet button
  StreamCard.tsx          # Stream tile with live counters and actions
  CreatorCard.tsx         # Compact tipping card with hashed avatar
  WalletContextProvider.tsx  # Devnet RPC + Phantom adapter
  landing/                # Hero, ProblemSection, HowItWorks, etc.
lib/
  constants.ts            # Program ID, mint, decimals
  idl.ts, idl.json        # Anchor IDL
  pda.ts                  # Stream + Vault PDA derivation
  program.ts              # useProgram hook
  streams.ts              # getProgramAccounts filters + decode
  computeStreamed.ts      # Off-chain mirror of the contract math
  tokens.ts               # Base-units / human conversion
  createStreamHelper.ts   # Shared create logic (used by /create and /follow)
scripts/
  mint-tokens.ts          # CLI to mint mock USDC on devnet
idl.json                  # Anchor IDL of the deployed program
```

---

## The on-chain program

### Stream account

| Field                   | Type     | Notes                            |
|-------------------------|----------|----------------------------------|
| `payer`, `payee`        | `Pubkey` | The two parties                  |
| `mint`                  | `Pubkey` | SPL token mint of the stream     |
| `streamId`              | `u64`    | Unique per (payer, payee) pair   |
| `ratePerSecond`         | `u64`    | Base units per second            |
| `startTime`             | `i64`    | Stream creation timestamp        |
| `lastWithdrawnTime`     | `i64`    | Last withdraw / pause cursor     |
| `depositedAmount`       | `u64`    | Total deposited                  |
| `withdrawnAmount`       | `u64`    | Total withdrawn so far           |
| `isActive`, `isPaused`  | `bool`   | Lifecycle flags                  |
| `bump`                  | `u8`     | PDA bump                         |

### Streamed-amount math

The exact on-chain calculation, capped by what's still in the vault:

```rust
let elapsed = (now - stream.last_withdrawn_time) as u64;
let mut streamed = elapsed.saturating_mul(stream.rate_per_second);
let available = stream
    .deposited_amount
    .saturating_sub(stream.withdrawn_amount);
if streamed > available {
    streamed = available;
}
```

### Vault PDA

Each stream owns a `Vault` token account whose authority is a PDA derived from the stream's pubkey. Only the program can move tokens out of it — neither the payer nor the payee has direct custody of the escrow.

PDAs:
- **Stream:** `["stream", payer, payee, streamId]`
- **Vault:** `["vault", stream]`

---

## Tech stack

- Solana
- Anchor 0.29
- Next.js 14
- TypeScript
- Tailwind CSS
- `@solana/web3.js`, `@solana/spl-token`
- `sonner` (toasts)

---

## Roadmap

- [ ] Mainnet deployment with real USDC
- [ ] Conditional streams (Pyth oracle integration)
- [ ] Mobile app (Solana Mobile Stack)
- [ ] Auto-renewal subscriptions
- [ ] Helius webhooks for real-time notifications

---

## License

MIT.

---

Built for the **Dev3pack Hackathon 2026**.
