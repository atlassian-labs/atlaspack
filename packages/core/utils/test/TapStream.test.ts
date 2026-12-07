import assert from 'assert';
import TapStream from '../src/TapStream';

describe('TapStream', () => {
  it('passes each chunk to the tap and downstream unchanged, without copying', async () => {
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
});
