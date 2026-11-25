import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { type Request } from 'express';
import { type Person } from '../entities/person.entity.js';
import { UsersService } from '../users/users.service.js';

export interface AuthenticatedRequest extends Request {
  person: Person;
}

@Injectable()
export class PersonGuard implements CanActivate {
  constructor(private readonly usersService: UsersService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const rawHeader = request.headers['x-user-name'];
    const userName = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;

    if (!userName || !userName.trim()) {
      throw new UnauthorizedException('Missing x-user-name header');
    }

    const person = await this.usersService.findByName(userName);
    if (!person) {
      throw new UnauthorizedException(`Unknown user: ${userName}`);
    }

    request.person = person;
    return true;
  }
}
