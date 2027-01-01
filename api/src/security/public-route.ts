import { SetMetadata, type CustomDecorator } from "@nestjs/common";

/** The name under which a route is marked as open to everyone. */
export const PUBLIC_ROUTE_KEY = "publicRoute";

/** Marks a route, or every route of a controller, as open to everyone without sign-in. */
export function PublicRoute(): CustomDecorator {
  return SetMetadata(PUBLIC_ROUTE_KEY, true);
}
