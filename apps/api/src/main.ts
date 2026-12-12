import type { IncomingMessage, ServerResponse } from 'node:http';
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { isAllowedCorsOrigin } from './common/utils/cors.util';

async function configureApp(
  app: NestExpressApplication,
): Promise<ConfigService> {
  const config = app.get(ConfigService);

  app.set('trust proxy', 1);
  app.use(helmet());
  app.useBodyParser('json', { limit: '10mb' });

  const allowedOrigins = (config.get<string>('FRONTEND_URL') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (allowedOrigins.length > 0 && config.get<string>('NODE_ENV') !== 'production') {
    if (!allowedOrigins.includes('http://localhost:3000')) {
      allowedOrigins.push('http://localhost:3000');
    }
  }

  const allowedExtensionIds = (config.get<string>('EXTENSION_IDS') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.enableCors({
    origin: (origin, callback) => {
      const ok = isAllowedCorsOrigin(origin, {
        allowedOrigins,
        allowedExtensionIds,
        allowAllWhenEmpty: allowedOrigins.length === 0,
      });
      callback(null, ok);
    },
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'x-timezone'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();

  return config;
}

type ExpressRequestListener = (
  req: IncomingMessage,
  res: ServerResponse,
) => void;

let cachedHandlerPromise: Promise<ExpressRequestListener> | null = null;

async function getServerlessHandler(): Promise<ExpressRequestListener> {
  if (!cachedHandlerPromise) {
    cachedHandlerPromise = (async () => {
      const app = await NestFactory.create<NestExpressApplication>(AppModule);
      await configureApp(app);
      await app.init();
      return app.getHttpAdapter().getInstance() as ExpressRequestListener;
    })().catch((err) => {
      cachedHandlerPromise = null;
      throw err;
    });
  }
  return cachedHandlerPromise;
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const expressApp = await getServerlessHandler();
  await new Promise<void>((resolve, reject) => {
    res.once('finish', () => resolve());
    res.once('close', () => resolve());
    res.once('error', (err) => reject(err));
    expressApp(req, res);
  });
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const logger = new Logger('Bootstrap');
  const config = await configureApp(app);

  const port = config.get<number>('PORT') ?? 3001;
  await app.listen(port);
  logger.log(`Dihn API running on port ${port}`);
}

if (!process.env.VERCEL) {
  void bootstrap();
}
