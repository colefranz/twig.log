import type { StorageSnapshot } from '@branz/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CLIPBOARD_EMPTY_ERROR,
  CLIPBOARD_READ_ERROR,
  createClipboardTransport,
  createFileSnapshotReader,
  createFileSnapshotWriter,
  decodeSnapshotTransferCode,
  encodeSnapshotTransferCode,
  INVALID_BACKUP_JSON_MESSAGE,
  INVALID_TRANSFER_MESSAGE,
  SNAPSHOT_TRANSFER_PREFIX,
} from './index';

const snapshot: StorageSnapshot = {
  version: 1,
  exportedAt: '2026-12-12T09:00:00.000Z',
  people: [],
  logEntries: [],
  catalogItems: [],
  geminiApiKey: 'gemini-secret',
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('transfer code transport', () => {
  it('round-trips snapshots and rejects malformed codes', async () => {
    const code = await encodeSnapshotTransferCode(snapshot);

    expect(code.startsWith(SNAPSHOT_TRANSFER_PREFIX)).toBe(true);
    expect(code).not.toContain('gemini-secret');
    await expect(decodeSnapshotTransferCode(code)).resolves.toEqual(snapshot);
    await expect(decodeSnapshotTransferCode('nope')).rejects.toThrow(
      INVALID_TRANSFER_MESSAGE,
    );
    await expect(
      decodeSnapshotTransferCode(`${SNAPSHOT_TRANSFER_PREFIX}AAAA`),
    ).rejects.toThrow(INVALID_TRANSFER_MESSAGE);
  });

  it('reads and writes transfer codes through the clipboard', async () => {
    let text = '';
    const transport = createClipboardTransport({
      readText: async () => text,
      writeText: async (value) => {
        text = value;
      },
    });

    expect(transport.carriesSecrets).toBe(true);
    await transport.writeRaw(snapshot);
    expect(text.startsWith(SNAPSHOT_TRANSFER_PREFIX)).toBe(true);
    await expect(transport.readRaw()).resolves.toEqual(snapshot);
  });

  it('reports clipboard read and empty errors', async () => {
    const failing = createClipboardTransport({
      readText: async () => {
        throw new Error('denied');
      },
      writeText: async () => undefined,
    });
    await expect(failing.readRaw()).rejects.toThrow(CLIPBOARD_READ_ERROR);

    const empty = createClipboardTransport({
      readText: async () => '   ',
      writeText: async () => undefined,
    });
    await expect(empty.readRaw()).rejects.toThrow(CLIPBOARD_EMPTY_ERROR);
  });
});

describe('file transport', () => {
  it('parses JSON files and reports invalid JSON', async () => {
    const valid = createFileSnapshotReader({
      text: async () => JSON.stringify(snapshot),
    });
    expect(valid.carriesSecrets).toBe(true);
    await expect(valid.readRaw()).resolves.toEqual(snapshot);

    const invalid = createFileSnapshotReader({ text: async () => '{' });
    await expect(invalid.readRaw()).rejects.toThrow(
      INVALID_BACKUP_JSON_MESSAGE,
    );
  });

  it('writes pretty JSON through the supplied save function', async () => {
    const save = vi.fn();
    const writer = createFileSnapshotWriter('backup.json', save);

    expect(writer.carriesSecrets).toBe(true);
    await writer.writeRaw(snapshot);

    expect(save).toHaveBeenCalledWith(
      'backup.json',
      'application/json',
      JSON.stringify(snapshot, null, 2),
    );
  });
});
