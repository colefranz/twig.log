import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import {
  recalculateMacrosSchema,
  type RecalculateMacrosInput,
  type RecalculatedMacrosResponse,
} from '@branz/contracts';
import { PersonGuard } from '../auth/person.guard.js';
import { GeminiService } from '../gemini/gemini.service.js';
import { LlmThrottle } from '../throttling/llm-throttle.decorator.js';

@Controller('macros')
@UseGuards(PersonGuard)
export class MacrosController {
  constructor(private readonly geminiService: GeminiService) {}

  @Post('recalculate')
  @LlmThrottle()
  recalculate(
    @Body({ schema: recalculateMacrosSchema }) body: RecalculateMacrosInput,
  ): Promise<RecalculatedMacrosResponse> {
    return this.geminiService.recalculateMacros(body);
  }
}
