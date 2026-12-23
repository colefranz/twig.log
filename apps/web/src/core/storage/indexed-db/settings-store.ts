import { z } from 'zod';
import type { SettingsStore } from '../ports';
import {
  IndexedDbDatabase,
  SETTINGS_STORE,
  requestToPromise,
} from './database';

export const GEMINI_API_KEY_SETTING = 'geminiApiKey';

const settingRecordSchema = z.object({
  key: z.string(),
  value: z.string(),
});

type SettingRecord = z.infer<typeof settingRecordSchema>;

export function createSettingsStore(
  database: IndexedDbDatabase,
): SettingsStore {
  async function readSetting(key: string): Promise<string | null> {
    return database.read([SETTINGS_STORE], async (transaction) => {
      const record = await requestToPromise<unknown | undefined>(
        transaction.objectStore(SETTINGS_STORE).get(key),
      );
      if (record === undefined) {
        return null;
      }
      return settingRecordSchema.parse(record).value;
    });
  }

  function writeSetting(key: string, value: string | null): Promise<void> {
    return database.write([SETTINGS_STORE], async (transaction) => {
      const store = transaction.objectStore(SETTINGS_STORE);

      if (value !== null) {
        const record: SettingRecord = { key, value };
        await requestToPromise(store.put(record));
        return;
      }

      await requestToPromise(store.delete(key));
    });
  }

  return {
    readGeminiApiKey: () => readSetting(GEMINI_API_KEY_SETTING),

    writeGeminiApiKey(apiKey) {
      return writeSetting(GEMINI_API_KEY_SETTING, apiKey?.trim() || null);
    },

    readSetting,
    writeSetting,
  };
}
