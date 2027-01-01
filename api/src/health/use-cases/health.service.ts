import { Injectable } from "@nestjs/common";
import type { HealthReport } from "../core/health-report.js";

/** Reports whether the api is running. */
@Injectable()
export class HealthService {
  /** Returns the api's current state; while the api can answer at all, it is "ok". */
  status(): HealthReport {
    return { status: "ok" };
  }
}
