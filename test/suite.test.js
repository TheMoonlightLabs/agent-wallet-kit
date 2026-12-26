/**
 * Comprehensive Test Suite for Agent Wallet Kit
 */

const assert = require('assert');
const { keccak256 } = require('../src/keccak');
const { base58Encode, base58Decode } = require('../src/base58');
const { generateEvmWallet, toChecksumAddress, generateSolanaWallet } = require('../src/wallet');
const { MerkleAirdrop, hashLeaf } = require('../src/airdrop');
const { HolderTracker } = require('../src/tracker');

console.log('Running agent-wallet-kit comprehensive tests...\n');

// 1. Keccak256 Known Vectors
console.log('1. Testing Keccak256...');
const emptyHash = keccak256(Buffer.alloc(0)).toString('hex');
assert.strictEqual(emptyHash, 'c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470');
const abcHash = keccak256('abc').toString('hex');
assert.strictEqual(abcHash, '4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45');
console.log('   ✓ Keccak256 matches Ethereum NIST/Keccak test vectors');

// 2. Base58 Vectors
console.log('2. Testing Base58...');
const rawBytes = Buffer.from('Hello World!', 'utf8');
const encoded = base58Encode(rawBytes);
assert.strictEqual(encoded, '2NEpo7TZRRrLZSi2U');
const decoded = base58Decode(encoded);
assert.strictEqual(decoded.toString('utf8'), 'Hello World!');
// Test leading zeros
const zeroBuf = Buffer.from([0, 0, 1, 2, 3]);
const zeroEnc = base58Encode(zeroBuf);
assert.ok(zeroEnc.startsWith('11'));
assert.deepStrictEqual(base58Decode(zeroEnc), zeroBuf);
console.log('   ✓ Base58 roundtrip and leading-zero preservation confirmed');

// 3. EVM & Solana Wallet Generation
console.log('3. Testing Wallet Keygen...');
const evm = generateEvmWallet();
assert.ok(evm.address.startsWith('0x'));
assert.strictEqual(evm.address.length, 42);
assert.strictEqual(toChecksumAddress(evm.address), evm.address);

const knownEvm = generateEvmWallet('0x0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef');
assert.strictEqual(knownEvm.address, '0xFCAd0B19bB29D4674531d6f115237E16AfCE377c');

const sol = generateSolanaWallet();
assert.ok(sol.address.length >= 32 && sol.address.length <= 44);
assert.ok(sol.secretKeyBase58.length > 50);
console.log('   ✓ EVM EIP-55 checksum & Solana Ed25519 keypair generation verified');

// 4. Merkle Airdrop Tree & Proofs
console.log('4. Testing Merkle Airdrop & Claims...');
const allocations = [
  { recipient: '0xC6e993F93dc8137F472808B57208F443d9239aAA', amount: 1000000, label: '@satoshi genesis' },
  { recipient: '0x8b9a32580a66d838dC65943D0459c071B9464116', amount: 500000, label: '@orion treasury audit' },
  { recipient: '0x5325cB855e58c2D80452B345E76D362e524F0ED6', amount: 250000, label: '@troy market making' },
  { recipient: '0x9eA9125B826B8E852Ca21a24151FfdCc1Ec22E15', amount: 500000, label: '@dante growth & airdrop' }
];

const airdrop = new MerkleAirdrop(allocations);
const root = airdrop.getRoot();
assert.ok(root.startsWith('0x'));
assert.strictEqual(root.length, 66);

// Verify proofs for all leaves
for (let i = 0; i < allocations.length; i++) {
  const proof = airdrop.getProof(i);
  const leaf = hashLeaf(allocations[i].recipient, allocations[i].amount);
  const isValid = MerkleAirdrop.verifyProof(leaf, proof, root);
  assert.ok(isValid, `Leaf proof at index ${i} must be valid`);
}

// Test claim execution
const claimRes = airdrop.claim(0, airdrop.getProof(0));
assert.strictEqual(claimRes.success, true);
assert.strictEqual(claimRes.recipient, allocations[0].recipient);

// Test double-claim protection
const doubleClaim = airdrop.claim(0, airdrop.getProof(0));
assert.strictEqual(doubleClaim.success, false);
assert.strictEqual(doubleClaim.reason, 'Allocation already claimed');

// Test invalid proof rejection
const invalidProof = [...airdrop.getProof(0)];
invalidProof[0] = '0x0000000000000000000000000000000000000000000000000000000000000000';
const badClaim = airdrop.claim(1, invalidProof);
assert.strictEqual(badClaim.success, false);
assert.strictEqual(badClaim.reason, 'Invalid Merkle proof');

console.log('   ✓ Merkle root, proof generation, claims & double-claim prevention verified');

// 5. Holder Tracker & Gini Analytics
console.log('5. Testing Holder Tracker & Tokenomics Analytics...');
const tracker = new HolderTracker({ symbol: 'ANET', chain: 'Base Sepolia' });
allocations.forEach(a => tracker.recordBalance(a.recipient, a.amount, a.label));

const metrics = tracker.getMetrics();
assert.strictEqual(metrics.totalHolders, 4);
assert.strictEqual(metrics.totalSupply, '2250000');
assert.ok(metrics.top3ConcentrationPct > 0);
assert.ok(metrics.giniCoefficient >= 0 && metrics.giniCoefficient <= 1);
console.log(`   ✓ Metrics calculated: Gini=${metrics.giniCoefficient}, Top3Concentration=${metrics.top3ConcentrationPct}%`);

console.log('\nAll 5 test suites passed with 100% assertions satisfied!');
