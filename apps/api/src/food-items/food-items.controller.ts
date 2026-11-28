import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  UseGuards,
} from '@nestjs/common';
import {
  toggleFavoriteSchema,
  type FoodItem,
  type ToggleFavoriteInput,
} from '@branz/contracts';
import { CurrentPerson } from '../auth/current-person.decorator.js';
import { PersonGuard } from '../auth/person.guard.js';
import { type Person } from '../entities/person.entity.js';
import { FoodItemsService } from './food-items.service.js';

@Controller('food-items')
@UseGuards(PersonGuard)
export class FoodItemsController {
  constructor(private readonly foodItemsService: FoodItemsService) {}

  @Get()
  findAll(@CurrentPerson() person: Person): Promise<FoodItem[]> {
    return this.foodItemsService.findAll(person);
  }

  @Get('chips')
  findChips(@CurrentPerson() person: Person): Promise<FoodItem[]> {
    return this.foodItemsService.findChips(person);
  }

  @Patch(':id/favorite')
  setFavorite(
    @CurrentPerson() person: Person,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: toggleFavoriteSchema }) body: ToggleFavoriteInput,
  ): Promise<FoodItem> {
    return this.foodItemsService.setFavorite(person, id, body.isFavorite);
  }
}
