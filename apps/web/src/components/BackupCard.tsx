'use client';

import { ExpandMore as ExpandMoreIcon } from '@mui/icons-material';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Card,
  CardContent,
  Stack,
  Typography,
} from '@mui/material';
import { useState, type ReactNode } from 'react';

export interface BackupSection {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly icon?: ReactNode;
  readonly content: ReactNode;
}

export function BackupCard({
  sections,
}: {
  sections: readonly BackupSection[];
}) {
  const [expanded, setExpanded] = useState<string | false>(false);

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={2}>
          <div>
            <Typography variant="h6">Backup &amp; Restore</Typography>
            <Typography variant="body2" color="text.secondary">
              Enables data recovery and viewing your data on multiple devices
            </Typography>
          </div>

          {sections.map((section) => (
            <Accordion
              key={section.id}
              variant="outlined"
              disableGutters
              expanded={expanded === section.id}
              onChange={(_, isExpanded) =>
                setExpanded(isExpanded ? section.id : false)
              }
            >
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Stack spacing={0.5}>
                  <Stack
                    direction="row"
                    spacing={1}
                    sx={{ alignItems: 'center' }}
                  >
                    {section.icon}
                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                      {section.title}
                    </Typography>
                  </Stack>
                  <Typography variant="body2" color="text.secondary">
                    {section.summary}
                  </Typography>
                </Stack>
              </AccordionSummary>
              <AccordionDetails>{section.content}</AccordionDetails>
            </Accordion>
          ))}
        </Stack>
      </CardContent>
    </Card>
  );
}
