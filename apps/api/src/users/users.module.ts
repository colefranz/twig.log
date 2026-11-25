import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PersonGuard } from '../auth/person.guard.js';
import { Person } from '../entities/person.entity.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([Person])],
  controllers: [UsersController],
  providers: [UsersService, PersonGuard],
  exports: [UsersService, PersonGuard],
})
export class UsersModule {}
