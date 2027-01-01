import type { Server } from "node:http";
import { Controller, Get, type INestApplication, type Type } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { AppModule } from "../../src/app.module.js";

/** A route added only for tests, with no public mark, to show that such routes are refused. */
@Controller("not-public")
export class NotPublicController {
  /** Answers GET /not-public, which a client should never reach. */
  @Get()
  reach(): string {
    return "reached";
  }
}

/** Starts the whole api in memory, with any extra test routes, ready to take requests. */
export async function startApi(extraControllers: Type[] = []): Promise<INestApplication> {
  const testingModule = await Test.createTestingModule({
    imports: [AppModule],
    controllers: extraControllers,
  }).compile();
  const app = testingModule.createNestApplication();
  await app.init();
  return app;
}

/** The parts of an HTTP answer that the tests check. */
export interface ApiAnswer {
  readonly statusCode: number;
  readonly body: unknown;
}

/** Sends GET to the given path of a started api and returns its answer. */
export async function getFromApi(app: INestApplication, path: string): Promise<ApiAnswer> {
  // NestJS gives the server without a type; with the Express platform it is always a Node HTTP server.
  const server = app.getHttpServer() as Server;
  const response = await request(server).get(path);
  return { statusCode: response.status, body: response.body };
}
