import assert from 'assert';
import path from 'path';
import {clearBuildCaches} from '@atlaspack/build-cache';
import {MemoryFS} from '@atlaspack/fs';
import {workerFarm} from '@atlaspack/test-utils';
import {getInvalidationHash} from '../src/assetUtils';
import {toProjectPath} from '../src/projectPath';
import {DEFAULT_OPTIONS} from './test-utils';

describe('getInvalidationHash', () => {
  beforeEach(clearBuildCaches);
  afterEach(clearBuildCaches);

  it('keeps the current build hash when a previous file read completes', async () => {
    const {projectRoot} = DEFAULT_OPTIONS;
    const filePath = path.join(projectRoot, 'plugin.js');
    const invalidations = [
      {type: 'file' as const, filePath: toProjectPath(projectRoot, filePath)},
    ];
    const previousFS = new MemoryFS(workerFarm);
    const currentFS = new MemoryFS(workerFarm);
    await previousFS.mkdirp(projectRoot);
    await currentFS.mkdirp(projectRoot);
    await previousFS.writeFile(filePath, 'old');
    await currentFS.writeFile(filePath, 'new');

    const previousStream = previousFS.createReadStream(filePath).pause();
    previousFS.createReadStream = () => previousStream;
    const previous = getInvalidationHash(invalidations, {
      ...DEFAULT_OPTIONS,
      inputFS: previousFS,
    });

    clearBuildCaches();
    const currentOptions = {...DEFAULT_OPTIONS, inputFS: currentFS};
    const currentHash = await getInvalidationHash(
      invalidations,
      currentOptions,
    );
    previousStream.resume();

    assert.notEqual(await previous, currentHash);
    assert.equal(
      await getInvalidationHash(invalidations, currentOptions),
      currentHash,
    );
  });
});
