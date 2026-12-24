import { createTransferCodec } from '@branz/local-first/backup';

export const SNAPSHOT_TRANSFER_PREFIX = 'twiglog1.';

export const INVALID_TRANSFER_MESSAGE =
  'This is not a valid twig.log transfer code. Copy the full code and try again.';

export const snapshotTransferCode = createTransferCodec({
  prefix: SNAPSHOT_TRANSFER_PREFIX,
  invalidMessage: INVALID_TRANSFER_MESSAGE,
});

export function encodeSnapshotTransferCode(snapshot: unknown): Promise<string> {
  return snapshotTransferCode.encode(snapshot);
}

export function decodeSnapshotTransferCode(code: string): Promise<unknown> {
  return snapshotTransferCode.decode(code);
}
