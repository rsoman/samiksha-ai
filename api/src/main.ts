import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import type { Settings } from "./config/settings.js";

/** Starts the api and listens on the port from the settings. */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const settings = app.get<ConfigService<Settings, true>>(ConfigService);
  await app.listen(settings.get("PORT", { infer: true }));
}

// This file starts the app, so it is the one place allowed to do work when it loads.
await bootstrap();
