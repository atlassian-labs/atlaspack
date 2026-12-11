import type {
  ASTGenerator,
  BundleBehavior,
  FilePath,
  GenerateOutput,
  Meta,
  PackageName,
  Stats,
  Symbol,
  SourceLocation,
  Transformer,
} from '@atlaspack/types';
import type {
  Asset,
  RequestInvalidation,
  Dependency,
  AtlaspackOptions,
} from './types';

import {Readable} from 'stream';
import {createBuildCache} from '@atlaspack/build-cache';
import {PluginLogger} from '@atlaspack/logger';
import nullthrows from 'nullthrows';
import CommittedAsset from './CommittedAsset';
import UncommittedAsset from './UncommittedAsset';
import loadPlugin from './loadAtlaspackPlugin';
import {Asset as PublicAsset} from './public/Asset';
import PluginOptions from './public/PluginOptions';
import {blobToStream, hashFile} from '@atlaspack/utils';
import {hashFromOption, toInternalSourceLocation} from './utils';
import {
  ProjectPath,
  fromProjectPath,
  fromProjectPathRelative,
} from './projectPath';
import {hashString, createAssetId as createAssetIdRust} from '@atlaspack/rust';
import {BundleBehavior as BundleBehaviorMap} from './types';
import {PluginTracer} from '@atlaspack/profiler';
import {identifierRegistry} from './IdentifierRegistry';
import type {EnvironmentRef} from './EnvironmentManager';
import {toEnvironmentId} from './EnvironmentManager';
import SourceMap from '@atlaspack/source-map';

export type AssetOptions = {
  id?: string;
  committed?: boolean;
  code: string | undefined | null;
  filePath: ProjectPath;
  query?: string | null | undefined;
  type: string;
  contentKey?: string | null | undefined;
  mapKey?: string | null | undefined;
  astKey?: string | null | undefined;
  astGenerator?: ASTGenerator | null | undefined;
  dependencies?: Map<string, Dependency>;
  bundleBehavior?: BundleBehavior | null | undefined;
  isBundleSplittable?: boolean | null | undefined;
  isSource: boolean;
  env: EnvironmentRef;
  meta?: Meta;
  outputHash?: string | null | undefined;
  pipeline?: string | null | undefined;
  stats: Stats;
  symbols?:
    | Map<
        symbol,
        {
          local: symbol;
          loc: SourceLocation | null | undefined;
          meta?: Meta | null | undefined;
        }
      >
    | null
    | undefined;
  sideEffects?: boolean;
  uniqueKey?: string | null | undefined;
  plugin?: PackageName;
  configPath?: ProjectPath;
  configKeyPath?: string;
};

export function createAssetIdFromOptions(options: AssetOptions): string {
  const data = {
    environmentId: toEnvironmentId(options.env),
    filePath: options.filePath,
    code: options.code,
    pipeline: options.pipeline,
    query: options.query,
    uniqueKey: options.uniqueKey,
    fileType: options.type,
  } as const;
  const id = createAssetIdRust(data);
  identifierRegistry.addIdentifier('asset', id, data);
  return id;
}

export function createAsset(
  projectRoot: FilePath,
  options: AssetOptions,
): Asset {
  return {
    id: options.id != null ? options.id : createAssetIdFromOptions(options),
    committed: options.committed ?? false,
    filePath: options.filePath,
    query: options.query,
    bundleBehavior: options.bundleBehavior
      ? BundleBehaviorMap[options.bundleBehavior]
      : null,
    isBundleSplittable: options.isBundleSplittable ?? true,
    type: options.type,
    contentKey: options.contentKey,
    mapKey: options.mapKey,
    astKey: options.astKey,
    astGenerator: options.astGenerator,
    dependencies: options.dependencies || new Map(),
    isSource: options.isSource,
    outputHash: options.outputHash,
    pipeline: options.pipeline,
    env: options.env,
    meta: options.meta || {},
    stats: options.stats,
    symbols:
      options.symbols &&
      new Map(
        [...options.symbols].map(([k, v]: [any, any]) => [
          k,
          {
            local: v.local,
            meta: v.meta,
            loc: toInternalSourceLocation(projectRoot, v.loc),
          },
        ]),
      ),
    sideEffects: options.sideEffects ?? true,
    uniqueKey: options.uniqueKey,
    plugin: options.plugin,
    configPath: options.configPath,
    configKeyPath: options.configKeyPath,
  };
}

const generateResults: WeakMap<Asset, Promise<GenerateOutput>> = new WeakMap();

export function generateFromAST(
  asset: CommittedAsset | UncommittedAsset,
): Promise<GenerateOutput> {
  let output = generateResults.get(asset.value);
  if (output == null) {
    output = _generateFromAST(asset);
    generateResults.set(asset.value, output);
  }
  return output;
}

async function _generateFromAST(asset: CommittedAsset | UncommittedAsset) {
  let ast = await asset.getAST();
  if (ast == null) {
    throw new Error('Asset has no AST');
  }

  let pluginName = nullthrows(asset.value.plugin);
  let {plugin} = await loadPlugin<Transformer<unknown>>(
    pluginName,
    fromProjectPath(
      asset.options.projectRoot,
      nullthrows(asset.value.configPath),
    ),
    nullthrows(asset.value.configKeyPath),
    asset.options,
  );
  let generate = plugin.generate?.bind(plugin);
  if (!generate) {
    throw new Error(`${pluginName} does not have a generate method`);
  }

  let {content, map} = await generate({
    asset: new PublicAsset(asset),
    ast,
    options: new PluginOptions(asset.options),
    logger: new PluginLogger({origin: pluginName}),
    tracer: new PluginTracer({origin: pluginName, category: 'asset-generate'}),
  });

  let mapBuffer = SourceMap.safeToBuffer(map);
  // Store the results in the cache so we can avoid generating again next time
  await Promise.all([
    asset.options.cache.setStream(
      nullthrows(asset.value.contentKey),
      blobToStream(content),
    ),
    mapBuffer != null &&
      asset.options.cache.setBlob(nullthrows(asset.value.mapKey), mapBuffer),
  ]);

  return {
    content:
      content instanceof Readable
        ? asset.options.cache.getStream(nullthrows(asset.value.contentKey))
        : content,
    map,
  };
}

export function getInvalidationId(invalidation: RequestInvalidation): string {
  switch (invalidation.type) {
    case 'file':
      return 'file:' + fromProjectPathRelative(invalidation.filePath);
    case 'env':
      return 'env:' + invalidation.key;
    case 'option':
      return 'option:' + invalidation.key;
    default:
      // @ts-expect-error TS2339
      throw new Error('Unknown invalidation type: ' + invalidation.type);
  }
}

const hashCache = createBuildCache<ProjectPath, string | Promise<string>>();

export async function getInvalidationHash(
  invalidations: Array<RequestInvalidation>,
  options: AtlaspackOptions,
): Promise<string> {
  if (invalidations.length === 0) {
    return '';
  }

  const sortedInvalidations = invalidations
    .map((invalidation) => ({
      id: getInvalidationId(invalidation),
      invalidation,
    }))
    .sort((a, b) => (a.id < b.id ? -1 : 1));

  let hashes = '';
  for (const {invalidation} of sortedInvalidations) {
    switch (invalidation.type) {
      case 'file': {
        // Only recompute the hash of this file if we haven't seen it already during this build.
        let fileHash = hashCache.get(invalidation.filePath);
        if (fileHash == null) {
          fileHash = hashFile(
            options.inputFS,
            fromProjectPath(options.projectRoot, invalidation.filePath),
          );
          hashCache.set(invalidation.filePath, fileHash);
        }
        if (typeof fileHash !== 'string') {
          const pendingHash = fileHash;
          fileHash = await pendingHash;
          // A pending read can outlive the build that started it.
          if (hashCache.get(invalidation.filePath) === pendingHash) {
            hashCache.set(invalidation.filePath, fileHash);
          }
        }
        hashes += fileHash;
        break;
      }
      case 'env':
        hashes +=
          invalidation.key + ':' + (options.env[invalidation.key] || '');
        break;
      case 'option':
        hashes +=
          // @ts-expect-error TS7053
          invalidation.key + ':' + hashFromOption(options[invalidation.key]);
        break;
      default:
        // @ts-expect-error TS2339
        throw new Error('Unknown invalidation type: ' + invalidation.type);
    }
  }

  return hashString(hashes);
}
