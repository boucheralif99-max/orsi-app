// Minimal server-side stand-in for `@hatch/space-sdk`.
//
// The real SDK's `defineAction` only brands the spec object — the Hatch
// runtime scans module exports for that brand and dispatches POST ./actions
// calls to `handler(ctx, args)`. This standalone server does the dispatch
// itself (see server.ts), so it only needs the exact same brand + shape.
// `z` is plain zod (v4, same as the artifact uses).
//
// Nothing else from the SDK is used by server/src/actions.ts: no privileged
// contracts, no saved-products helpers. The client bundle is prebuilt
// (client/dist) and never imports this package at runtime.

export { z } from "zod";

export const ACTION_BRAND = "@hatch/space-sdk/action/v1";

export function defineAction(spec) {
  return {
    __brand: ACTION_BRAND,
    request: spec.request,
    response: spec.response,
    ...(spec.description !== undefined ? { description: spec.description } : {}),
    ...(spec.privileged !== undefined ? { privileged: spec.privileged } : {}),
    handler: spec.handler,
  };
}

export function isAction(value) {
  return (
    typeof value === "object" &&
    value !== null &&
    "__brand" in value &&
    value.__brand === ACTION_BRAND
  );
}
