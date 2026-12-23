import {
  createSettingsStore,
  GEMINI_API_KEY_SETTING,
} from '../../../core/storage/indexed-db/settings-store';
import type { SettingsStorage } from '../storage-adapter';
import type { IndexedDbDatabase } from '../../../core/storage/indexed-db/database';

export { GEMINI_API_KEY_SETTING };

export function createSettingsStorage(
  database: IndexedDbDatabase,
): SettingsStorage {
  return createSettingsStore(database);
}
