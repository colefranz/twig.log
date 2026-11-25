import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { MealEntry } from './entities/meal-entry.entity.js';
import { Person } from './entities/person.entity.js';
import { Recipe } from './entities/recipe.entity.js';
import { GeminiModule } from './gemini/gemini.module.js';
import { MealsModule } from './meals/meals.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { RecipesModule } from './recipes/recipes.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      url:
        process.env.DATABASE_URL ??
        'postgresql://postgres:postgres@localhost:5432/calories',
      entities: [Person, Recipe, MealEntry],
      synchronize: true,
    }),
    AuthenticationModule.forRoot({
      session: {
        absoluteTtl: '14d',
        idleTtl: '3d',
        trustedOrigins: [process.env.WEB_ORIGIN ?? 'http://localhost:3000'],
      },
    }),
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
