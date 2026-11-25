import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { UsersService } from '../users/users.service.js';

async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule);
  try {
    const usersService = app.get(UsersService);
    const people = await usersService.findAll();
    console.log(`Existing people: ${people.length}`);
  } finally {
    await app.close();
  }
}

await seed();
