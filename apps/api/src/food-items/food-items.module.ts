import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FoodItem } from '../entities/food-item.entity.js';
import { FoodItemsController } from './food-items.controller.js';
import { FoodItemsService } from './food-items.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([FoodItem])],
  controllers: [FoodItemsController],
  providers: [FoodItemsService],
  exports: [FoodItemsService],
})
export class FoodItemsModule {}
