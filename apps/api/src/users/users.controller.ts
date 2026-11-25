import { Body, Controller, Get, Post } from '@nestjs/common';
import {
  createPersonSchema,
  type CreatePersonInput,
  type PersonSummary,
} from '@acme/contracts';
import { UsersService } from './users.service.js';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  findAll(): Promise<PersonSummary[]> {
    return this.usersService.findAll();
  }

  @Post()
  create(
    @Body({ schema: createPersonSchema }) body: CreatePersonInput,
  ): Promise<PersonSummary> {
    return this.usersService.create(body.name);
  }
}
