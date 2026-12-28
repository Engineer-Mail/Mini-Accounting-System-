import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import express, { type Request, type Response } from 'express';
import { AppModule, ObserveInstrument } from './app.module.js';
import { configureApp } from './app.setup.js';

const server = express();
let initPromise: Promise<void> | null = null;

async function ensureAppInitialized(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      const app = await NestFactory.create(
        AppModule,
        new ExpressAdapter(server),
        { instrument: ObserveInstrument },
      );
      configureApp(app);
      await app.init();
    })();
  }
  return initPromise;
}

export default async function handler(req: Request, res: Response) {
  await ensureAppInitialized();
  server(req, res);
}
