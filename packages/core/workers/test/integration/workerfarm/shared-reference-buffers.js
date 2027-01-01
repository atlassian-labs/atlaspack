// Describes the typed arrays in a shared reference, because posting the result back to the
// main thread turns a Buffer into a plain Uint8Array.
function describe(value) {
  return {
    strings: value.strings,
    map: value.map,
    views: value.views.map((view) => ({
      type: Buffer.isBuffer(view) ? 'Buffer' : view.constructor.name,
      backingStore: view.buffer.constructor.name,
      bytes: Array.from(
        new Uint8Array(view.buffer, view.byteOffset, view.byteLength),
      ),
    })),
  };
}

function run(workerApi, ref) {
  let value = workerApi.getSharedReference(ref);
  return value == null ? null : describe(value);
}

exports.describe = describe;
exports.run = run;
