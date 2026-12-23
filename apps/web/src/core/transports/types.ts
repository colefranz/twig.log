import type { StorageSnapshot } from '@branz/contracts';
import type { SnapshotTransportCapability } from '../snapshot';

export interface SnapshotReader extends SnapshotTransportCapability {
  readRaw(): Promise<unknown>;
}

export interface SnapshotWriter extends SnapshotTransportCapability {
  writeRaw(snapshot: StorageSnapshot): Promise<void>;
}

export interface SnapshotTransport extends SnapshotReader, SnapshotWriter {}
