const assert = require('assert');
const {
  DEFAULT_FEATURE_FLAGS,
  setFeatureFlags,
} = require('@atlaspack/feature-flags');
const WorkerFarm = require('../src/index.ts').default;
const {
  describe: describeValue,
} = require('./integration/workerfarm/shared-reference-buffers.js');

function createValue() {
  let views = [];
  let strings = [];
  // Strings of different lengths shift the typed arrays to every alignment.
  for (let i = 0; i < 8; i++) {
    strings.push('x'.repeat(i));
    views.push(new Uint32Array([i, i + 1, i + 2]));
  }
  views.push(Buffer.from('buffer contents'));
  views.push(new Float64Array([1.5, 2.5]));
  views.push(new Uint8Array([1, 2, 3]));
  return {strings, views, map: new Map([['key', {nested: [1, 2, 3]}]])};
}

async function createReadyFarm(backend) {
  let workerfarm = new WorkerFarm({
    warmWorkers: false,
    useLocalWorker: false,
    maxConcurrentWorkers: 2,
    backend,
    workerPath: require.resolve(
      './integration/workerfarm/shared-reference-buffers.js',
    ),
  });
  await new Promise((resolve) => workerfarm.once('ready', resolve));
  return workerfarm;
}

function spySentValues(workerfarm) {
  let sent = [];
  for (let worker of workerfarm.workers.values()) {
    let original = worker.sendSharedReference.bind(worker);
    worker.sendSharedReference = (ref, value) => {
      sent.push(value);
      return original(ref, value);
    };
  }
  return sent;
}

async function runOnEveryWorker(workerfarm, ref) {
  let results = await Promise.all(
    [...workerfarm.workers.keys()].map(() => workerfarm.run(ref)),
  );
  for (let worker of workerfarm.workers.values()) {
    assert(worker.sentSharedReferences.has(ref));
  }
  return results;
}

describe('WorkerFarm serialized shared references', function () {
  this.timeout(30000);

  afterEach(() => {
    setFeatureFlags({...DEFAULT_FEATURE_FLAGS});
  });

  for (let bundleGraphSharedTransfer of [false, true]) {
    describe(`bundleGraphSharedTransfer: ${String(
      bundleGraphSharedTransfer,
    )}`, () => {
      beforeEach(() => {
        setFeatureFlags({...DEFAULT_FEATURE_FLAGS, bundleGraphSharedTransfer});
      });

      it('sends a reference created after the workers are ready', async () => {
        let workerfarm = await createReadyFarm('threads');
        let sent = spySentValues(workerfarm);
        let value = createValue();
        let {ref, dispose} = workerfarm.createSharedReference(value);

        let results = await runOnEveryWorker(workerfarm, ref);
        assert.equal(results.length, 2);
        for (let result of results) {
          assert.deepStrictEqual(result, describeValue(value));
        }

        assert.equal(sent.length, 2);
        if (bundleGraphSharedTransfer) {
          // One buffer for every worker, dropped by the main thread after the last send.
          assert(sent[0] instanceof SharedArrayBuffer);
          assert.strictEqual(sent[0], sent[1]);
          assert(!workerfarm.serializedSharedReferences.has(ref));
        } else {
          assert(sent[0] instanceof ArrayBuffer);
          assert.strictEqual(sent[0], sent[1]);
          assert.strictEqual(
            workerfarm.serializedSharedReferences.get(ref),
            sent[0],
          );
        }

        await dispose();
        assert.deepStrictEqual(await workerfarm.run(ref), null);
        await workerfarm.end();
      });

      it('serializes again for a worker that has not received it', async () => {
        let workerfarm = await createReadyFarm('threads');
        let value = createValue();
        let {ref} = workerfarm.createSharedReference(value);
        await runOnEveryWorker(workerfarm, ref);

        let worker = [...workerfarm.workers.values()][0];
        worker.sentSharedReferences.delete(ref);
        let sent = spySentValues(workerfarm);
        let result = await new Promise((resolve, reject) => {
          workerfarm.callWorker(worker, {
            method: 'run',
            args: [ref, false],
            retries: 0,
            resolve,
            reject,
          });
        });
        assert.deepStrictEqual(result, describeValue(value));
        assert.equal(sent.length, 1);
        assert(
          sent[0] instanceof
            (bundleGraphSharedTransfer ? SharedArrayBuffer : ArrayBuffer),
        );
        await workerfarm.end();
      });

      it('keeps a per-worker ArrayBuffer for process workers', async () => {
        let workerfarm = await createReadyFarm('process');
        let sent = spySentValues(workerfarm);
        let value = createValue();
        let {ref} = workerfarm.createSharedReference(value);

        let results = await runOnEveryWorker(workerfarm, ref);
        for (let result of results) {
          assert.deepStrictEqual(result, describeValue(value));
        }
        assert.equal(sent.length, 2);
        assert(sent[0] instanceof ArrayBuffer);
        assert(workerfarm.serializedSharedReferences.has(ref));
        await workerfarm.end();
      });
    });
  }
});
