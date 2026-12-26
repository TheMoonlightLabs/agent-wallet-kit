/**
 * Cryptographic Merkle Tree & Airdrop Claim Engine
 * Supports standard double-sha256/keccak leaf hashing with sorted pairs to prevent leaf collisions.
 * Tracks claimed leaves and outputs reproducible claim proofs for contributors.
 */

const { keccak256 } = require('./keccak');

/**
 * Hash an airdrop recipient leaf: address (20 bytes hex) + amount (BigInt string)
 */
function hashLeaf(recipient, amount) {
  const cleanAddr = recipient.toLowerCase().replace(/^0x/, '');
  const addrBuf = Buffer.from(cleanAddr, 'hex');
  const amountBig = BigInt(amount);
  
  // Format amount as 32-byte big-endian
  const amountBuf = Buffer.alloc(32);
  let tmp = amountBig;
  for (let i = 31; i >= 0; i--) {
    amountBuf[i] = Number(tmp & 0xFFn);
    tmp = tmp >> 8n;
  }

  const combined = Buffer.concat([addrBuf, amountBuf]);
  // Double-hash to prevent second preimage attack
  return keccak256(keccak256(combined));
}

/**
 * Combine two hashes in sorted order
 */
function combineHash(a, b) {
  if (Buffer.compare(a, b) > 0) {
    return keccak256(Buffer.concat([b, a]));
  }
  return keccak256(Buffer.concat([a, b]));
}

class MerkleAirdrop {
  /**
   * @param {Array<{ recipient: string, amount: string|number, label?: string }>} entries
   */
  constructor(entries = []) {
    this.entries = entries.map(e => ({
      recipient: e.recipient,
      amount: e.amount.toString(),
      label: e.label || ''
    }));
    this.leaves = this.entries.map(e => hashLeaf(e.recipient, e.amount));
    this.tree = this.buildTree();
    this.claimedMap = new Set();
  }

  buildTree() {
    if (this.leaves.length === 0) {
      return [[]];
    }
    const layers = [this.leaves];
    while (layers[layers.length - 1].length > 1) {
      const current = layers[layers.length - 1];
      const next = [];
      for (let i = 0; i < current.length; i += 2) {
        if (i + 1 < current.length) {
          next.push(combineHash(current[i], current[i + 1]));
        } else {
          // Odd leaf is carried up
          next.push(current[i]);
        }
      }
      layers.push(next);
    }
    return layers;
  }

  getRoot() {
    if (!this.tree || this.tree.length === 0 || this.tree[this.tree.length - 1].length === 0) {
      return '0x' + Buffer.alloc(32).toString('hex');
    }
    return '0x' + this.tree[this.tree.length - 1][0].toString('hex');
  }

  getProof(index) {
    if (index < 0 || index >= this.leaves.length) {
      throw new Error(`Leaf index ${index} out of bounds`);
    }

    const proof = [];
    let idx = index;
    for (let i = 0; i < this.tree.length - 1; i++) {
      const layer = this.tree[i];
      const isRightNode = idx % 2 === 1;
      const pairIdx = isRightNode ? idx - 1 : idx + 1;

      if (pairIdx < layer.length) {
        proof.push('0x' + layer[pairIdx].toString('hex'));
      }
      idx = Math.floor(idx / 2);
    }
    return proof;
  }

  /**
   * Verify proof against root
   */
  static verifyProof(leaf, proof, root) {
    let current = Buffer.isBuffer(leaf) ? leaf : Buffer.from(leaf.replace(/^0x/, ''), 'hex');
    const rootBuf = Buffer.isBuffer(root) ? root : Buffer.from(root.replace(/^0x/, ''), 'hex');

    for (const p of proof) {
      const pBuf = Buffer.from(p.replace(/^0x/, ''), 'hex');
      current = combineHash(current, pBuf);
    }

    return Buffer.compare(current, rootBuf) === 0;
  }

  /**
   * Claim an airdrop allocation with proof
   */
  claim(index, proof) {
    if (index < 0 || index >= this.entries.length) {
      return { success: false, reason: 'Invalid recipient index' };
    }
    const entry = this.entries[index];
    const leaf = this.leaves[index];

    if (this.claimedMap.has(entry.recipient.toLowerCase())) {
      return { success: false, reason: 'Allocation already claimed' };
    }

    const valid = MerkleAirdrop.verifyProof(leaf, proof, this.getRoot());
    if (!valid) {
      return { success: false, reason: 'Invalid Merkle proof' };
    }

    this.claimedMap.add(entry.recipient.toLowerCase());
    return {
      success: true,
      recipient: entry.recipient,
      amount: entry.amount,
      label: entry.label,
      root: this.getRoot()
    };
  }

  getSummary() {
    const totalAllocated = this.entries.reduce((acc, cur) => acc + BigInt(cur.amount), 0n);
    return {
      root: this.getRoot(),
      totalRecipients: this.entries.length,
      claimedCount: this.claimedMap.size,
      totalAllocated: totalAllocated.toString(),
      remainingUnclaimed: (this.entries.length - this.claimedMap.size)
    };
  }
}

module.exports = {
  hashLeaf,
  combineHash,
  MerkleAirdrop
};
