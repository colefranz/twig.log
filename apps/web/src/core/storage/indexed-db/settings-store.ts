import type { SettingsStore } from '../ports';
import { SETTINGS_STORE, type IndexedDbDatabase } from './database';

export const GEMINI_API_KEY_SETTING = 'geminiApiKey';

export function createSettingsStore(
  database: IndexedDbDatabase,
): SettingsStore {
  async function readSetting(key: string): Promise<string | null> {
    return database.read([SETTINGS_STORE], async (stores) => {
      const record = await stores.settings.get(key);
      return record?.value ?? null;
    });
  }

  function writeSetting(key: string, value: string | null): Promise<void> {
    return database.write([SETTINGS_STORE], async (stores) => {
      if (value !== null) {
        await stores.settings.put({ key, value });
        return;
      }

      await stores.settings.delete(key);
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
