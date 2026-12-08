import assert from 'assert';
import {DEFAULT_FEATURE_FLAGS, setFeatureFlags} from '@atlaspack/feature-flags';
import TapStream from '../src/TapStream';

describe('TapStream', () => {
  afterEach(() => {
    setFeatureFlags({...DEFAULT_FEATURE_FLAGS});
  });

  it('passes Buffer chunks to the tap without copying with writeZeroCopy', async () => {
    setFeatureFlags({...DEFAULT_FEATURE_FLAGS, writeZeroCopy: true});
    const tapped: Array<Buffer> = [];
    const received: Array<Buffer> = [];
    // @ts-expect-error TS2554
    const tap = new TapStream((buf: Buffer) => {
      tapped.push(buf);
    });
    tap.on('data', (data: Buffer) => received.push(data));
    const done = new Promise((resolve) => tap.on('end', resolve));

    const chunks = [Buffer.from('first chunk'), Buffer.from('second chunk')];
    for (const chunk of chunks) {
      tap.write(chunk);
    }
    tap.write('a string');
    tap.end();
    await done;

    assert.strictEqual(tapped[0], chunks[0]);
    assert.strictEqual(tapped[1], chunks[1]);
    assert.deepStrictEqual(tapped[2], Buffer.from('a string'));
    assert.deepStrictEqual(received, tapped);
  });

  it('passes a copy of each chunk to the tap without writeZeroCopy', async () => {
    setFeatureFlags({...DEFAULT_FEATURE_FLAGS, writeZeroCopy: false});
    const tapped: Array<Buffer> = [];
    const received: Array<Buffer> = [];
    // @ts-expect-error TS2554
    const tap = new TapStream((buf: Buffer) => {
      tapped.push(buf);
    });
    tap.on('data', (data: Buffer) => received.push(data));
    const done = new Promise((resolve) => tap.on('end', resolve));

    const chunks = [Buffer.from('first chunk'), Buffer.from('second chunk')];
    for (const chunk of chunks) {
      tap.write(chunk);
    }
    tap.end();
    await done;

    assert.notStrictEqual(tapped[0], chunks[0]);
    assert.notStrictEqual(tapped[1], chunks[1]);
    assert.deepStrictEqual(tapped, chunks);
    assert.strictEqual(received[0], chunks[0]);
    assert.strictEqual(received[1], chunks[1]);
  });
});
