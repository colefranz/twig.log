import { StandardSchemaValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { type NestExpressApplication } from '@nestjs/platform-express';
import { json } from 'express';
import { sep } from 'node:path';
import { AppModule } from './app.module.js';

const WEB_DIST = process.env.WEB_DIST;
const IMMUTABLE_ASSET_MARKER = `${sep}_next${sep}static${sep}`;

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });
  app.set('trust proxy', true);
  app.use(json({ limit: '20mb' }));
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  if (WEB_DIST) {
    app.useStaticAssets(WEB_DIST, {
      extensions: ['html'],
      setHeaders(response, filePath) {
        if (filePath.includes(IMMUTABLE_ASSET_MARKER)) {
          response.setHeader(
            'Cache-Control',
            'public, max-age=31536000, immutable',
          );
        }
      },
    });
  }
  await app.listen(process.env.PORT ?? 3001);
}

await bootstrap();
