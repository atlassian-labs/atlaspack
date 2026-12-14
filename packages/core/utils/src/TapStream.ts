import {Transform} from 'stream';
import {getFeatureFlag} from '@atlaspack/feature-flags';

/*
 * "Taps" into the contents of a flowing stream, yielding chunks to the passed
 * callback. Continues to pass data chunks down the stream.
 */
export default class TapStream extends Transform {
  _tap: (arg1: Buffer) => unknown;
  _zeroCopy: boolean;
  constructor(tap: (arg1: Buffer) => unknown, options: unknown) {
    super({...(options as any)});
    this._tap = tap;
    this._zeroCopy = getFeatureFlag('writeZeroCopy');
  }

  _transform(
    chunk: Buffer | string,
    encoding: string,
    callback: (
      err?: Error | null | undefined,
      chunk?: Buffer | string,
    ) => unknown,
  ) {
    try {
      if (this._zeroCopy) {
        this._tap(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      } else {
        this._tap(Buffer.from(chunk));
      }
      callback(null, chunk);
    } catch (err: any) {
      callback(err);
    }
  }
}
