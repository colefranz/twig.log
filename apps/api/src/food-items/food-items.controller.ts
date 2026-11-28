import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  pinFoodItemSchema,
  toggleFavoriteSchema,
  type FoodItem,
  type PinFoodItemInput,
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

  @Put('pinned')
  pin(
    @CurrentPerson() person: Person,
    @Body({ schema: pinFoodItemSchema }) body: PinFoodItemInput,
  ): Promise<FoodItem> {
    return this.foodItemsService.pin(person, body);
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
