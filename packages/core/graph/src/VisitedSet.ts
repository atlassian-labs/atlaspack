/**
 * A bit set for graph traversals that remembers which words it has set, so
 * `clear()` costs O(words touched) instead of O(capacity).
 *
 * Graph traversals reuse visited sets, and most traversals of a large graph
 * visit a handful of nodes. Zeroing the whole set before each of them costs
 * more than the traversal itself. Only `add`, `has` and `clear` are supported,
 * which keeps the touched list complete: every non-zero word is in it.
 */
export class VisitedSet {
  bits: Uint32Array;
  // Indices of the words that are non-zero, in the order they were first set.
  touched: Uint32Array;
  touchedCount: number;

  constructor(maxBits: number) {
    this.bits = new Uint32Array(Math.ceil(maxBits / 32));
    this.touched = new Uint32Array(this.bits.length);
    this.touchedCount = 0;
  }

  get capacity(): number {
    return this.bits.length * 32;
  }

  add(bit: number) {
    let i = bit >>> 5;
    let word = this.bits[i];
    if (word === 0) {
      this.touched[this.touchedCount++] = i;
    }
    this.bits[i] = word | (1 << (bit & 31));
  }

  has(bit: number): boolean {
    return Boolean(this.bits[bit >>> 5] & (1 << (bit & 31)));
  }

  clear() {
    let count = this.touchedCount;
    let bits = this.bits;
    // Past an eighth of the words a single fill is faster than the scatter.
    if (count > bits.length >>> 3) {
      bits.fill(0);
    } else {
      let touched = this.touched;
      for (let k = 0; k < count; k++) {
        bits[touched[k]] = 0;
      }
    }
    this.touchedCount = 0;
  }
}
