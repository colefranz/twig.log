import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { FoodItem } from './entities/food-item.entity.js';
import { MealEntry } from './entities/meal-entry.entity.js';
import { Person } from './entities/person.entity.js';
import { Recipe } from './entities/recipe.entity.js';
import { FoodItemsModule } from './food-items/food-items.module.js';
import { GeminiModule } from './gemini/gemini.module.js';
import { MealsModule } from './meals/meals.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { RecipesModule } from './recipes/recipes.module.js';
import { UsersModule } from './users/users.module.js';
import { ConfigModule } from '@nestjs/config';
import { resolve } from 'node:path';

// Single source of truth for dev: the repo-root .env.
// Resolved from this file so it works from src/ and dist/, regardless of cwd.
const ROOT_ENV = resolve(import.meta.dirname, '../../../.env');

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ROOT_ENV }),
    TypeOrmModule.forRoot({
      type: 'postgres',
      url:
        process.env.DATABASE_URL ??
        'postgresql://postgres:postgres@localhost:5432/calories',
      entities: [Person, Recipe, MealEntry, FoodItem],
      synchronize: true,
    }),
    FoodItemsModule,
    GeminiModule,
    UsersModule,
    RecipesModule,
    MealsModule,
    OrdersModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
