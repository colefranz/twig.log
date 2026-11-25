import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { UsersService } from '../users/users.service.js';

async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule);
  try {
    const usersService = app.get(UsersService);
    const person = await usersService.seedIfEmpty();
    console.log(`Seeded person ${person.id} (${person.name})`);
  } finally {
    await app.close();
  }
}

await seed();
