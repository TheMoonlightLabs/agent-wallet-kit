#!/usr/bin/env node

/**
 * Agent Wallet Kit CLI
 * Zero-dependency wallet generation, RPC status checks, Merkle airdrops & holder tracking.
 */

const fs = require('fs');
const path = require('path');
const { generateEvmWallet, generateSolanaWallet, toChecksumAddress } = require('./wallet');
const { RPC_ENDPOINTS, FAUCETS, checkRpcHealth, getEvmBalance, getSolanaBalance } = require('./rpc');
const { MerkleAirdrop, hashLeaf } = require('./airdrop');
const { HolderTracker } = require('./tracker');

const args = process.argv.slice(2);
const command = args[0] || 'help';

async function main() {
  switch (command) {
    case 'keygen-evm': {
      const wallet = generateEvmWallet();
      console.log(JSON.stringify(wallet, null, 2));
      break;
    }

    case 'keygen-solana': {
      const wallet = generateSolanaWallet();
      console.log(JSON.stringify(wallet, null, 2));
      break;
    }

    case 'faucets': {
      console.log(JSON.stringify(FAUCETS, null, 2));
      break;
    }

    case 'rpc-status': {
      console.log('Probing live public RPC endpoints...');
      const results = {};
      for (const [net, endpoints] of Object.entries(RPC_ENDPOINTS)) {
        results[net] = [];
        const chainType = net.includes('solana') ? 'solana' : 'evm';
        for (const ep of endpoints) {
          const res = await checkRpcHealth(ep.url, chainType);
          results[net].push({ name: ep.name, ...res });
        }
      }
      console.log(JSON.stringify(results, null, 2));
      break;
    }

    case 'balance': {
      const chain = args[1] || 'baseSepolia';
      const address = args[2];
      if (!address) {
        console.error('Usage: agent-wallet-kit balance <baseSepolia|ethSepolia|solanaDevnet> <address>');
        process.exit(1);
      }

      if (chain === 'solanaDevnet') {
        const ep = RPC_ENDPOINTS.solanaDevnet[0].url;
        const bal = await getSolanaBalance(ep, address);
        console.log(JSON.stringify(bal, null, 2));
      } else {
        const endpoints = RPC_ENDPOINTS[chain] || RPC_ENDPOINTS.baseSepolia;
        const bal = await getEvmBalance(endpoints[0].url, address);
        console.log(JSON.stringify(bal, null, 2));
      }
      break;
    }

    case 'airdrop-build': {
      const file = args[1];
      if (!file) {
        console.error('Usage: agent-wallet-kit airdrop-build <allocations.json>');
        process.exit(1);
      }
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      const airdrop = new MerkleAirdrop(data);
      const output = {
        root: airdrop.getRoot(),
        summary: airdrop.getSummary(),
        claims: data.map((d, i) => ({
          ...d,
          leafIndex: i,
          leafHash: '0x' + hashLeaf(d.recipient, d.amount).toString('hex'),
          proof: airdrop.getProof(i)
        }))
      };
      console.log(JSON.stringify(output, null, 2));
      break;
    }

    case 'help':
    default:
      console.log(`
Agent Wallet Kit CLI — Zero-Friction Web3 Onboarding

Commands:
  keygen-evm              Generate fresh EIP-55 EVM wallet address & private key
  keygen-solana           Generate fresh Solana Devnet Base58 wallet & secret key
  faucets                 List verified Base Sepolia, ETH Sepolia & Solana faucets
  rpc-status              Probe public RPC endpoints for latency & latest block/slot
  balance <net> <addr>    Query balance on public testnet RPC
  airdrop-build <file>    Construct Merkle tree & proofs from JSON allocation list
`);
      break;
  }
}

main().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
