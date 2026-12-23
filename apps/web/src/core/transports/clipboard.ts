import {
  decodeSnapshotTransferCode,
  encodeSnapshotTransferCode,
} from './transfer-code';
import type { SnapshotTransport } from './types';

export interface ClipboardText {
  readText(): Promise<string>;
  writeText(text: string): Promise<void>;
}

export const CLIPBOARD_READ_ERROR =
  'Couldn’t read the clipboard. Allow clipboard access for this site, copy the transfer code on the other device, then try again.';

export const CLIPBOARD_EMPTY_ERROR =
  'Your clipboard is empty. Copy the transfer code on the other device, then try again.';

function resolveClipboard(clipboard?: ClipboardText): ClipboardText {
  if (clipboard) {
    return clipboard;
  }
  if (typeof navigator === 'undefined' || !navigator.clipboard) {
    throw new Error('Clipboard is not available.');
  }
  return navigator.clipboard;
}

export function createClipboardTransport(
  clipboard?: ClipboardText,
): SnapshotTransport {
  return {
    carriesGeminiKey: true,

    async readRaw() {
      let source: string;
      try {
        source = await resolveClipboard(clipboard).readText();
      } catch {
        throw new Error(CLIPBOARD_READ_ERROR);
      }
      if (!source.trim()) {
        throw new Error(CLIPBOARD_EMPTY_ERROR);
      }
      return decodeSnapshotTransferCode(source);
    },

    async writeRaw(snapshot) {
      const code = await encodeSnapshotTransferCode(snapshot);
      await resolveClipboard(clipboard).writeText(code);
    },
  };
}
