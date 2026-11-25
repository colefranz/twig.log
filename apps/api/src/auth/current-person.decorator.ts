import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { type Person } from '../entities/person.entity.js';
import { type AuthenticatedRequest } from './person.guard.js';

export const CurrentPerson = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): Person => {
    return ctx.switchToHttp().getRequest<AuthenticatedRequest>().person;
  },
);
