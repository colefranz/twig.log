import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { IndexedDbDatabase, PEOPLE_STORE, requestToPromise } from './database';

describe('IndexedDbDatabase', () => {
  it('notifies once per committed write and never for reads', async () => {
    const onWrite = vi.fn();
    const database = new IndexedDbDatabase({
      databaseName: `branz-database-test-${crypto.randomUUID()}`,
      onWrite,
    });

    await database.write([PEOPLE_STORE], (transaction) =>
      requestToPromise(
        transaction.objectStore(PEOPLE_STORE).put({
          id: 'p1',
          name: 'Cole',
          nameKey: 'cole',
        }),
      ),
    );
    await database.read([PEOPLE_STORE], (transaction) =>
      requestToPromise(transaction.objectStore(PEOPLE_STORE).count()),
    );

    expect(onWrite).toHaveBeenCalledOnce();
  });
});
