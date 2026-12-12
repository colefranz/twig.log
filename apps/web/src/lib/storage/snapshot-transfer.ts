import { storageSnapshotSchema, type StorageSnapshot } from '@branz/contracts';

export const SNAPSHOT_TRANSFER_PREFIX = 'twiglog1.';

const INVALID_TRANSFER_MESSAGE =
  'This is not a valid twig.log transfer code. Copy the full code and try again.';

export async function encodeSnapshotTransfer(
  snapshot: StorageSnapshot,
): Promise<string> {
  const bytes = await compressText(JSON.stringify(snapshot));
  return `${SNAPSHOT_TRANSFER_PREFIX}${bytesToBase64Url(bytes)}`;
}

export async function decodeSnapshotTransfer(
  code: string,
): Promise<StorageSnapshot> {
  const payload = code.trim();
  if (!payload.startsWith(SNAPSHOT_TRANSFER_PREFIX)) {
    throw new Error(INVALID_TRANSFER_MESSAGE);
  }

  try {
    const json = await decompressText(
      base64UrlToBytes(payload.slice(SNAPSHOT_TRANSFER_PREFIX.length)),
    );
    const parsed = storageSnapshotSchema.safeParse(JSON.parse(json));
    if (!parsed.success) {
      throw new Error(INVALID_TRANSFER_MESSAGE);
    }
    return parsed.data;
  } catch (error) {
    if (error instanceof Error && error.message === INVALID_TRANSFER_MESSAGE) {
      throw error;
    }
    throw new Error(INVALID_TRANSFER_MESSAGE);
  }
}

async function compressText(text: string): Promise<Uint8Array> {
  try {
    const stream = new Blob([text])
      .stream()
      .pipeThrough(new CompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    return new TextEncoder().encode(text);
  }
}

async function decompressText(bytes: Uint8Array): Promise<string> {
  try {
    const stream = new Blob([bytes.buffer as ArrayBuffer])
      .stream()
      .pipeThrough(new DecompressionStream('gzip'));
    return await new Response(stream).text();
  } catch {
    return new TextDecoder().decode(bytes);
  }
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(
      ...bytes.subarray(offset, offset + chunkSize),
    );
  }
  return btoa(binary)
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

function base64UrlToBytes(value: string): Uint8Array {
  const base64 = value.replaceAll('-', '+').replaceAll('_', '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}
