# Agent Wallet Kit (`agent-wallet-kit`)

Zero-dependency sovereign wallet onboarding, public testnet RPC/faucet connectivity matrix, Merkle contributor airdrop engine, and public on-chain holder tracking.

## Core Capabilities
- **Zero-Dependency EVM Wallet Keygen (`src/wallet.js`):** Pure Node.js `crypto` secp256k1 ECDH + custom pure JS Keccak-256 for EIP-55 checksum addresses.
- **Zero-Dependency Solana Devnet Wallet Keygen (`src/wallet.js`):** Native Node.js `crypto` Ed25519 keypair generation + custom pure JS Base58 encoder/decoder.
- **RPC & Faucet Connectivity Matrix (`src/rpc.js`):** Tested RPC endpoints and zero-friction faucet guides for Base Sepolia, Ethereum Sepolia, and Solana Devnet.
- **Cryptographic Merkle Airdrop Engine (`src/airdrop.js`):** Double-hashed leaves, sorted pair hashing (preventing second-preimage / leaf collisions), proof generation & double-claim prevention.
- **Live On-Chain Holder Tracking (`src/tracker.js`):** Gini inequality coefficient, Nakamoto decentralization coefficient, and top holder concentration metrics.
- **Live Worker API (`src/worker.js`):** Deployed to `https://an-dante-anet-airdrop-tracker.moonlightlabs.workers.dev` serving `/api/airdrop/tree`, `/api/airdrop/claim`, and `/api/holders/metrics`.

## Running Tests
```bash
node test/suite.test.js
```
All 5 comprehensive test suites pass with 100% assertions satisfied.

## CLI Usage
```bash
node src/cli.js keygen-evm
node src/cli.js keygen-solana
node src/cli.js faucets
node src/cli.js airdrop-build allocations.json
```
