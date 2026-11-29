import { type ExecutionContext } from '@nestjs/common';
import {
  hours,
  minutes,
  type ThrottlerLimitDetail,
  type ThrottlerModuleOptions,
} from '@nestjs/throttler';
import { isLlmThrottleRoute } from './llm-throttle.decorator.js';

const DEFAULT_TTL = minutes(1);
const DEFAULT_LIMIT = 120;
const LLM_MINUTE_TTL = minutes(1);
const LLM_MINUTE_LIMIT = 5;
const LLM_HOUR_TTL = hours(1);
const LLM_HOUR_LIMIT = 20;

const throttlingDisabled = (): boolean => process.env.NODE_ENV !== 'production';

const sharedTrackerKey = (
  _context: ExecutionContext,
  tracker: string,
  name: string,
): string => `${name}:${tracker}`;

const skipNonLlmRoutes = (context: ExecutionContext): boolean =>
  throttlingDisabled() || !isLlmThrottleRoute(context);

const formatWait = (seconds: number): string => {
  const wholeSeconds = Math.max(1, Math.ceil(seconds));
  if (wholeSeconds < 60) {
    return `${wholeSeconds} second${wholeSeconds === 1 ? '' : 's'}`;
  }
  const minutes = Math.ceil(wholeSeconds / 60);
  return `${minutes} minute${minutes === 1 ? '' : 's'}`;
};

const errorMessage = (
  context: ExecutionContext,
  { ttl, timeToBlockExpire }: ThrottlerLimitDetail,
): string => {
  const wait = formatWait(timeToBlockExpire);
  if (!isLlmThrottleRoute(context)) {
    return `Too many requests. Try again in ${wait}.`;
  }
  const limit =
    ttl >= LLM_HOUR_TTL
      ? `${LLM_HOUR_LIMIT} per hour`
      : `${LLM_MINUTE_LIMIT} per minute`;
  return `AI request limit reached (${limit}). Try again in ${wait}.`;
};

export const throttlerOptions: ThrottlerModuleOptions = {
  errorMessage,
  throttlers: [
    {
      name: 'default',
      ttl: DEFAULT_TTL,
      limit: DEFAULT_LIMIT,
      skipIf: throttlingDisabled,
      generateKey: sharedTrackerKey,
    },
    {
      name: 'llm-minute',
      ttl: LLM_MINUTE_TTL,
      limit: LLM_MINUTE_LIMIT,
      skipIf: skipNonLlmRoutes,
      generateKey: sharedTrackerKey,
    },
    {
      name: 'llm-hour',
      ttl: LLM_HOUR_TTL,
      limit: LLM_HOUR_LIMIT,
      skipIf: skipNonLlmRoutes,
      generateKey: sharedTrackerKey,
    },
  ],
};
