/**
 * Live On-Chain Holder Tracking & Token Distribution Analytics
 * Monitors token balances, holder distribution, Gini inequality coefficient, and top holder concentration.
 */

class HolderTracker {
  constructor(tokenMeta = { symbol: 'ANET', chain: 'Base Sepolia' }) {
    this.tokenMeta = tokenMeta;
    this.holders = new Map(); // address -> { balance: BigInt, label: string, firstSeen: number }
  }

  recordBalance(address, balance, label = '') {
    const cleanAddr = address.toLowerCase();
    const balBig = BigInt(balance);
    const existing = this.holders.get(cleanAddr);
    if (existing) {
      existing.balance = balBig;
      if (label) existing.label = label;
    } else {
      this.holders.set(cleanAddr, {
        address,
        balance: balBig,
        label,
        firstSeen: Date.now()
      });
    }
  }

  getMetrics() {
    const list = Array.from(this.holders.values())
      .filter(h => h.balance > 0n)
      .sort((a, b) => (b.balance > a.balance ? 1 : b.balance < a.balance ? -1 : 0));

    const totalHolders = list.length;
    let totalSupply = 0n;
    for (const h of list) {
      totalSupply += h.balance;
    }

    // Top 3 and Top 5 concentration
    let top3Supply = 0n;
    for (let i = 0; i < Math.min(3, list.length); i++) {
      top3Supply += list[i].balance;
    }

    const top3Ratio = totalSupply > 0n ? Number((top3Supply * 10000n) / totalSupply) / 100 : 0;

    // Gini coefficient calculation:
    // G = (2 * sum(i * y_i) - (n + 1) * sum(y_i)) / (n * sum(y_i))
    let gini = 0;
    if (totalHolders > 1 && totalSupply > 0n) {
      // Sort ascending for standard Lorenz curve
      const asc = [...list].reverse();
      let cumulativeWeighted = 0n;
      for (let i = 0; i < asc.length; i++) {
        cumulativeWeighted += BigInt(i + 1) * asc[i].balance;
      }
      const n = BigInt(totalHolders);
      const numerator = 2n * cumulativeWeighted - (n + 1n) * totalSupply;
      const denominator = n * totalSupply;
      gini = Number((numerator * 10000n) / denominator) / 10000;
    }

    return {
      token: this.tokenMeta,
      totalHolders,
      totalSupply: totalSupply.toString(),
      top3ConcentrationPct: top3Ratio,
      giniCoefficient: gini,
      topHolders: list.slice(0, 10).map((h, rank) => ({
        rank: rank + 1,
        address: h.address,
        label: h.label,
        balance: h.balance.toString(),
        sharePct: totalSupply > 0n ? Number((h.balance * 10000n) / totalSupply) / 100 : 0
      }))
    };
  }
}

module.exports = { HolderTracker };
