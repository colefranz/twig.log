import { describe, expect, it } from 'vitest';
import {
  defaultNutrientOrder,
  defaultNutrientStates,
  emptyNutrientValues,
  toTargetFields,
  type StorageSnapshot,
} from '@branz/contracts';
import {
  SNAPSHOT_TRANSFER_PREFIX,
  decodeSnapshotTransferCode,
  encodeSnapshotTransferCode,
} from './transfer-code';

function snapshot(): StorageSnapshot {
  return {
    version: 1,
    exportedAt: '2026-11-29T11:00:00.000Z',
    people: [
      {
        id: '0e81c634-1876-4d19-8c3f-ff8bf68b7af2',
        name: 'Cole',
        nameKey: 'cole',
        ...toTargetFields({ ...emptyNutrientValues(), calories: 2200 }),
        nutrientStates: defaultNutrientStates(),
        nutrientOrder: defaultNutrientOrder(),
        tdeeProfile: null,
        targetMeta: { source: 'manual', planAppliedAt: null, calorieDelta: 0 },
        createdAt: '2026-11-29T11:00:00.000Z',
        updatedAt: '2026-11-29T11:00:00.000Z',
        deletedAt: null,
      },
    ],
    logEntries: [
      {
        id: '9525bd96-67d7-4b9d-b33d-56c188d3ffd3',
        personId: '0e81c634-1876-4d19-8c3f-ff8bf68b7af2',
        loggedDate: '2026-11-29',
        name: 'Banana',
        ...emptyNutrientValues(),
        calories: 105,
        status: 'eaten',
        createdAt: '2026-11-29T11:00:00.000Z',
        updatedAt: '2026-11-29T11:00:00.000Z',
        deletedAt: null,
      },
    ],
    catalogItems: [],
  };
}

describe('snapshot transfer', () => {
  it('round-trips a snapshot through a compressed transfer code', async () => {
    const original = snapshot();

    const code = await encodeSnapshotTransferCode(original);

    expect(code.startsWith(SNAPSHOT_TRANSFER_PREFIX)).toBe(true);
    expect(code).not.toContain('Banana');
    await expect(decodeSnapshotTransferCode(code)).resolves.toEqual(original);
  });

  it('rejects text that is not a valid transfer code', async () => {
    await expect(
      decodeSnapshotTransferCode('nothing to see here'),
    ).rejects.toThrow('not a valid twig.log transfer code');
    await expect(
      decodeSnapshotTransferCode(`${SNAPSHOT_TRANSFER_PREFIX}AAAA`),
    ).rejects.toThrow('not a valid twig.log transfer code');
  });
});
