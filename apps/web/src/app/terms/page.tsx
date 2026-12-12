'use client';

import { Stack } from '@mui/material';
import { LegalPage, LegalSection, LegalText } from '@/components/LegalPage';

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="December 12, 2026">
      <Stack spacing={2.5}>
        <LegalSection title="The service">
          <LegalText>
            twig.log is a free, personal, browser-based nutrition and macro
            tracking tool. It is provided &ldquo;as is&rdquo; and &ldquo;as
            available&rdquo;, without warranties of any kind.
          </LegalText>
        </LegalSection>

        <LegalSection title="Not medical or dietary advice">
          <LegalText>
            Nutrient breakdowns, especially AI-estimated macros, and meal
            suggestions are informational estimates only. They do not constitute
            medical, clinical, or dietician advice.
          </LegalText>
        </LegalSection>

        <LegalSection title="Your data and responsibilities">
          <LegalText>
            You retain full ownership of your data. You are responsible for
            keeping your own backups through JSON or CSV export, or the optional
            GitHub Gist sync, and for safeguarding any personal API keys you
            enter into your browser, such as your Gemini API key and GitHub
            personal access token.
          </LegalText>
        </LegalSection>

        <LegalSection title="Third-party services">
          <LegalText>
            Optional integrations with GitHub Gist sync and Google Gemini AI are
            governed by GitHub&rsquo;s and Google&rsquo;s respective terms of
            service and usage limits.
          </LegalText>
        </LegalSection>
      </Stack>
    </LegalPage>
  );
}
