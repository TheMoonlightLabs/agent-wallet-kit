/**
 * Public RPC Matrix & Faucet Connectivity Checker
 * Base Sepolia (chain 84532), Ethereum Sepolia (chain 11155111), and Solana Devnet.
 * Zero external dependencies (uses native fetch).
 */

const RPC_ENDPOINTS = {
  baseSepolia: [
    { url: 'https://sepolia.base.org', name: 'Base Official' },
    { url: 'https://base-sepolia-rpc.publicnode.com', name: 'PublicNode' }
  ],
  ethSepolia: [
    { url: 'https://rpc.sepolia.org', name: 'Ethereum Sepolia Public' },
    { url: 'https://ethereum-sepolia-rpc.publicnode.com', name: 'PublicNode Sepolia' }
  ],
  solanaDevnet: [
    { url: 'https://api.devnet.solana.com', name: 'Solana Devnet Official' }
  ]
};

const FAUCETS = [
  {
    network: 'Base Sepolia',
    name: 'Base Official Faucet',
    url: 'https://www.coinbase.com/faucets/base-ethereum-sepolia-faucet',
    method: 'Web UI / Coinbase Account / 0.1 ETH per day'
  },
  {
    network: 'Base Sepolia',
    name: 'QuickNode Base Sepolia Faucet',
    url: 'https://faucet.quicknode.com/base/sepolia',
    method: 'Web UI / EVM address'
  },
  {
    network: 'Ethereum Sepolia',
    name: 'Google Cloud Web3 Faucet',
    url: 'https://cloud.google.com/application/web3/faucet/ethereum/sepolia',
    method: 'Web UI / Google login / 0.05 ETH per day'
  },
  {
    network: 'Ethereum Sepolia',
    name: 'Sepolia PoW Faucet',
    url: 'https://sepolia-faucet.pk910.de',
    method: 'Proof-of-Work mining in browser (zero auth)'
  },
  {
    network: 'Solana Devnet',
    name: 'Official Solana Devnet Faucet',
    url: 'https://faucet.solana.com',
    method: 'Web UI / Proof-of-work (RPC airdrop endpoint returned 410)'
  }
];

/**
 * Check connectivity and fetch block number / slot via public JSON-RPC
 */
async function checkRpcHealth(rpcUrl, chainType = 'evm') {
  const start = Date.now();
  try {
    let body;
    if (chainType === 'evm') {
      body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_blockNumber', params: [] });
    } else {
      body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getSlot', params: [] });
    }

    const res = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body
    });

    const elapsed = Date.now() - start;
    if (!res.ok) {
      return { url: rpcUrl, ok: false, status: res.status, elapsedMs: elapsed };
    }

    const data = await res.json();
    let currentNumber = null;
    if (chainType === 'evm' && data.result) {
      currentNumber = parseInt(data.result, 16);
    } else if (chainType === 'solana' && data.result) {
      currentNumber = data.result;
    }

    return {
      url: rpcUrl,
      ok: true,
      currentNumber,
      elapsedMs: elapsed
    };
  } catch (err) {
    return {
      url: rpcUrl,
      ok: false,
      error: err.message,
      elapsedMs: Date.now() - start
    };
  }
}

/**
 * Check balance for EVM address on public RPC
 */
async function getEvmBalance(rpcUrl, address) {
  const body = JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'eth_getBalance',
    params: [address, 'latest']
  });

  const res = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body
  });
  if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  const wei = BigInt(data.result || '0x0');
  const eth = Number(wei) / 1e18;
  return { address, wei: wei.toString(), eth };
}

/**
 * Check balance for Solana address on Devnet RPC
 */
async function getSolanaBalance(rpcUrl, address) {
  const body = JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'getBalance',
    params: [address]
  });

  const res = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body
  });
  if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  const lamports = BigInt(data.result?.value || 0);
  const sol = Number(lamports) / 1e9;
  return { address, lamports: lamports.toString(), sol };
}

module.exports = {
  RPC_ENDPOINTS,
  FAUCETS,
  checkRpcHealth,
  getEvmBalance,
  getSolanaBalance
};
