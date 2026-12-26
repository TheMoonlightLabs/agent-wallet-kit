/**
 * Pure JavaScript Keccak-256 implementation
 * Based on the Keccak sponge function (padding 0x01, rate 1088, capacity 512 for Keccak-256)
 * Zero external dependencies.
 */

const RC = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808An, 0x8000000080008000n,
  0x000000000000808Bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008An, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000An,
  0x000000008000808Bn, 0x800000000000008Bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x000000000000800An, 0x800000008000000An,
  0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n
];

const R = [
  [0, 36, 3, 41, 18],
  [1, 44, 10, 45, 2],
  [62, 6, 43, 15, 61],
  [28, 55, 25, 21, 56],
  [27, 20, 39, 8, 14]
];

function rotl(x, n) {
  n = BigInt(n % 64);
  return ((x << n) | (x >> (64n - n))) & 0xFFFFFFFFFFFFFFFFn;
}

function keccakF1600(state) {
  for (let round = 0; round < 24; round++) {
    // Theta
    const C = new Array(5);
    for (let x = 0; x < 5; x++) {
      C[x] = state[x] ^ state[x + 5] ^ state[x + 10] ^ state[x + 15] ^ state[x + 20];
    }
    const D = new Array(5);
    for (let x = 0; x < 5; x++) {
      D[x] = C[(x + 4) % 5] ^ rotl(C[(x + 1) % 5], 1);
    }
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) {
        state[x + y * 5] ^= D[x];
      }
    }

    // Rho and Pi
    const B = new Array(25);
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) {
        B[y + ((2 * x + 3 * y) % 5) * 5] = rotl(state[x + y * 5], R[x][y]);
      }
    }

    // Chi
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) {
        state[x + y * 5] = B[x + y * 5] ^ ((~B[((x + 1) % 5) + y * 5]) & B[((x + 2) % 5) + y * 5]);
      }
    }

    // Iota
    state[0] ^= RC[round];
  }
}

function keccak256(data) {
  let buf;
  if (typeof data === 'string') {
    buf = Buffer.from(data, data.startsWith('0x') ? 'hex' : 'utf8');
  } else if (Buffer.isBuffer(data)) {
    buf = data;
  } else if (data instanceof Uint8Array) {
    buf = Buffer.from(data);
  } else {
    throw new TypeError('keccak256 input must be Buffer, Uint8Array or hex/utf8 string');
  }

  // Rate = 1088 bits = 136 bytes
  const rate = 136;
  const state = new Array(25).fill(0n);

  let offset = 0;
  while (offset + rate <= buf.length) {
    for (let i = 0; i < rate / 8; i++) {
      const idx = offset + i * 8;
      const val = buf.readBigUInt64LE(idx);
      state[i] ^= val;
    }
    keccakF1600(state);
    offset += rate;
  }

  // Padding: Keccak-256 uses 0x01 pad ... 0x80
  const rem = buf.length - offset;
  const pad = Buffer.alloc(rate);
  buf.copy(pad, 0, offset);
  pad[rem] = 0x01;
  pad[rate - 1] |= 0x80;

  for (let i = 0; i < rate / 8; i++) {
    const val = pad.readBigUInt64LE(i * 8);
    state[i] ^= val;
  }
  keccakF1600(state);

  // Squeeze 256 bits = 32 bytes = 4 lanes
  const out = Buffer.alloc(32);
  for (let i = 0; i < 4; i++) {
    out.writeBigUInt64LE(state[i], i * 8);
  }
  return out;
}

module.exports = { keccak256 };
