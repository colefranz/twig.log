'use client';

import { Stack } from '@mui/material';
import { LegalPage, LegalSection, LegalText } from '@/components/LegalPage';

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="December 7, 2026">
      <Stack spacing={2.5}>
        <LegalText>
          twig.log is a local-first nutrition tracker. This policy explains what
          stays on your device and the optional Google services you can choose
          to use.
        </LegalText>

        <LegalSection title="Data stored on your device">
          <LegalText>
            Your food logs, catalog items, nutrient targets, and preferences
            live in this browser, in IndexedDB and localStorage. twig.log has no
            developer-owned backend database. Nutrition data is not collected,
            viewed, or stored by the developer on external servers.
          </LegalText>
        </LegalSection>

        <LegalSection title="Optional Google Drive backup">
          <LegalText>
            Cloud backup is opt-in. When enabled, the app signs in through
            Google Identity Services in your browser with the
            https://www.googleapis.com/auth/drive.appdata scope. Backup
            snapshots are written only to the hidden app-specific appDataFolder
            inside your own Google Drive. twig.log cannot read or modify any
            other files in your Drive, and backup data is never sent to
            developer servers or third parties.
          </LegalText>
          <LegalText>
            You can disconnect backup at any time in Account, or revoke the
            app&rsquo;s access from your Google Account security settings.
          </LegalText>
        </LegalSection>

        <LegalSection title="Google API Services User Data Policy">
          <LegalText>
            twig.log&rsquo;s use and transfer of information received from
            Google APIs adheres to the Google API Services User Data Policy,
            including the Limited Use requirements.
          </LegalText>
        </LegalSection>

        <LegalSection title="AI features and your Gemini key">
          <LegalText>
            Setup asks for a personal Google Gemini API key, stored in
            localStorage, so AI logging is ready to use. AI meal parsing, photo
            analysis, and meal suggestions run only when you choose them; manual
            logging works without AI. When you use one, the meal text, attached
            photos, and relevant nutrient or catalog context are sent from your
            browser to Google&rsquo;s Gemini API under Google&rsquo;s own terms
            and privacy policy. You can remove your key in Account at any time.
          </LegalText>
        </LegalSection>

        <LegalSection title="Hosting">
          <LegalText>
            The static site files are hosted on GitHub Pages, which may log
            standard network request metadata such as IP addresses under
            GitHub&rsquo;s privacy practices.
          </LegalText>
        </LegalSection>
      </Stack>
    </LegalPage>
  );
}
