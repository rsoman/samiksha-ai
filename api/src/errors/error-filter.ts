import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from "@nestjs/common";
import type { Response } from "express";

/** Turns every error into an HTTP answer: known HTTP errors keep their status, anything else becomes a 500 with no detail. */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  /** Gets the logger that records unexpected errors. */
  constructor(private readonly logger: Logger) {}

  /** Sends the answer for one error. */
  catch(error: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    if (error instanceof HttpException) {
      response.status(error.getStatus()).json(error.getResponse());
      return;
    }
    // Unexpected errors are logged here but never shown to the caller, so no internal detail leaks.
    this.logger.error(error);
    response
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .json({ statusCode: HttpStatus.INTERNAL_SERVER_ERROR, message: "Internal server error" });
  }
}
