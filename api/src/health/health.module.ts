import { Module } from "@nestjs/common";
import { HealthController } from "./entry/health.controller.js";
import { HealthService } from "./use-cases/health.service.js";

/** Groups the health check route and its service. */
@Module({
  controllers: [HealthController],
  providers: [HealthService],
  exports: [HealthService],
})
export class HealthModule {}
