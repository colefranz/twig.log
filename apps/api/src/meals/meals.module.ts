import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CatalogItemsModule } from '../catalog-items/catalog-items.module.js';
import { LogEntry } from '../entities/log-entry.entity.js';
import { UsersModule } from '../users/users.module.js';
import { MealsController } from './meals.controller.js';
import { MealsService } from './meals.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([LogEntry]),
    UsersModule,
    CatalogItemsModule,
  ],
  controllers: [MealsController],
  providers: [MealsService],
})
export class MealsModule {}
