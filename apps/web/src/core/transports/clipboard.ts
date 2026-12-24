import {
  createClipboardTransport as createCoreClipboardTransport,
  type ClipboardText,
} from '@branz/local-first/backup';
import type { StorageSnapshot } from '@branz/contracts';
import { snapshotTransferCode } from './transfer-code';
import type { SnapshotTransport } from './types';

export type { ClipboardText } from '@branz/local-first/backup';

export const CLIPBOARD_READ_ERROR =
  'Couldn’t read the clipboard. Allow clipboard access for this site, copy the transfer code on the other device, then try again.';

export const CLIPBOARD_EMPTY_ERROR =
  'Your clipboard is empty. Copy the transfer code on the other device, then try again.';

export function createClipboardTransport(
  clipboard?: ClipboardText,
): SnapshotTransport {
  return createCoreClipboardTransport<StorageSnapshot>({
    codec: snapshotTransferCode,
    clipboard,
    carriesSecrets: true,
    readError: CLIPBOARD_READ_ERROR,
    emptyError: CLIPBOARD_EMPTY_ERROR,
  });
}
