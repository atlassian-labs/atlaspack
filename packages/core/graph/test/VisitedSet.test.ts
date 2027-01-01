import assert from 'assert';
import {VisitedSet} from '../src/VisitedSet';

describe('VisitedSet', () => {
  it('has the requested capacity rounded up to a word', () => {
    assert.equal(new VisitedSet(1).capacity, 32);
    assert.equal(new VisitedSet(64).capacity, 64);
    assert.equal(new VisitedSet(65).capacity, 96);
  });

  it('matches a Set across random add, has and clear', () => {
    let state = 7;
    const random = () => {
      state = (Math.imul(state, 1103515245) + 12345) >>> 0;
      return state / 4294967296;
    };
    // A high clear rate on a large set keeps the touched list short, which
    // exercises the per-word clear; a low rate exercises the full fill.
    for (const [size, clearRate] of [
      [1, 0.01],
      [31, 0.01],
      [32, 0.01],
      [33, 0.01],
      [1000, 0.002],
      [5000, 0.002],
      [5000, 0.05],
      [100000, 0.05],
      [100000, 0.0005],
    ]) {
      const set = new VisitedSet(size);
      let expected = new Set<number>();
      for (let step = 0; step < 20000; step++) {
        const r = random();
        if (r < clearRate) {
          set.clear();
          expected = new Set();
          assert(
            set.bits.every((word) => word === 0),
            `size ${size}`,
          );
        } else if (r < 0.6) {
          const bit = Math.floor(random() * size);
          set.add(bit);
          expected.add(bit);
        } else {
          const bit = Math.floor(random() * size);
          assert.equal(set.has(bit), expected.has(bit), `size ${size}`);
        }
      }
      set.clear();
      for (let bit = 0; bit < set.capacity; bit++) {
        assert.equal(set.has(bit), false);
      }
      assert(set.bits.every((word) => word === 0));
      assert.equal(set.touchedCount, 0);
    }
  });

  it('clears both a few touched words and a mostly full set', () => {
    const set = new VisitedSet(32 * 64);
    set.add(5);
    set.add(6);
    set.add(32 * 40 + 1);
    assert.equal(set.touchedCount, 2);
    set.clear();
    assert(set.bits.every((word) => word === 0));

    for (let bit = 0; bit < set.capacity; bit += 3) set.add(bit);
    assert.equal(set.touchedCount, 64);
    set.clear();
    assert(set.bits.every((word) => word === 0));
    assert.equal(set.touchedCount, 0);
  });
});
