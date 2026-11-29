import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  createPersonSchema,
  recommendTargetsSchema,
  updateTargetsSchema,
  type CreatePersonInput,
  type PersonSummary,
  type RecommendedTargetsResponse,
  type RecommendTargetsInput,
  type UpdateTargetsInput,
} from '@branz/contracts';
import { CurrentPerson } from '../auth/current-person.decorator.js';
import { PersonGuard } from '../auth/person.guard.js';
import { type Person } from '../entities/person.entity.js';
import { GeminiService } from '../gemini/gemini.service.js';
import { LlmThrottle } from '../throttling/llm-throttle.decorator.js';
import { UsersService } from './users.service.js';

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly geminiService: GeminiService,
  ) {}

  @Get()
  findAll(): Promise<PersonSummary[]> {
    return this.usersService.findAll();
  }

  @Get('me')
  @UseGuards(PersonGuard)
  getCurrent(@CurrentPerson() person: Person): PersonSummary {
    return person;
  }

  @Post()
  create(
    @Body({ schema: createPersonSchema }) body: CreatePersonInput,
  ): Promise<PersonSummary> {
    return this.usersService.create(body.name);
  }

  @Patch('me/targets')
  @UseGuards(PersonGuard)
  updateTargets(
    @CurrentPerson() person: Person,
    @Body({ schema: updateTargetsSchema }) body: UpdateTargetsInput,
  ): Promise<PersonSummary> {
    return this.usersService.updateTargets(person, body);
  }

  @Post('me/targets/recommend')
  @UseGuards(PersonGuard)
  @LlmThrottle()
  async recommendTargets(
    @CurrentPerson() person: Person,
    @Body({ schema: recommendTargetsSchema }) body: RecommendTargetsInput,
  ): Promise<RecommendedTargetsResponse> {
    await this.usersService.updateMacroProfile(person, body.profileText);
    return this.geminiService.recommendTargets(body.profileText);
  }

  @Delete('me')
  @UseGuards(PersonGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteCurrent(@CurrentPerson() person: Person): Promise<void> {
    return this.usersService.deletePerson(person);
  }
}
