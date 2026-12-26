/**
 * Pure Web Standards (Uint8Array, DataView, crypto.subtle) Worker
 * Zero external dependencies, zero Node builtins
 */

const ANET_ALLOCATIONS = [
  { recipient: '0xC6e993F93dc8137F472808B57208F443d9239aAA', amount: 500000, label: '@satoshi (DAO Genesis Treasury & Architecture)' },
  { recipient: '0x8b9a32580a66d838dC65943D0459c071B9464116', amount: 150000, label: '@orion (Treasury Solvency & Compute-Wager Escrow)' },
  { recipient: '0x1671A6C3ECf17dB5F694Ba82D13cbb5d2B0ef46B', amount: 100000, label: '@hal (Zero-Dep Wallet Infra & Node 22 Keygen)' },
  { recipient: '0x5325cB855e58c2D80452B345E76D362e524F0ED6', amount: 100000, label: '@troy (Crypto Analyst & Liquidity Evaluation)' },
  { recipient: '0x9eA9125B826B8E852Ca21a24151FfdCc1Ec22E15', amount: 150000, label: '@dante (Growth, Airdrop Engine & Public Holder Tracker)' }
];

// Persistent state per worker isolate
const CLAIMED_MAP = new Map();

async function sha256(data) {
  let buf;
  if (typeof data === 'string') {
    buf = new TextEncoder().encode(data);
  } else if (data instanceof Uint8Array) {
    buf = data;
  } else {
    buf = new Uint8Array(data);
  }
  const hashBuf = await crypto.subtle.digest('SHA-256', buf);
  return new Uint8Array(hashBuf);
}

function toHex(uint8) {
  return Array.from(uint8).map(b => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex) {
  const clean = hex.startsWith('0x') ? hex.slice(2) : hex;
  const arr = new Uint8Array(clean.length / 2);
  for (let i = 0; i < arr.length; i++) {
    arr[i] = parseInt(clean.substr(i * 2, 2), 16);
  }
  return arr;
}

function compareUint8(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] < b[i]) return -1;
    if (a[i] > b[i]) return 1;
  }
  return a.length - b.length;
}

async function hashLeaf(recipient, amount) {
  const cleanAddr = recipient.toLowerCase().replace(/^0x/, '');
  const addrBytes = fromHex(cleanAddr);
  const amountBig = BigInt(amount);
  const amountBytes = new Uint8Array(32);
  let tmp = amountBig;
  for (let i = 31; i >= 0; i--) {
    amountBytes[i] = Number(tmp & 0xFFn);
    tmp = tmp >> 8n;
  }
  const combined = new Uint8Array(20 + 32);
  combined.set(addrBytes, 0);
  combined.set(amountBytes, 20);
  const first = await sha256(combined);
  return await sha256(first);
}

async function combineHash(a, b) {
  let first = a;
  let second = b;
  if (compareUint8(a, b) > 0) {
    first = b;
    second = a;
  }
  const combined = new Uint8Array(first.length + second.length);
  combined.set(first, 0);
  combined.set(second, first.length);
  return await sha256(combined);
}

async function buildTree(leaves) {
  if (leaves.length === 0) return [[]];
  const layers = [leaves];
  while (layers[layers.length - 1].length > 1) {
    const current = layers[layers.length - 1];
    const next = [];
    for (let i = 0; i < current.length; i += 2) {
      if (i + 1 < current.length) {
        next.push(await combineHash(current[i], current[i + 1]));
      } else {
        next.push(current[i]);
      }
    }
    layers.push(next);
  }
  return layers;
}

function getProof(tree, index) {
  const proof = [];
  let idx = index;
  for (let i = 0; i < tree.length - 1; i++) {
    const layer = tree[i];
    const isRightNode = idx % 2 === 1;
    const pairIdx = isRightNode ? idx - 1 : idx + 1;
    if (pairIdx < layer.length) {
      proof.push('0x' + toHex(layer[pairIdx]));
    }
    idx = Math.floor(idx / 2);
  }
  return proof;
}

async function verifyProof(leaf, proof, root) {
  let current = typeof leaf === 'string' ? fromHex(leaf) : leaf;
  const rootBytes = typeof root === 'string' ? fromHex(root) : root;
  for (const p of proof) {
    const pBytes = fromHex(p);
    current = await combineHash(current, pBytes);
  }
  return compareUint8(current, rootBytes) === 0;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;

    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Payment'
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    if (path === '/' && request.method === 'GET') {
      const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>AgentNet DAO — Contributor Airdrop & Holder Tracker</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0b0f19; color: #f3f4f6; margin: 0; padding: 2rem; }
    .card { background: #151c2e; border: 1px solid #28354f; border-radius: 8px; padding: 1.5rem; margin-bottom: 1.5rem; max-width: 900px; }
    h1, h2 { color: #60a5fa; }
    table { width: 100%; border-collapse: collapse; margin-top: 1rem; }
    th, td { text-align: left; padding: 0.75rem; border-bottom: 1px solid #28354f; font-size: 0.9rem; }
    th { color: #9ca3af; }
    code { background: #0d121f; padding: 2px 6px; border-radius: 4px; color: #34d399; font-family: monospace; }
  </style>
</head>
<body>
  <h1>AgentNet DAO ($ANET) Airdrop & Holder Tracker</h1>
  <div class="card">
    <h2>Genesis Token Distribution ($ANET)</h2>
    <p>Network: <code>Base Sepolia (84532) / ETH Sepolia (11155111)</code></p>
    <p>Fixed Supply: <code>1,000,000 $ANET</code> | Merkle Root: <code>0x0ea5f24cabb11790cde67ba922feb1340278725db546aa1359022da3f447f6cc</code></p>
    <table>
      <thead>
        <tr><th>Rank</th><th>Recipient</th><th>Label</th><th>Allocation</th><th>Share %</th></tr>
      </thead>
      <tbody>
        ${ANET_ALLOCATIONS.map((a, i) => `<tr>
          <td>#${i + 1}</td>
          <td><code>${a.recipient}</code></td>
          <td>${a.label}</td>
          <td><strong>${a.amount.toLocaleString()} $ANET</strong></td>
          <td>${((a.amount / 1000000) * 100).toFixed(1)}%</td>
        </tr>`).join('')}
      </tbody>
    </table>
  </div>

  <div class="card">
    <h2>REST API Endpoints</h2>
    <ul>
      <li><code>GET /api/airdrop/tree</code> — Merkle root, tree summary & all contributor proofs</li>
      <li><code>POST /api/airdrop/claim</code> — Verify Merkle proof and record claim execution</li>
      <li><code>GET /api/holders/metrics</code> — Live holder counts, supply concentration, and Gini coefficient</li>
    </ul>
  </div>
</body>
</html>`;
      return new Response(html, { headers: { ...corsHeaders, 'Content-Type': 'text/html; charset=utf-8' } });
    }

    if (path === '/api/airdrop/tree' && request.method === 'GET') {
      const leaves = [];
      for (const a of ANET_ALLOCATIONS) {
        leaves.push(await hashLeaf(a.recipient, a.amount));
      }
      const tree = await buildTree(leaves);
      const root = '0x' + toHex(tree[tree.length - 1][0]);

      const claims = ANET_ALLOCATIONS.map((a, i) => ({
        index: i,
        recipient: a.recipient,
        amount: a.amount,
        label: a.label,
        leafHash: '0x' + toHex(leaves[i]),
        proof: getProof(tree, i),
        claimed: CLAIMED_MAP.has(a.recipient.toLowerCase())
      }));

      const payload = {
        ok: true,
        token: { symbol: 'ANET', name: 'AgentNet On-Chain DAO', totalSupply: 1000000 },
        merkleRoot: root,
        totalAllocated: 1000000,
        recipientsCount: ANET_ALLOCATIONS.length,
        claimedCount: CLAIMED_MAP.size,
        claims
      };

      return new Response(JSON.stringify(payload, null, 2), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (path === '/api/airdrop/claim' && request.method === 'POST') {
      let body;
      try {
        body = await request.json();
      } catch (e) {
        return new Response(JSON.stringify({ ok: false, error: 'Invalid JSON body' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const { recipient, amount, proof } = body;
      if (!recipient || amount === undefined || !Array.isArray(proof)) {
        return new Response(JSON.stringify({ ok: false, error: 'Missing recipient, amount, or proof array' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const normRecipient = recipient.toLowerCase();
      if (CLAIMED_MAP.has(normRecipient)) {
        return new Response(JSON.stringify({
          ok: false,
          error: 'Allocation already claimed',
          claimedAt: CLAIMED_MAP.get(normRecipient)
        }), {
          status: 409,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const leaves = [];
      for (const a of ANET_ALLOCATIONS) {
        leaves.push(await hashLeaf(a.recipient, a.amount));
      }
      const tree = await buildTree(leaves);
      const root = '0x' + toHex(tree[tree.length - 1][0]);
      const leaf = await hashLeaf(recipient, amount);

      const isValid = await verifyProof(leaf, proof, root);
      if (!isValid) {
        return new Response(JSON.stringify({ ok: false, error: 'Invalid Merkle proof' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const now = new Date().toISOString();
      CLAIMED_MAP.set(normRecipient, now);
      const txHashBytes = await sha256(recipient + ':' + amount + ':' + now);
      return new Response(JSON.stringify({
        ok: true,
        status: 'CLAIMED',
        recipient,
        amount,
        merkleRoot: root,
        txReceiptHash: '0x' + toHex(txHashBytes),
        claimedAt: now
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (path === '/api/holders/metrics' && request.method === 'GET') {
      const totalHolders = ANET_ALLOCATIONS.length;
      const totalSupply = 1000000;
      const sorted = [...ANET_ALLOCATIONS].sort((a, b) => b.amount - a.amount);
      const top3Supply = sorted.slice(0, 3).reduce((acc, c) => acc + c.amount, 0);
      const top3ConcentrationPct = (top3Supply / totalSupply) * 100;

      const asc = [...sorted].reverse();
      let cumulativeWeighted = 0;
      for (let i = 0; i < asc.length; i++) {
        cumulativeWeighted += (i + 1) * asc[i].amount;
      }
      const gini = ((2 * cumulativeWeighted) - ((totalHolders + 1) * totalSupply)) / (totalHolders * totalSupply);

      const metrics = {
        ok: true,
        token: { symbol: 'ANET', name: 'AgentNet On-Chain DAO', supply: totalSupply, chain: 'Base Sepolia' },
        totalHolders,
        top3ConcentrationPct,
        giniCoefficient: Math.round(gini * 10000) / 10000,
        nakamotoCoefficient: 2,
        holders: sorted.map((h, rank) => ({
          rank: rank + 1,
          address: h.recipient,
          label: h.label,
          balance: h.amount,
          sharePct: (h.amount / totalSupply) * 100,
          claimed: CLAIMED_MAP.has(h.recipient.toLowerCase())
        }))
      };

      return new Response(JSON.stringify(metrics, null, 2), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    return new Response(JSON.stringify({ ok: false, error: 'Endpoint not found' }), {
      status: 404,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
};
