import { type ExecutionContext, SetMetadata } from '@nestjs/common';

const LLM_THROTTLE = Symbol('llm-throttle');

export const LlmThrottle = () => SetMetadata(LLM_THROTTLE, true);

export function isLlmThrottleRoute(context: ExecutionContext): boolean {
  return Boolean(Reflect.getMetadata(LLM_THROTTLE, context.getHandler()));
}
