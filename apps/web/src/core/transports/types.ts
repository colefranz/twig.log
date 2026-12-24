import type {
  SnapshotReader as RawSnapshotReader,
  SnapshotTransport as RawSnapshotTransport,
  SnapshotWriter as RawSnapshotWriter,
} from '@branz/local-first/backup';
import type { StorageSnapshot } from '@branz/contracts';

export type {
  SnapshotTransportCapability,
  SnapshotReader as RawSnapshotReader,
} from '@branz/local-first/backup';

export type SnapshotReader = RawSnapshotReader;
export type SnapshotWriter = RawSnapshotWriter<StorageSnapshot>;
export type SnapshotTransport = RawSnapshotTransport<StorageSnapshot>;
