import { Logger, Module, StandardSchemaValidationPipe } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER, APP_GUARD, APP_PIPE } from "@nestjs/core";
import { settingsSchema } from "./config/settings.js";
import { ErrorFilter } from "./errors/error-filter.js";
import { HealthModule } from "./health/health.module.js";
import { RouteGuard } from "./security/route-guard.js";
import { SummariesModule } from "./summaries/summaries.module.js";

/** The whole api: its settings, the checks that run on every request, and its feature modules. */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: settingsSchema }),
    HealthModule,
    SummariesModule,
  ],
  providers: [
    Logger,
    { provide: APP_GUARD, useClass: RouteGuard },
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
    { provide: APP_FILTER, useClass: ErrorFilter },
  ],
})
export class AppModule {}
