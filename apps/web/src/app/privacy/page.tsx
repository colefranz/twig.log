'use client';

import { Stack } from '@mui/material';
import { LegalPage, LegalSection, LegalText } from '@/components/LegalPage';

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="December 12, 2026">
      <Stack spacing={2.5}>
        <LegalText>
          twig.log is a local-first nutrition tracker. This policy explains what
          stays on your device and the optional third-party services you can
          choose to use.
        </LegalText>

        <LegalSection title="Data stored on your device">
          <LegalText>
            Your food logs, catalog items, nutrient targets, and preferences
            live in this browser, in IndexedDB and localStorage. twig.log has no
            developer-owned backend database. Nutrition data is not collected,
            viewed, or stored by the developer on external servers.
          </LegalText>
        </LegalSection>

        <LegalSection title="Optional GitHub Gist backup">
          <LegalText>
            Cloud backup is opt-in. Paste a personal access token limited to the
            gist scope once and twig.log keeps an unlisted gist in your own
            GitHub account up to date automatically: a merge runs when the app
            opens and after each change. The token is kept in this browser and
            can be revoked at any time in your GitHub settings. The backup holds
            your profiles, logs, and catalog, never your Gemini API key, and it
            is never sent to developer servers.
          </LegalText>
          <LegalText>
            An unlisted gist is not private: anyone with its link can read it.
            You can stop backup at any time in Account, which makes this browser
            forget the token.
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
