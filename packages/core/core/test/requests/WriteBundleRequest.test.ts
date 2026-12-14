import assert from 'assert';
import {Readable, Transform, Writable} from 'stream';
import SourceMap from '@atlaspack/source-map';
import {
  applyReplacementsToSourceMap,
  applyReplacementsToVLQMappings,
  SourceMapHashRefRewriteStream,
  replaceStream,
  type HashRefReplacement,
} from '../../src/requests/WriteBundleRequest';

const HASH_REF = 'HASH_REF_0123456789abcdef'; // 25 chars
const HASH_REPLACEMENT = 'a1b2c3d4'; // 8 chars
const HASH_REF_LEN = HASH_REF.length; // 25
const REPLACEMENT_LEN = HASH_REPLACEMENT.length; // 8

/**
 * Build a single-line code string with HASH_REF placeholders at known positions.
 * Returns original code, replaced code, correct replacement coordinates, and
 * identifier position tracking in both coordinate spaces.
 */
function buildCodeWithHashRefs(
  segments: Array<{type: 'code'; text: string} | {type: 'hashref'}>,
) {
  let code = '';
  const hashPositions: Array<{column: number}> = [];
  const identifierPositions = new Map<string, number>();

  for (const seg of segments) {
    if (seg.type === 'hashref') {
      hashPositions.push({column: code.length});
      code += HASH_REF;
    } else {
      const regex = /[A-Z][A-Z_0-9]{3,}/g;
      let match;
      while ((match = regex.exec(seg.text)) !== null) {
        identifierPositions.set(match[0], code.length + match.index);
      }
      code += seg.text;
    }
  }

  // Build replaced code and compute CORRECT replacement coordinates
  let replacedCode = '';
  const correctReplacements: HashRefReplacement[] = [];
  let srcIdx = 0;
  for (const hp of hashPositions) {
    replacedCode += code.slice(srcIdx, hp.column);
    correctReplacements.push({
      line: 0,
      column: replacedCode.length,
      originalLength: HASH_REF_LEN,
      newLength: REPLACEMENT_LEN,
    });
    replacedCode += HASH_REPLACEMENT;
    srcIdx = hp.column + HASH_REF_LEN;
  }
  replacedCode += code.slice(srcIdx);

  // Track where identifiers end up in the replaced code
  const replacedIdentifierPositions = new Map<string, number>();
  for (const [name] of identifierPositions) {
    const idx = replacedCode.indexOf(name);
    if (idx >= 0) replacedIdentifierPositions.set(name, idx);
  }

  return {
    originalCode: code,
    replacedCode,
    correctReplacements,
    identifierPositions,
    replacedIdentifierPositions,
  };
}

/**
 * Drains a Readable stream into a single Buffer.
 */
function streamToBuffer(stream: Readable): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    stream.on('data', (chunk: Buffer) => chunks.push(chunk));
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.on('error', reject);
  });
}

/**
 * Cross-checks applyReplacementsToVLQMappings against the native
 * applyReplacementsToSourceMap by building a SourceMap, running both
 * implementations, and asserting identical VLQ output.
 */
function crossCheck(sm: SourceMap, replacements: HashRefReplacement[]): void {
  const vlqBefore = sm.toVLQ().mappings;
  const vlqResult = applyReplacementsToVLQMappings(vlqBefore, replacements);
  applyReplacementsToSourceMap(sm, replacements);
  const nativeResult = sm.toVLQ().mappings;
  assert.strictEqual(
    vlqResult,
    nativeResult,
    `VLQ result differs from native:\n  VLQ:    ${vlqResult}\n  native: ${nativeResult}`,
  );
}

describe('applyReplacementsToSourceMap', () => {
  describe('with correct replacement coordinates', () => {
    it('should correctly adjust a single HASH_REF replacement', () => {
      const {
        correctReplacements,
        identifierPositions,
        replacedIdentifierPositions,
      } = buildCodeWithHashRefs([
        {type: 'hashref'},
        {type: 'code', text: ';var x=SOME_IDENT;'},
      ]);

      const origCol = identifierPositions.get('SOME_IDENT')!;
      const expectedCol = replacedIdentifierPositions.get('SOME_IDENT')!;

      const sm = new SourceMap('/');
      sm.addIndexedMapping({
        generated: {line: 1, column: origCol},
        original: {line: 10, column: 5},
        source: 'test.js',
      });

      applyReplacementsToSourceMap(sm, correctReplacements);

      const mappings = sm.getMap().mappings;
      const mapping = mappings.find(
        (m) => m.original?.line === 10 && m.original?.column === 5,
      );
      assert.ok(mapping, 'Mapping should exist');
      assert.strictEqual(mapping!.generated.column, expectedCol);
    });

    it('should correctly adjust multiple HASH_REF replacements on the same line', () => {
      const {
        correctReplacements,
        identifierPositions,
        replacedIdentifierPositions,
      } = buildCodeWithHashRefs([
        {type: 'hashref'},
        {type: 'code', text: ';var a=IDENT_ALPHA;require("'},
        {type: 'hashref'},
        {type: 'code', text: '");var b=IDENT_BETA;require("'},
        {type: 'hashref'},
        {type: 'code', text: '");var c=IDENT_GAMMA;'},
      ]);

      const sm = new SourceMap('/');
      sm.addIndexedMapping({
        generated: {line: 1, column: identifierPositions.get('IDENT_ALPHA')!},
        original: {line: 10, column: 0},
        source: 'test.js',
      });
      sm.addIndexedMapping({
        generated: {line: 1, column: identifierPositions.get('IDENT_BETA')!},
        original: {line: 20, column: 0},
        source: 'test.js',
      });
      sm.addIndexedMapping({
        generated: {line: 1, column: identifierPositions.get('IDENT_GAMMA')!},
        original: {line: 30, column: 0},
        source: 'test.js',
      });

      applyReplacementsToSourceMap(sm, correctReplacements);

      const mappings = sm.getMap().mappings;
      for (const [name, origLine] of [
        ['IDENT_ALPHA', 10],
        ['IDENT_BETA', 20],
        ['IDENT_GAMMA', 30],
      ] as const) {
        const mapping = mappings.find((m) => m.original?.line === origLine);
        const expectedCol = replacedIdentifierPositions.get(name)!;
        assert.ok(mapping, `${name} mapping should exist`);
        assert.strictEqual(
          mapping!.generated.column,
          expectedCol,
          `${name}: expected col ${expectedCol}, got ${mapping!.generated.column}`,
        );
      }
    });

    it('should handle 10 replacements on the same line', () => {
      const segments: Array<{type: 'code'; text: string} | {type: 'hashref'}> =
        [];
      for (let i = 0; i < 10; i++) {
        segments.push({type: 'hashref'});
        segments.push({
          type: 'code',
          text: `;var x${i}=TARGET_${String(i).padStart(2, '0')};require("`,
        });
      }
      segments.push({type: 'code', text: '");'});

      const {
        correctReplacements,
        identifierPositions,
        replacedIdentifierPositions,
      } = buildCodeWithHashRefs(segments);

      const sm = new SourceMap('/');
      for (let i = 0; i < 10; i++) {
        const name = `TARGET_${String(i).padStart(2, '0')}`;
        sm.addIndexedMapping({
          generated: {line: 1, column: identifierPositions.get(name)!},
          original: {line: (i + 1) * 10, column: 0},
          source: 'test.js',
        });
      }

      applyReplacementsToSourceMap(sm, correctReplacements);

      const mappings = sm.getMap().mappings;
      for (let i = 0; i < 10; i++) {
        const name = `TARGET_${String(i).padStart(2, '0')}`;
        const mapping = mappings.find((m) => m.original?.line === (i + 1) * 10);
        const expectedCol = replacedIdentifierPositions.get(name)!;
        assert.ok(mapping, `${name} mapping should exist`);
        assert.strictEqual(
          mapping!.generated.column,
          expectedCol,
          `${name}: expected col ${expectedCol}, got ${mapping!.generated.column}`,
        );
      }
    });

    it('should not affect mappings before the first HASH_REF', () => {
      const {
        correctReplacements,
        identifierPositions,
        replacedIdentifierPositions,
      } = buildCodeWithHashRefs([
        {type: 'code', text: 'var BEFORE_HASH=1;'},
        {type: 'hashref'},
        {type: 'code', text: ';var AFTER_HASH=2;'},
      ]);

      const sm = new SourceMap('/');
      sm.addIndexedMapping({
        generated: {line: 1, column: identifierPositions.get('BEFORE_HASH')!},
        original: {line: 1, column: 0},
        source: 'test.js',
      });
      sm.addIndexedMapping({
        generated: {line: 1, column: identifierPositions.get('AFTER_HASH')!},
        original: {line: 2, column: 0},
        source: 'test.js',
      });

      applyReplacementsToSourceMap(sm, correctReplacements);

      const mappings = sm.getMap().mappings;
      const beforeMapping = mappings.find((m) => m.original?.line === 1);
      assert.ok(beforeMapping);
      assert.strictEqual(
        beforeMapping!.generated.column,
        replacedIdentifierPositions.get('BEFORE_HASH'),
      );

      const afterMapping = mappings.find((m) => m.original?.line === 2);
      assert.ok(afterMapping);
      assert.strictEqual(
        afterMapping!.generated.column,
        replacedIdentifierPositions.get('AFTER_HASH'),
      );
    });
  });
});

describe('applyReplacementsToVLQMappings', () => {
  it('returns the same string for empty replacements', () => {
    const sm = new SourceMap('/');
    sm.addIndexedMapping({
      generated: {line: 1, column: 10},
      original: {line: 1, column: 0},
      source: 'test.js',
    });
    const vlq = sm.toVLQ().mappings;
    assert.strictEqual(applyReplacementsToVLQMappings(vlq, []), vlq);
  });

  it('returns the same string for a zero-delta replacement', () => {
    const sm = new SourceMap('/');
    sm.addIndexedMapping({
      generated: {line: 1, column: 30},
      original: {line: 1, column: 0},
      source: 'test.js',
    });
    const vlq = sm.toVLQ().mappings;
    const repl: HashRefReplacement[] = [
      {line: 0, column: 0, originalLength: 10, newLength: 10},
    ];
    assert.strictEqual(applyReplacementsToVLQMappings(vlq, repl), vlq);
  });

  it('single replacement agrees with native', () => {
    const {correctReplacements, identifierPositions} = buildCodeWithHashRefs([
      {type: 'hashref'},
      {type: 'code', text: ';var x=SOME_IDENT;'},
    ]);
    const sm = new SourceMap('/');
    sm.addIndexedMapping({
      generated: {line: 1, column: identifierPositions.get('SOME_IDENT')!},
      original: {line: 10, column: 5},
      source: 'test.js',
    });
    crossCheck(sm, correctReplacements);
  });

  it('multiple replacements on the same line agree with native', () => {
    const {correctReplacements, identifierPositions} = buildCodeWithHashRefs([
      {type: 'hashref'},
      {type: 'code', text: ';var a=IDENT_ALPHA;require("'},
      {type: 'hashref'},
      {type: 'code', text: '");var b=IDENT_BETA;require("'},
      {type: 'hashref'},
      {type: 'code', text: '");var c=IDENT_GAMMA;'},
    ]);
    const sm = new SourceMap('/');
    for (const [name, origLine] of [
      ['IDENT_ALPHA', 10],
      ['IDENT_BETA', 20],
      ['IDENT_GAMMA', 30],
    ] as const) {
      sm.addIndexedMapping({
        generated: {line: 1, column: identifierPositions.get(name)!},
        original: {line: origLine, column: 0},
        source: 'test.js',
      });
    }
    crossCheck(sm, correctReplacements);
  });

  it('10 replacements on the same line agree with native', () => {
    const segments: Array<{type: 'code'; text: string} | {type: 'hashref'}> =
      [];
    for (let i = 0; i < 10; i++) {
      segments.push({type: 'hashref'});
      segments.push({
        type: 'code',
        text: `;var x${i}=TARGET_${String(i).padStart(2, '0')};require("`,
      });
    }
    segments.push({type: 'code', text: '");'});

    const {correctReplacements, identifierPositions} =
      buildCodeWithHashRefs(segments);

    const sm = new SourceMap('/');
    for (let i = 0; i < 10; i++) {
      const name = `TARGET_${String(i).padStart(2, '0')}`;
      sm.addIndexedMapping({
        generated: {line: 1, column: identifierPositions.get(name)!},
        original: {line: (i + 1) * 10, column: 0},
        source: 'test.js',
      });
    }
    crossCheck(sm, correctReplacements);
  });

  it('mapping before the threshold is unaffected', () => {
    const {correctReplacements, identifierPositions} = buildCodeWithHashRefs([
      {type: 'code', text: 'var BEFORE_HASH=1;'},
      {type: 'hashref'},
      {type: 'code', text: ';var AFTER_HASH=2;'},
    ]);
    const sm = new SourceMap('/');
    sm.addIndexedMapping({
      generated: {line: 1, column: identifierPositions.get('BEFORE_HASH')!},
      original: {line: 1, column: 0},
      source: 'test.js',
    });
    sm.addIndexedMapping({
      generated: {line: 1, column: identifierPositions.get('AFTER_HASH')!},
      original: {line: 2, column: 0},
      source: 'test.js',
    });
    crossCheck(sm, correctReplacements);
  });

  it('mapping on a different line is unaffected', () => {
    const sm = new SourceMap('/');
    // Line 0 (VLQ line index 0): hash ref at col 0, mapping at col 50
    // Line 1 (VLQ line index 1): mapping at col 5 – should be untouched
    sm.addIndexedMapping({
      generated: {line: 1, column: 50},
      original: {line: 10, column: 0},
      source: 'test.js',
    });
    sm.addIndexedMapping({
      generated: {line: 2, column: 5},
      original: {line: 20, column: 0},
      source: 'test.js',
    });

    const replacements: HashRefReplacement[] = [
      {
        line: 0,
        column: 0,
        originalLength: HASH_REF_LEN,
        newLength: REPLACEMENT_LEN,
      },
    ];

    const vlqBefore = sm.toVLQ().mappings;
    const vlqResult = applyReplacementsToVLQMappings(vlqBefore, replacements);
    applyReplacementsToSourceMap(sm, replacements);

    // Verify the line-1 mapping is unchanged by checking parsed values
    const mappings = sm.getMap().mappings;
    const line2Mapping = mappings.find((m) => m.original?.line === 20);
    assert.ok(line2Mapping, 'Line 2 mapping should exist');
    assert.strictEqual(line2Mapping!.generated.column, 5);

    // Also verify VLQ agrees with native
    assert.strictEqual(vlqResult, sm.toVLQ().mappings);
  });
});

describe('SourceMapHashRefRewriteStream', () => {
  async function applyStream(
    json: string,
    replacements: HashRefReplacement[],
    chunkSize?: number,
  ): Promise<string> {
    const inputBuf = Buffer.from(json, 'utf8');
    let readable: Readable;
    if (chunkSize != null) {
      readable = new Readable({
        read() {
          let offset = 0;
          while (offset < inputBuf.length) {
            this.push(inputBuf.slice(offset, offset + chunkSize));
            offset += chunkSize;
          }
          this.push(null);
        },
      });
    } else {
      readable = Readable.from([inputBuf]);
    }
    const outBuf = await streamToBuffer(
      readable.pipe(new SourceMapHashRefRewriteStream(replacements)),
    );
    return outBuf.toString('utf8');
  }

  it('full round-trip: mappings field is correctly rewritten', async () => {
    const {correctReplacements, identifierPositions} = buildCodeWithHashRefs([
      {type: 'hashref'},
      {type: 'code', text: ';var x=SOME_IDENT;'},
    ]);

    const sm = new SourceMap('/');
    sm.addIndexedMapping({
      generated: {line: 1, column: identifierPositions.get('SOME_IDENT')!},
      original: {line: 10, column: 5},
      source: 'test.js',
    });

    const vlqBefore = sm.toVLQ().mappings;
    const expectedMappings = applyReplacementsToVLQMappings(
      vlqBefore,
      correctReplacements,
    );

    const mapJson = await sm.stringify({format: 'string'});
    const outputJson = await applyStream(
      mapJson as string,
      correctReplacements,
    );
    const parsed = JSON.parse(outputJson);

    assert.strictEqual(parsed.mappings, expectedMappings);
  });

  it('bytes after mappings (sourcesContent) pass through unchanged', async () => {
    const sm = new SourceMap('/');
    sm.addIndexedMapping({
      generated: {line: 1, column: 30},
      original: {line: 5, column: 0},
      source: 'test.js',
    });
    sm.setSourceContent('test.js', 'const x = 1;\nconst y = 2;\n');

    const replacements: HashRefReplacement[] = [
      {
        line: 0,
        column: 0,
        originalLength: HASH_REF_LEN,
        newLength: REPLACEMENT_LEN,
      },
    ];

    const mapJson = (await sm.stringify({format: 'string'})) as string;
    const outputJson = await applyStream(mapJson, replacements);
    const parsedInput = JSON.parse(mapJson);
    const parsedOutput = JSON.parse(outputJson);

    // sourcesContent must be byte-for-byte identical
    assert.deepStrictEqual(
      parsedOutput.sourcesContent,
      parsedInput.sourcesContent,
    );
    assert.deepStrictEqual(parsedOutput.sources, parsedInput.sources);
    assert.deepStrictEqual(parsedOutput.names, parsedInput.names);
  });

  it('handles chunk boundaries mid-key', async () => {
    const {correctReplacements, identifierPositions} = buildCodeWithHashRefs([
      {type: 'hashref'},
      {type: 'code', text: ';var x=SOME_IDENT;'},
    ]);

    const sm = new SourceMap('/');
    sm.addIndexedMapping({
      generated: {line: 1, column: identifierPositions.get('SOME_IDENT')!},
      original: {line: 10, column: 5},
      source: 'test.js',
    });

    const vlqBefore = sm.toVLQ().mappings;
    const expectedMappings = applyReplacementsToVLQMappings(
      vlqBefore,
      correctReplacements,
    );

    const mapJson = (await sm.stringify({format: 'string'})) as string;

    // Test multiple chunk sizes to exercise boundary conditions.
    for (const chunkSize of [1, 3, 7, 11, 13]) {
      const outputJson = await applyStream(
        mapJson,
        correctReplacements,
        chunkSize,
      );
      const parsed = JSON.parse(outputJson);
      assert.strictEqual(
        parsed.mappings,
        expectedMappings,
        `Chunk size ${chunkSize}: mappings mismatch`,
      );
    }
  });

  it('handles chunk boundaries mid-value', async () => {
    // Use a source map with a longer mappings string to ensure the VLQ value
    // spans multiple chunks for small chunk sizes.
    const sm = new SourceMap('/');
    for (let i = 0; i < 20; i++) {
      sm.addIndexedMapping({
        generated: {line: 1, column: i * 5},
        original: {line: i + 1, column: 0},
        source: 'test.js',
      });
    }

    const replacements: HashRefReplacement[] = [
      {
        line: 0,
        column: 10,
        originalLength: HASH_REF_LEN,
        newLength: REPLACEMENT_LEN,
      },
    ];

    const vlqBefore = sm.toVLQ().mappings;
    const expectedMappings = applyReplacementsToVLQMappings(
      vlqBefore,
      replacements,
    );

    const mapJson = (await sm.stringify({format: 'string'})) as string;

    for (const chunkSize of [1, 5, 8]) {
      const outputJson = await applyStream(mapJson, replacements, chunkSize);
      const parsed = JSON.parse(outputJson);
      assert.strictEqual(
        parsed.mappings,
        expectedMappings,
        `Chunk size ${chunkSize}: mappings mismatch`,
      );
    }
  });

  it('no-op for empty replacements – output equals input', async () => {
    const sm = new SourceMap('/');
    sm.addIndexedMapping({
      generated: {line: 1, column: 10},
      original: {line: 1, column: 0},
      source: 'test.js',
    });

    const mapJson = (await sm.stringify({format: 'string'})) as string;
    const outputJson = await applyStream(mapJson, []);

    assert.strictEqual(outputJson, mapJson);
  });
});

describe('replaceStream', () => {
  const ref = (i: number) => 'HASH_REF_' + i.toString(16).padStart(16, '0');
  const map = new Map<string, string>();
  for (let i = 0; i < 8; i++) {
    map.set(ref(i), (i * 7919).toString(16).padStart(8, '0'));
  }
  const replaceAll = (text: string) =>
    text.replace(/HASH_REF_\w{16}/g, (match) => map.get(match) ?? match);

  // Feeds the stream into a sink that keeps each chunk by reference for
  // `sinkDelayMs` before copying it, as a busy file stream does.
  async function runWithDelayedSink(
    transform: Transform,
    chunks: Array<Buffer>,
    sinkDelayMs: number,
  ): Promise<Buffer> {
    const copies: Array<Buffer> = [];
    const sink = new Writable({
      write(chunk: Buffer, encoding, cb) {
        setTimeout(() => {
          copies.push(Buffer.from(chunk));
          cb();
        }, sinkDelayMs);
      },
    });
    const done = new Promise<void>((resolve, reject) => {
      sink.on('finish', () => resolve());
      sink.on('error', reject);
      transform.on('error', reject);
    });
    transform.pipe(sink);
    for (const chunk of chunks) {
      transform.write(chunk);
    }
    transform.end();
    await done;
    return Buffer.concat(copies);
  }

  it('replaces hash references in a single chunk', async () => {
    const text = `${'a'.repeat(300)}${ref(1)}${'b'.repeat(300)}${ref(99)}\n`;
    const output = await runWithDelayedSink(
      replaceStream(map),
      [Buffer.from(text)],
      0,
    );
    assert.strictEqual(output.toString(), replaceAll(text));
  });

  it('does not change a chunk after emitting it', async () => {
    const parts = [
      `${'a'.repeat(300)}${ref(1)}${'b'.repeat(300)}`,
      `${'c'.repeat(300)}${ref(2)}${'d'.repeat(300)}`,
      `${'e'.repeat(300)}${ref(3)}${'f'.repeat(300)}`,
      `${'g'.repeat(100)}${ref(4)}${'h'.repeat(100)}`,
    ];
    const output = await runWithDelayedSink(
      replaceStream(map),
      parts.map((part) => Buffer.from(part)),
      5,
    );
    assert.strictEqual(output.toString(), replaceAll(parts.join('')));
  });

  it('replaces references split across chunks', async () => {
    const text = `${'x'.repeat(200)}${ref(1)}yy${ref(2)}${ref(50)}${'z'.repeat(200)}${ref(3)}${'w'.repeat(200)}\n`;
    const input = Buffer.from(text);
    for (let offset = 1; offset < input.length; offset++) {
      const output = await runWithDelayedSink(
        replaceStream(map),
        [input.subarray(0, offset), input.subarray(offset)],
        0,
      );
      assert.strictEqual(output.toString(), replaceAll(text), `at ${offset}`);
    }
  });

  it('replaces references in chunks shorter than a reference', async () => {
    const text = `0123456789${ref(1)}ab${ref(2)}${ref(50)}${'z'.repeat(90)}${ref(3)}\n`;
    const input = Buffer.from(text);
    for (const size of [1, 7, 20, 39, 40, 41]) {
      const chunks: Array<Buffer> = [];
      for (let i = 0; i < input.length; i += size) {
        chunks.push(input.subarray(i, i + size));
      }
      const replacements: HashRefReplacement[] = [];
      const output = await runWithDelayedSink(
        replaceStream(map, replacements),
        chunks,
        0,
      );
      assert.strictEqual(output.toString(), replaceAll(text), `size ${size}`);
      assert.deepStrictEqual(
        replacements.filter((r) => r.newLength !== r.originalLength),
        [
          {line: 0, column: 10, originalLength: 25, newLength: 8},
          {line: 0, column: 20, originalLength: 25, newLength: 8},
          {line: 0, column: 143, originalLength: 25, newLength: 8},
        ],
        `size ${size}`,
      );
    }
  });

  it('sizes each output buffer to its chunk', async () => {
    const transform = replaceStream(map);
    const emitted: Array<Buffer> = [];
    transform.on('data', (chunk: Buffer) => emitted.push(chunk));
    const done = new Promise<void>((resolve, reject) => {
      transform.on('end', () => resolve());
      transform.on('error', reject);
    });
    const parts = [
      `${'a'.repeat(1024 * 1024)}${ref(1)}`,
      ...Array.from({length: 64}, (_, i) => `${'b'.repeat(999)}${ref(i % 8)}`),
    ];
    for (const part of parts) {
      transform.write(Buffer.from(part));
    }
    transform.end();
    await done;

    assert.strictEqual(
      Buffer.concat(emitted).toString(),
      replaceAll(parts.join('')),
    );
    for (const chunk of emitted.slice(1)) {
      assert.ok(
        chunk.buffer.byteLength <= Buffer.poolSize,
        `${chunk.length} byte chunk is backed by ${chunk.buffer.byteLength} bytes`,
      );
    }
  });
});
