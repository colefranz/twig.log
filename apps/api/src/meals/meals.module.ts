import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MealEntry } from '../entities/meal-entry.entity.js';
import { FoodItemsModule } from '../food-items/food-items.module.js';
import { RecipesModule } from '../recipes/recipes.module.js';
import { UsersModule } from '../users/users.module.js';
import { MealsController } from './meals.controller.js';
import { MealsService } from './meals.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([MealEntry]),
    UsersModule,
    RecipesModule,
    FoodItemsModule,
  ],
  controllers: [MealsController],
  providers: [MealsService],
})
export class MealsModule {}
