import { Controller, Get } from "@nestjs/common";
import { PublicRoute } from "../../security/public-route.js";
import { HealthService } from "../use-cases/health.service.js";

/** The answer of the health check route. */
interface HealthResponse {
  readonly status: string;
}

/** The health check route, used by the host to see that the api is running. */
@Controller("health")
@PublicRoute()
export class HealthController {
  /** Gets the service that reports the api's state. */
  constructor(private readonly health: HealthService) {}

  /** Answers GET /health with the api's state. */
  @Get()
  status(): HealthResponse {
    const report = this.health.status();
    return { status: report.status };
  }
}
