import assert from 'assert';
import {BitSet} from '@atlaspack/graph';
import {forEachSharedId, shouldScanReuseCandidates} from '../src/idealGraph';

function mulberry32(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('idealGraph', () => {
  describe('forEachSharedId', () => {
    function randomCase(random: () => number, capacity: number, count: number) {
      let idSet = new BitSet(capacity);
      let other = new BitSet(capacity);
      let ids: Array<number> = [];
      let expected: Array<number> = [];
      for (let id = 0; id < capacity; id++) {
        let inSet = random() < count / capacity;
        let inOther = random() < 0.4;
        if (inSet) {
          idSet.add(id);
          ids.push(id);
        }
        if (inOther) {
          other.add(id);
        }
        if (inSet && inOther) {
          expected.push(id);
        }
      }
      return {idSet, other, ids, expected};
    }

    it('scans the ids while there are no more of them than words in the set', () => {
      let idSet = new BitSet(320);
      assert.equal(idSet.bits.length, 10);
      let ids = (n: number) => Array.from({length: n}, (_, i) => i);
      assert.equal(shouldScanReuseCandidates(ids(0), idSet), true);
      assert.equal(shouldScanReuseCandidates(ids(10), idSet), true);
      assert.equal(shouldScanReuseCandidates(ids(11), idSet), false);
    });

    it('gives the shared ids in ascending order on both paths', () => {
      let random = mulberry32(11);
      let scanned = 0;
      let intersected = 0;
      for (let i = 0; i < 400; i++) {
        let capacity = 1 + Math.floor(random() * 2000);
        let count = Math.floor(random() * random() * capacity);
        let {idSet, other, ids, expected} = randomCase(random, capacity, count);
        let otherBefore = other.clone();
        let idSetBefore = idSet.clone();
        if (shouldScanReuseCandidates(ids, idSet)) {
          scanned++;
        } else {
          intersected++;
        }

        let actual: Array<number> = [];
        forEachSharedId(ids, idSet, other, new BitSet(capacity), (id) => {
          actual.push(id);
        });

        assert.deepEqual(actual, expected, `case ${i}`);
        assert(idSet.equals(idSetBefore), `case ${i} changed idSet`);
        assert(other.equals(otherBefore), `case ${i} changed other`);
      }
      assert(scanned > 50, `only ${scanned} cases took the scan`);
      assert(intersected > 50, `only ${intersected} cases took the intersect`);
    });

    it('needs no scratch set when it scans', () => {
      let idSet = new BitSet(640);
      let other = new BitSet(640);
      for (let id of [3, 70, 500]) idSet.add(id);
      for (let id of [70, 71, 500]) other.add(id);
      let actual: Array<number> = [];
      forEachSharedId([3, 70, 500], idSet, other, null, (id) => {
        actual.push(id);
      });
      assert.deepEqual(actual, [70, 500]);
    });
  });
});
