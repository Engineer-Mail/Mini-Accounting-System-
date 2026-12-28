import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { GlobalExceptionFilter } from './shared/presentation/filters/global-exception.filter.js';
import { RequestIdInterceptor } from './shared/presentation/interceptors/request-id.interceptor.js';
import { ResponseEnvelopeInterceptor } from './shared/presentation/interceptors/response-envelope.interceptor.js';

export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api/v1');

  const rawOrigins = process.env.CORS_ORIGIN ?? 'http://localhost:5173';
  const allowedOrigins = rawOrigins
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.enableCors({
    origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalInterceptors(
    new RequestIdInterceptor(),
    new ResponseEnvelopeInterceptor(),
  );

  app.useGlobalFilters(new GlobalExceptionFilter());

  if (process.env.VERCEL !== '1') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Mini Accounting System API')
      .setDescription(
        'REST API for the Arabic RTL single-store Mini Accounting System (YER, cash-only, unified parties).',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
  }
}
