import { Module } from '@nestjs/common';
import { MacrosController } from './macros.controller.js';

@Module({
  controllers: [MacrosController],
})
export class MacrosModule {}
