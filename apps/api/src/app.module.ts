import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiModule } from './ai/ai.module.js';
import { CatalogItem } from './entities/catalog-item.entity.js';
import { LogEntry } from './entities/log-entry.entity.js';
import { Person } from './entities/person.entity.js';
import { CatalogItemsModule } from './catalog-items/catalog-items.module.js';
import { GeminiModule } from './gemini/gemini.module.js';
import { HealthModule } from './health/health.module.js';
import { MacrosModule } from './macros/macros.module.js';
import { MealsModule } from './meals/meals.module.js';
import { UsersModule } from './users/users.module.js';
import { ConfigModule } from '@nestjs/config';
import { resolve } from 'node:path';
import { throttlerOptions } from './throttling/throttle.config.js';

// Single source of truth for dev: the repo-root .env.
// Resolved from this file so it works from src/ and dist/, regardless of cwd.
const ROOT_ENV = resolve(import.meta.dirname, '../../../.env');

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ROOT_ENV }),
    ThrottlerModule.forRoot(throttlerOptions),
    TypeOrmModule.forRoot({
      type: 'postgres',
      url:
        process.env.DATABASE_URL ??
        'postgresql://postgres:postgres@localhost:5432/calories',
      entities: [Person, LogEntry, CatalogItem],
      synchronize: true,
    }),
    AiModule,
    CatalogItemsModule,
    GeminiModule,
    HealthModule,
    UsersModule,
    MealsModule,
    MacrosModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
