'use client';

import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import Link from 'next/link';
import { useMemo, useState, useSyncExternalStore } from 'react';
import { pickTargets } from '@branz/contracts';
import { TrendCard } from '@/components/TrendCard';
import { useActivePerson } from '@/hooks/useActivePerson';
import { downloadTextFile } from '@/lib/download';
import {
  buildNutrientTrends,
  DEFAULT_TRENDS_RANGE,
  trendCsvFilename,
  trendsWindow,
  TREND_RANGES,
  TRENDS_RANGE_LABELS,
  toTrendCsv,
  type TrendsRange,
} from '@/lib/trends';
import { storageKeys } from '@/lib/storage/query-keys';
import { useStorageAdapter } from '@/lib/storage/storage-context';

const emptySubscribe = () => () => {};
const getTodaySnapshot = () => dayjs().format('YYYY-MM-DD');
const getServerSnapshot = () => '';

export default function TrendsPage() {
  const { person } = useActivePerson();
  const storage = useStorageAdapter();
  const [range, setRange] = useState<TrendsRange>(DEFAULT_TRENDS_RANGE);
  const today = useSyncExternalStore(
    emptySubscribe,
    getTodaySnapshot,
    getServerSnapshot,
  );
  const personId = person?.id;
  const period = useMemo(
    () => trendsWindow(range, today || getTodaySnapshot()),
    [range, today],
  );

  const historyQuery = useQuery({
    queryKey: storageKeys.logEntries(personId, period.from, period.to),
    queryFn: () => {
      if (!personId) throw new Error('No active user');
      return storage.listLogEntries(personId, period.from, period.to);
    },
    enabled: Boolean(personId && today),
  });

  const trends = useMemo(() => {
    if (!person || !historyQuery.data) {
      return [];
    }

    return buildNutrientTrends({
      entries: historyQuery.data,
      window: period,
      targets: pickTargets(person),
      states: person.nutrientStates,
      order: person.nutrientOrder,
    });
  }, [person, historyQuery.data, period]);

  if (!person) {
    return null;
  }

  const hasEaten = (historyQuery.data ?? []).some(
    (entry) => entry.status === 'eaten',
  );

  const handleExport = () => {
    if (!historyQuery.data) {
      return;
    }

    downloadTextFile(
      trendCsvFilename(person.name, today),
      'text/csv;charset=utf-8',
      toTrendCsv({
        entries: historyQuery.data,
        window: period,
        targets: pickTargets(person),
        states: person.nutrientStates,
      }),
    );
  };

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Stack spacing={3}>
        <Stack spacing={2}>
          <Box>
            <Typography variant="h5" component="h1" sx={{ fontWeight: 600 }}>
              Trends
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {TRENDS_RANGE_LABELS[range]}
            </Typography>
          </Box>
          <Stack
            direction="row"
            sx={{
              width: '100%',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 2,
            }}
          >
            <ToggleButtonGroup
              size="small"
              exclusive
              value={range}
              aria-label="Timeframe"
              sx={{
                height: 36,
                '& .MuiToggleButton-root': { height: 36, px: 2 },
                '& .MuiToggleButton-root.Mui-selected': {
                  backgroundColor: 'primary.main',
                  color: 'primary.contrastText',
                  borderColor: 'primary.main',
                  '&:hover': { backgroundColor: 'primary.dark' },
                },
              }}
              onChange={(_event, next: TrendsRange | null) => {
                if (next) {
                  setRange(next);
                }
              }}
            >
              {TREND_RANGES.map((value) => (
                <ToggleButton key={value} value={value}>
                  {value}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <Button
              variant="outlined"
              size="small"
              onClick={handleExport}
              disabled={!historyQuery.data}
              sx={{ height: 36, px: 2 }}
            >
              Export CSV
            </Button>
          </Stack>
        </Stack>

        {historyQuery.isError ? (
          <Alert severity="error">{historyQuery.error.message}</Alert>
        ) : historyQuery.isLoading || !today ? (
          <Stack sx={{ alignItems: 'center', py: 4 }}>
            <CircularProgress />
          </Stack>
        ) : (
          <>
            {!hasEaten && (
              <Alert
                severity="info"
                action={
                  <Button
                    component={Link}
                    href="/"
                    color="inherit"
                    size="small"
                  >
                    Log food
                  </Button>
                }
              >
                No eaten meals in this period yet.
              </Alert>
            )}
            <Stack
              sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              }}
            >
              {trends.map((trend) => (
                <TrendCard key={trend.key} trend={trend} />
              ))}
            </Stack>
          </>
        )}
      </Stack>
    </Container>
  );
}
