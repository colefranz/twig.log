import { type ExecutionContext } from '@nestjs/common';
import {
  hours,
  minutes,
  type ThrottlerLimitDetail,
  type ThrottlerOptions,
} from '@nestjs/throttler';
import { LlmThrottle } from './llm-throttle.decorator.js';
import { throttlerOptions } from './throttle.config.js';

const llmHandler = () => {};
LlmThrottle()(llmHandler);

const plainHandler = () => {};

const contextFor = (handler: () => void): ExecutionContext =>
  ({
    getHandler: () => handler,
    getClass: () => undefined,
  }) as ExecutionContext;

type ErrorMessage = (
  context: ExecutionContext,
  detail: ThrottlerLimitDetail,
) => string;

const limitDetail = (
  ttl: number,
  timeToBlockExpire: number,
): ThrottlerLimitDetail => ({
  ttl,
  limit: 5,
  key: 'key',
  tracker: 'tracker',
  totalHits: 6,
  timeToExpire: ttl,
  isBlocked: true,
  timeToBlockExpire,
});

describe('throttle options', () => {
  const errorMessage = throttlerOptions.errorMessage as ErrorMessage;
  const [defaultSet, minuteSet, hourSet] =
    throttlerOptions.throttlers as ThrottlerOptions[];

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('reports the per-minute AI limit', () => {
    const message = errorMessage(
      contextFor(llmHandler),
      limitDetail(minutes(1), 30),
    );

    expect(message).toBe(
      'AI request limit reached (5 per minute). Try again in 30 seconds.',
    );
  });

  it('reports the per-hour AI limit', () => {
    const message = errorMessage(
      contextFor(llmHandler),
      limitDetail(hours(1), 1800),
    );

    expect(message).toBe(
      'AI request limit reached (20 per hour). Try again in 30 minutes.',
    );
  });

  it('reports the general limit outside AI routes', () => {
    const message = errorMessage(
      contextFor(plainHandler),
      limitDetail(minutes(1), 45),
    );

    expect(message).toBe('Too many requests. Try again in 45 seconds.');
  });

  it('disables throttling outside production', () => {
    vi.stubEnv('NODE_ENV', 'development');

    expect(defaultSet.skipIf!(contextFor(plainHandler))).toBe(true);
    expect(minuteSet.skipIf!(contextFor(llmHandler))).toBe(true);
  });

  it('applies AI throttling only to AI routes in production', () => {
    vi.stubEnv('NODE_ENV', 'production');

    expect(defaultSet.skipIf!(contextFor(plainHandler))).toBe(false);
    expect(minuteSet.skipIf!(contextFor(plainHandler))).toBe(true);
    expect(hourSet.skipIf!(contextFor(llmHandler))).toBe(false);
  });
});
