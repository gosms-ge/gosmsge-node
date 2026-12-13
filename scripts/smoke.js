#!/usr/bin/env node
/*
 * Live smoke test: one real balance() call to production with an invalid key.
 *
 * PASS only if the SDK surfaces an API error with errorCode 100 (invalid API key).
 * That proves URL, HTTP method, request encoding, response parsing and error
 * mapping work end-to-end. Anything else (404, other HTTP error, network error,
 * other errorCode, parse error, success) is a FAIL.
 *
 * Usage:
 *   node scripts/smoke.js            # tests @gosmsge/gosmsge-node installed in the current directory
 *   node scripts/smoke.js ./dist     # tests a local build
 *
 * No real key or secret is used, and no SMS is sent. The SDK has no base URL
 * option, so the URL is always the SDK default (production).
 */
'use strict';

const path = require('path');

const API_KEY = 'invalid-smoke-test-key';
const EXPECTED_ERROR_CODE = 100;
const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 10000;

function loadSdk(target) {
  const request = target || '@gosmsge/gosmsge-node';
  // Resolve relative to the current directory (the temp project in CI), not this script.
  const resolved = request.startsWith('.')
    ? path.resolve(process.cwd(), request)
    : require.resolve(request, { paths: [process.cwd()] });
  return { sdk: require(resolved), resolved };
}

// Observe (never alter) HTTP responses so a 5xx can be told apart from other
// failures: the SDK throws the parsed body and does not expose the status.
let lastStatus;
let lastUrl;
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  lastUrl = String(input);
  const response = await realFetch(input, init);
  lastStatus = response.status;
  return response;
};

function describe(err) {
  if (err instanceof Error) {
    const cause = err.cause ? ` (cause: ${err.cause.code || err.cause.message || err.cause})` : '';
    return `${err.name}: ${err.message}${cause}`;
  }
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function attempt(SMS) {
  lastStatus = undefined;
  lastUrl = undefined;
  try {
    const result = await new SMS(API_KEY).balance();
    return { ok: false, retry: false, reason: `unexpected success: ${describe(result)}` };
  } catch (err) {
    const where = `HTTP ${lastStatus === undefined ? '-' : lastStatus} ${lastUrl || ''}`.trim();
    if (err && typeof err === 'object' && err.errorCode === EXPECTED_ERROR_CODE) {
      return { ok: true, reason: `errorCode ${err.errorCode} "${err.message}" (${where})` };
    }
    const networkError = lastStatus === undefined;
    const serverError = lastStatus !== undefined && lastStatus >= 500;
    const kind = networkError ? 'network error' : serverError ? 'server error' : 'wrong response';
    return {
      ok: false,
      retry: networkError || serverError,
      reason: `${kind}: ${describe(err)} (${where})`,
    };
  }
}

async function main() {
  const { sdk, resolved } = loadSdk(process.argv[2]);
  const version = sdk.SDK_VERSION ? ` ${sdk.SDK_VERSION}` : '';
  console.log(`Smoke test: SDK${version} from ${resolved}`);

  for (let i = 1; i <= MAX_ATTEMPTS; i++) {
    const res = await attempt(sdk.SMS);
    if (res.ok) {
      console.log(`PASS: ${res.reason}`);
      return 0;
    }
    console.error(`Attempt ${i}/${MAX_ATTEMPTS} failed: ${res.reason}`);
    if (!res.retry || i === MAX_ATTEMPTS) break;
    console.error(`Retrying in ${RETRY_DELAY_MS / 1000}s...`);
    await sleep(RETRY_DELAY_MS);
  }
  console.error(`FAIL: expected an API error with errorCode ${EXPECTED_ERROR_CODE}`);
  return 1;
}

main().then(
  code => process.exit(code),
  err => {
    console.error(`FAIL: ${describe(err)}`);
    process.exit(1);
  }
);
