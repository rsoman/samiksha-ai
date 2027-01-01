import type { INestApplication } from "@nestjs/common";
import { After, Given, QuickPickleWorld, setWorldConstructor, Then, When } from "quickpickle";
import { expect } from "vitest";
import { getFromApi, NotPublicController, startApi, type ApiAnswer } from "../helpers/start-api.js";

/** Holds the started api and the last answer of one scenario, so later steps can check them. */
class ApiWorld extends QuickPickleWorld {
  app: INestApplication | undefined;
  answer: ApiAnswer | undefined;

  /** Returns the started api, or fails the step when no api has been started yet. */
  startedApi(): INestApplication {
    if (this.app === undefined) {
      throw new Error("The api is not started: add a step that starts it first.");
    }
    return this.app;
  }

  /** Returns the last answer, or fails the step when no request has been sent yet. */
  lastAnswer(): ApiAnswer {
    if (this.answer === undefined) {
      throw new Error("No request was sent: add a step that calls the api first.");
    }
    return this.answer;
  }
}

setWorldConstructor(ApiWorld);

After(async (world: ApiWorld) => {
  await world.app?.close();
});

Given("the api is started", async (world: ApiWorld) => {
  world.app = await startApi();
});

Given("the api is started with a route that is not marked public", async (world: ApiWorld) => {
  world.app = await startApi([NotPublicController]);
});

When("a client asks for the health status", async (world: ApiWorld) => {
  world.answer = await getFromApi(world.startedApi(), "/health");
});

When("a client calls that route", async (world: ApiWorld) => {
  world.answer = await getFromApi(world.startedApi(), "/not-public");
});

Then("the answer has status code {int}", (world: ApiWorld, statusCode: number) => {
  expect(world.lastAnswer().statusCode).toBe(statusCode);
});

Then("the answer says the api is {string}", (world: ApiWorld, status: string) => {
  expect(world.lastAnswer().body).toEqual({ status });
});
