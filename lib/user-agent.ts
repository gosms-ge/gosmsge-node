// The version comes from package.json, the file the release workflow bumps
// (`npm version`) and commits before the publish job builds from the tag.
// tsc copies the JSON next to the compiled output (dist/package.json; the build
// trims that copy to { version, type }), so the published dist reads the same
// value with no hand-maintained constant to drift.
import { version } from '../package.json';

/** Version of this SDK, read from package.json */
export const SDK_VERSION: string = version;

interface RuntimeGlobals {
  process?: { versions?: Record<string, string | undefined> };
  Deno?: { version?: { deno?: string } };
  window?: unknown;
  document?: unknown;
}

/**
 * Builds the SDK User-Agent, e.g. `gosmsge-node/4.7.0 node/22.11.0`
 * (`bun/<version>` or `deno/<version>` on those runtimes; the runtime part is
 * omitted when it cannot be detected).
 *
 * Returns undefined in a browser: browsers either drop a User-Agent set by
 * script or, worse, send it and turn it into a CORS preflight header the API
 * would have to allow, so the SDK leaves it alone there.
 */
export function buildUserAgent(
  globals: RuntimeGlobals = globalThis as RuntimeGlobals
): string | undefined {
  if (globals.window !== undefined && globals.document !== undefined) {
    return undefined;
  }

  const versions = globals.process?.versions;
  let runtime: string | undefined;
  if (versions?.bun) {
    runtime = `bun/${versions.bun}`;
  } else if (globals.Deno?.version?.deno) {
    runtime = `deno/${globals.Deno.version.deno}`;
  } else if (versions?.node) {
    runtime = `node/${versions.node}`;
  }

  return runtime ? `gosmsge-node/${SDK_VERSION} ${runtime}` : `gosmsge-node/${SDK_VERSION}`;
}
