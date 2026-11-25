import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Person } from '../entities/person.entity.js';
import { Recipe } from '../entities/recipe.entity.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Person, Recipe])],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
