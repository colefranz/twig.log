import { Body, Controller, Post } from '@nestjs/common';
import {
  mealParseRequestSchema,
  mealSuggestionRequestSchema,
  recalculateMacrosSchema,
  recommendTargetsSchema,
  type MacroEntryInput,
  type MealParseRequest,
  type MealSuggestionRequest,
  type RecalculatedMacrosResponse,
  type RecalculateMacrosInput,
  type RecommendedTargetsResponse,
  type RecommendTargetsInput,
  type SuggestionsResponse,
} from '@branz/contracts';
import { GeminiService } from '../gemini/gemini.service.js';
import { LlmThrottle } from '../throttling/llm-throttle.decorator.js';

@Controller('ai')
export class AiController {
  constructor(private readonly geminiService: GeminiService) {}

  @Post('parse')
  @LlmThrottle()
  parseMeals(
    @Body({ schema: mealParseRequestSchema }) body: MealParseRequest,
  ): Promise<MacroEntryInput[]> {
    return this.geminiService.parseMeals(
      body.rawText,
      body.images,
      body.attachedFoods,
    );
  }

  @Post('suggest')
  @LlmThrottle()
  suggestMeals(
    @Body({ schema: mealSuggestionRequestSchema })
    body: MealSuggestionRequest,
  ): Promise<SuggestionsResponse> {
    return this.geminiService.suggestMeals(body.entries, body.remaining);
  }

  @Post('targets')
  @LlmThrottle()
  recommendTargets(
    @Body({ schema: recommendTargetsSchema }) body: RecommendTargetsInput,
  ): Promise<RecommendedTargetsResponse> {
    return this.geminiService.recommendTargets(body.profileText);
  }

  @Post('recalculate')
  @LlmThrottle()
  recalculateMacros(
    @Body({ schema: recalculateMacrosSchema }) body: RecalculateMacrosInput,
  ): Promise<RecalculatedMacrosResponse> {
    return this.geminiService.recalculateMacros(body);
  }
}
