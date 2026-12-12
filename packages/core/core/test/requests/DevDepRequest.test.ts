import {clearBuildCaches} from '@atlaspack/build-cache';
import {MemoryFS} from '@atlaspack/fs';
import {NodePackageManager} from '@atlaspack/package-manager';
import {workerFarm} from '@atlaspack/test-utils';
import {
  createDevDependency,
  resolveDevDepRequestRef,
} from '../../src/requests/DevDepRequest';
import type {DevDepRequest, DevDepRequestRef} from '../../src/types';
import {toProjectPath} from '../../src/projectPath';
import {DEFAULT_OPTIONS} from '../test-utils';
import assert from 'assert';
import path from 'path';

describe('DevDepRequest', () => {
  beforeEach(() => {
    clearBuildCaches();
  });

  it('shares file hash preparation across concurrent requests', async () => {
    const {projectRoot} = DEFAULT_OPTIONS;
    const pluginPath = path.join(projectRoot, 'plugin.js');
    const inputFS = new MemoryFS(workerFarm);
    await inputFS.mkdirp(projectRoot);
    await inputFS.writeFile(pluginPath, 'export default 1;');
    const fileChanges = new Set([pluginPath]);
    const fileIterator = fileChanges[Symbol.iterator].bind(fileChanges);
    let projections = 0;
    fileChanges[Symbol.iterator] = () => {
      projections++;
      return fileIterator();
    };

    const packageManager = new NodePackageManager(inputFS, projectRoot);
    packageManager.resolve = () =>
      Promise.resolve({
        resolved: pluginPath,
        invalidateOnFileChange: fileChanges,
        invalidateOnFileCreate: [],
        type: 1,
      });
    const invalidations = {
      invalidateOnFileChange: fileChanges,
      invalidateOnFileCreate: [],
      invalidateOnStartup: false,
    };
    packageManager.getInvalidations = () => invalidations;
    const options = {...DEFAULT_OPTIONS, inputFS, packageManager};
    const previous = new Map();
    const resolveFrom = toProjectPath(projectRoot, pluginPath);
    const first = {specifier: 'first', resolveFrom};
    const second = {
      specifier: 'second',
      resolveFrom,
      additionalInvalidations: [{specifier: 'second-config', resolveFrom}],
    };
    const [firstRequest, secondRequest] = (
      await Promise.all([
        createDevDependency(first, previous, options),
        createDevDependency(second, previous, options),
      ])
    ).map(resolveDevDepRequestRef);

    assert.equal(projections, 1);
    assert.equal(firstRequest.hash, secondRequest.hash);
    assert.equal(firstRequest.specifier, first.specifier);
    assert.equal(secondRequest.specifier, second.specifier);
    assert.deepEqual(
      secondRequest.additionalInvalidations,
      second.additionalInvalidations,
    );
  });

  describe('resolveDevDepRequestRef', () => {
    it('will return requests as is', () => {
      const request: DevDepRequest = {
        specifier: 'test',
        hash: 'hash',
        invalidateOnFileChange: new Set(),
        invalidateOnFileCreate: [],
        invalidateOnStartup: false,
        resolveFrom: toProjectPath('', 'path.js'),
      };
      const result = resolveDevDepRequestRef(request);
      assert.equal(result, request);
    });

    it('will return cached requests for refs', () => {
      const request: DevDepRequest = {
        specifier: 'test',
        hash: 'hash',
        invalidateOnFileChange: new Set(),
        invalidateOnFileCreate: [],
        invalidateOnStartup: false,
        resolveFrom: toProjectPath('', 'path.js'),
      };
      resolveDevDepRequestRef(request);

      const devDepRequestRef: DevDepRequestRef = {
        type: 'ref',
        specifier: 'test',
        hash: 'hash',
        resolveFrom: toProjectPath('', 'path.js'),
      };
      const result = resolveDevDepRequestRef(devDepRequestRef);
      assert.equal(result, request);
    });

    it('will throw for uncached refs', () => {
      const devDepRequestRef: DevDepRequestRef = {
        type: 'ref',
        specifier: 'test',
        hash: 'hash',
        resolveFrom: toProjectPath('', 'path.js'),
      };
      assert.throws(() => {
        resolveDevDepRequestRef(devDepRequestRef);
      });
    });
  });
});
