/**
 * Zero-dependency Base58 implementation (Bitcoin / Solana alphabet)
 */

const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const MAP = {};
for (let i = 0; i < ALPHABET.length; i++) {
  MAP[ALPHABET[i]] = BigInt(i);
}

function base58Encode(buffer) {
  if (!Buffer.isBuffer(buffer) && !(buffer instanceof Uint8Array)) {
    buffer = Buffer.from(buffer);
  }
  if (buffer.length === 0) return '';

  let zeros = 0;
  while (zeros < buffer.length && buffer[zeros] === 0) {
    zeros++;
  }

  let num = 0n;
  for (let i = 0; i < buffer.length; i++) {
    num = (num << 8n) | BigInt(buffer[i]);
  }

  let str = '';
  while (num > 0n) {
    const rem = Number(num % 58n);
    num = num / 58n;
    str = ALPHABET[rem] + str;
  }

  return '1'.repeat(zeros) + str;
}

function base58Decode(str) {
  if (typeof str !== 'string' || str.length === 0) return Buffer.alloc(0);

  let zeros = 0;
  while (zeros < str.length && str[zeros] === '1') {
    zeros++;
  }

  let num = 0n;
  for (let i = zeros; i < str.length; i++) {
    const char = str[i];
    if (MAP[char] === undefined) {
      throw new Error(`Invalid Base58 character: ${char}`);
    }
    num = num * 58n + MAP[char];
  }

  const bytes = [];
  while (num > 0n) {
    bytes.unshift(Number(num & 0xFFn));
    num = num >> 8n;
  }

  return Buffer.concat([Buffer.alloc(zeros), Buffer.from(bytes)]);
}

module.exports = { base58Encode, base58Decode };
