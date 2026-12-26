/**
 * Zero-dependency Wallet Generation & Key Management for EVM & Solana
 * - secp256k1 EVM address generation (Node crypto ECDH + pure Keccak-256)
 * - Ed25519 Solana address generation (Node crypto Ed25519 + Base58)
 * - Zero external dependencies.
 */

const crypto = require('crypto');
const { keccak256 } = require('./keccak');
const { base58Encode, base58Decode } = require('./base58');

/**
 * Generate a new EVM wallet keypair and address
 * @param {Buffer} [privateKeyBuf] Optional 32-byte private key. If omitted, cryptographically secure random bytes are generated.
 */
function generateEvmWallet(privateKeyBuf) {
  const ecdh = crypto.createECDH('secp256k1');
  if (privateKeyBuf) {
    if (!Buffer.isBuffer(privateKeyBuf)) {
      privateKeyBuf = Buffer.from(privateKeyBuf.replace(/^0x/, ''), 'hex');
    }
    if (privateKeyBuf.length !== 32) {
      throw new Error('EVM private key must be exactly 32 bytes');
    }
    ecdh.setPrivateKey(privateKeyBuf);
  } else {
    ecdh.generateKeys();
    privateKeyBuf = ecdh.getPrivateKey();
  }

  // Uncompressed public key: 65 bytes starting with 0x04, followed by 32 bytes X, 32 bytes Y
  const uncompressedPubKey = ecdh.getPublicKey(); // Buffer of length 65
  const pubKeyBytes = uncompressedPubKey.subarray(1); // 64 bytes

  // Address is the last 20 bytes of Keccak256(pubKeyBytes)
  const hash = keccak256(pubKeyBytes);
  const rawAddress = hash.subarray(12).toString('hex').toLowerCase();
  const checksumAddress = toChecksumAddress(rawAddress);

  return {
    chain: 'evm',
    address: checksumAddress,
    privateKey: '0x' + privateKeyBuf.toString('hex'),
    publicKey: '0x' + uncompressedPubKey.toString('hex')
  };
}

/**
 * EIP-55 Checksum address formatting
 * @param {string} address Hex string of address (without 0x)
 */
function toChecksumAddress(address) {
  const addr = address.toLowerCase().replace(/^0x/, '');
  const hash = keccak256(Buffer.from(addr, 'ascii')).toString('hex');
  let ret = '0x';
  for (let i = 0; i < addr.length; i++) {
    if (parseInt(hash[i], 16) >= 8) {
      ret += addr[i].toUpperCase();
    } else {
      ret += addr[i];
    }
  }
  return ret;
}

/**
 * Generate a new Solana wallet keypair and Base58 address
 * @param {Buffer} [seedBuf] Optional 32-byte Ed25519 private seed.
 */
function generateSolanaWallet(seedBuf) {
  let keyPair;
  let privateKeyBytes;
  if (seedBuf) {
    if (!Buffer.isBuffer(seedBuf)) {
      seedBuf = Buffer.from(seedBuf.replace(/^0x/, ''), 'hex');
    }
    if (seedBuf.length !== 32) {
      throw new Error('Solana seed must be 32 bytes');
    }
    // PKCS#8 DER envelope for Ed25519 private key: 48 bytes total
    const pkcs8Prefix = Buffer.from('302e020100300506032b657004220420', 'hex');
    const der = Buffer.concat([pkcs8Prefix, seedBuf]);
    const privateKey = crypto.createPrivateKey({ key: der, format: 'der', type: 'pkcs8' });
    const publicKey = crypto.createPublicKey(privateKey);
    keyPair = { privateKey, publicKey };
    privateKeyBytes = seedBuf;
  } else {
    keyPair = crypto.generateKeyPairSync('ed25519');
    const der = keyPair.privateKey.export({ type: 'pkcs8', format: 'der' });
    privateKeyBytes = der.subarray(der.length - 32);
  }

  // Export SPKI DER: last 32 bytes are raw Ed25519 public key
  const spki = keyPair.publicKey.export({ type: 'spki', format: 'der' });
  const rawPubKey = spki.subarray(spki.length - 32);
  const base58Address = base58Encode(rawPubKey);

  // Solana keypair file format is 64 bytes [privateKey (32), publicKey (32)] encoded as JSON array or Base58
  const fullSecret = Buffer.concat([privateKeyBytes, rawPubKey]);

  return {
    chain: 'solana',
    address: base58Address,
    publicKeyHex: '0x' + rawPubKey.toString('hex'),
    secretKeyBase58: base58Encode(fullSecret),
    secretKeyHex: '0x' + fullSecret.toString('hex')
  };
}

module.exports = {
  generateEvmWallet,
  toChecksumAddress,
  generateSolanaWallet
};
