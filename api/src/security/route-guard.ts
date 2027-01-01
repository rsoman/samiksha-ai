import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PUBLIC_ROUTE_KEY } from "./public-route.js";

/** Runs before every route and lets a request through only when the route is marked as public. */
@Injectable()
export class RouteGuard implements CanActivate {
  /** Gets the tool that reads the marks placed on routes. */
  constructor(private readonly reflector: Reflector) {}

  /** Allows the request when its route or controller is marked public, and refuses it otherwise. */
  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(PUBLIC_ROUTE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic === true) {
      return true;
    }
    // The app has no sign-in, so a route that is not marked public cannot be used by anyone.
    throw new UnauthorizedException("This route is not public and the app has no sign-in.");
  }
}
