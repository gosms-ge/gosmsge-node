[![npm version](https://badge.fury.io/js/%40gosmsge%2Fgosmsge-node.svg)](https://www.npmjs.com/package/@gosmsge/gosmsge-node)
[![npm downloads](https://img.shields.io/npm/dm/@gosmsge/gosmsge-node.svg)](https://www.npmjs.com/package/@gosmsge/gosmsge-node)
[![License: ISC](https://img.shields.io/badge/License-ISC-blue.svg)](https://opensource.org/licenses/ISC)
[![Node.js Version](https://img.shields.io/node/v/@gosmsge/gosmsge-node.svg)](https://nodejs.org)
[![Release](https://github.com/gosms-ge/gosmsge-node/actions/workflows/npm-publish.yml/badge.svg)](https://github.com/gosms-ge/gosmsge-node/actions/workflows/npm-publish.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org/)
[![Code Style: Prettier](https://img.shields.io/badge/code_style-prettier-ff69b4.svg)](https://github.com/prettier/prettier)

# GOSMS.GE Node JS SMS Send

Node JS client module to send SMS messages using GOSMS.GE SMS Gateway.

To use this library, you must have a valid account on https://gosms.ge.

**Please note** SMS messages sent with this library will be deducted by your GOSMS.GE account credits.

For any questions, please contact us at info@gosms.ge

# Installation

```bash
$ npm install @gosmsge/gosmsge-node --save
```

# Usage

## Send SMS Message

```js
const { SMS } = require('@gosmsge/gosmsge-node');

const sms = new SMS('your_api_key');

sms
  .send('995555555555', 'Hello!', 'GOSMS.GE')
  .then(body => {
    console.log('Message sent successfully');
    console.log('Message ID:', body.messageId);
    console.log('Balance:', body.balance);
  })
  .catch(err => console.log('Error:', err.message));

// Send urgent message
sms
  .send('995555555555', 'Urgent message!', 'GOSMS.GE', true)
  .then(body => console.log(body))
  .catch(err => console.log(err.message));
```

## Send Bulk SMS

```js
const { SMS } = require('@gosmsge/gosmsge-node');

const sms = new SMS('your_api_key');

sms
  .sendBulk('GOSMS.GE', ['995555111111', '995555222222', '995555333333'], 'Hello everyone!')
  .then(body => {
    console.log(`Sent: ${body.successCount}/${body.totalCount}`);
    body.messages.forEach(msg => {
      if (!msg.success) console.log(`Failed: ${msg.to} - ${msg.error}`);
    });
  })
  .catch(err => console.log('Error:', err.message));
```

## Check Message Status

```js
const { SMS } = require('@gosmsge/gosmsge-node');

const sms = new SMS('your_api_key');

sms
  .status('message_id')
  .then(body => {
    console.log('Message status:', body.status);
    console.log('From:', body.from);
    console.log('To:', body.to);
  })
  .catch(err => console.log('Error:', err.message));
```

## Check Balance

```js
const { SMS } = require('@gosmsge/gosmsge-node');

const sms = new SMS('your_api_key');

sms
  .balance()
  .then(body => {
    console.log('Balance:', body.balance);
  })
  .catch(err => console.log('Error:', err.message));
```

## OTP SMS

### Send OTP

```js
const { SMS } = require('@gosmsge/gosmsge-node');

const sms = new SMS('your_api_key');

sms
  .sendOtp('995555555555')
  .then(body => {
    console.log('OTP sent successfully');
    console.log('Hash:', body.hash); // Save this hash for verification
    console.log('Balance:', body.balance);

    // Rate limit info (available since v4.5.0)
    if (body.rateLimitInfo) {
      console.log('Remaining attempts:', body.rateLimitInfo.remaining);
      console.log('Max attempts:', body.rateLimitInfo.limit);
    }
  })
  .catch(err => console.log('Error:', err.message));
```

### Verify OTP

```js
const { SMS } = require('@gosmsge/gosmsge-node');

const sms = new SMS('your_api_key');

// Use hash from sendOtp response and code from user
sms
  .verifyOtp('995555555555', 'hash_from_sendOtp', '1234')
  .then(body => {
    if (body.verify) {
      console.log('OTP verified successfully');
    } else {
      console.log('Invalid OTP code');
    }

    // Rate limit info
    if (body.rateLimitInfo) {
      console.log('Remaining attempts:', body.rateLimitInfo.remaining);
    }
  })
  .catch(err => console.log('Error:', err.message));
```

## Create Sender Name

```js
const { SMS } = require('@gosmsge/gosmsge-node');

const sms = new SMS('your_api_key');

sms
  .createSender('MyCompany')
  .then(body => {
    console.log('Sender created:', body.success);
  })
  .catch(err => console.log('Error:', err.message));
```

## Blacklist (Opt-out List)

Check, sync, add and remove numbers on your organization's opt-out list.

> **Authentication differs from the other endpoints:** the SDK sends your API key **only** in the
> `X-Api-Key` header for blacklist calls (never in the body or query). The key also needs the matching
> blacklist permission (read / write / delete) — otherwise the API returns error `119`.

```typescript
import { SMS, SmsError, GoSmsErrorCode } from '@gosmsge/gosmsge-node';

const sms = new SMS('your_api_key');

// Check numbers (1-1000) before sending
const { results } = await sms.blacklistCheck(['995555111111', '995555222222']);
const allowed = results.filter(r => !r.blocked && !r.invalid).map(r => r.number);

// Add opt-outs (1-1000); destinationAddr (short code) is optional
await sms.blacklistAdd([
  { number: '995555111111' },
  { number: '995555222222', destinationAddr: '91234' },
]);

// Sync the whole feed - the iterator follows nextCursor until it is empty
let lastUpdatedAt: string | undefined;
for await (const item of sms.blacklistListAll({ limit: 500 })) {
  console.log(item.number, item.destinationAddr, item.deleted ? 'removed' : 'active');
  lastUpdatedAt = item.updatedAt;
}
// Next time, fetch only what changed
for await (const item of sms.blacklistListAll({ updatedSince: lastUpdatedAt })) {
  // ...
}

// Remove opt-outs (1-100 per call, 1000 per API key per day).
// Warning: removing a number lets advertising reach that person again.
try {
  await sms.blacklistRemove([{ number: '995555111111' }]);
} catch (error) {
  const smsError = error as SmsError;
  if (smsError.errorCode === GoSmsErrorCode.BLACKLIST_DELETE_LIMIT_REACHED) {
    console.error('Daily delete limit reached');
  } else if (smsError.errorCode === GoSmsErrorCode.BLACKLIST_PERMISSION_DENIED) {
    console.error('API key lacks the blacklist delete permission');
  }
}
```

`destinationAddr` in `blacklistList()` / `blacklistListAll()` has three states: leave it out for all
entries, pass a short code for that short code only, or pass `''` (empty string) for entries **without**
a short code.

## TypeScript Usage

```typescript
import { SMS, SmsSendResponse, SmsError, GoSmsErrorCode } from '@gosmsge/gosmsge-node';

const sms = new SMS('your_api_key');

async function sendMessage() {
  try {
    const response = (await sms.send(
      '995555555555',
      'Hello from TypeScript!',
      'GOSMS.GE'
    )) as SmsSendResponse;

    console.log('Message ID:', response.messageId);
    console.log('Balance:', response.balance);
  } catch (error) {
    const smsError = error as SmsError;
    if (smsError.errorCode === GoSmsErrorCode.INSUFFICIENT_BALANCE) {
      console.error('Not enough credits!');
    } else {
      console.error('Error:', smsError.message);
    }
  }
}

sendMessage();
```

## Bun, Deno and Supabase Edge Functions

The SDK only uses the standard `fetch` API, so the same package runs on Bun and Deno as well as Node.js. No separate package is needed.

> **Server-side only.** Keep your API key on the server (a backend, an edge function, a worker). Never ship it in browser or mobile app code.

**Bun**

```bash
bun add @gosmsge/gosmsge-node
```

```typescript
import { SMS } from '@gosmsge/gosmsge-node';

const sms = new SMS(Bun.env.GOSMS_API_KEY!);
await sms.send('995555555555', 'Hello from Bun!', 'GOSMS.GE');
```

**Deno**

Import it with an `npm:` specifier; no install step:

```typescript
import { SMS } from 'npm:@gosmsge/gosmsge-node@^4';

const sms = new SMS(Deno.env.get('GOSMS_API_KEY')!);
await sms.send('995555555555', 'Hello from Deno!', 'GOSMS.GE');
```

Run with network and env access: `deno run --allow-net --allow-env main.ts`.

**Supabase Edge Functions**

Edge Functions run on Deno, so use the same `npm:` import. Store the key as a secret first:

```bash
supabase secrets set GOSMS_API_KEY=your_api_key
```

```typescript
// supabase/functions/send-sms/index.ts
import { SMS, SmsError } from 'npm:@gosmsge/gosmsge-node@^4';

const sms = new SMS(Deno.env.get('GOSMS_API_KEY')!);

Deno.serve(async req => {
  const { phone, text } = await req.json();
  try {
    const result = await sms.send(phone, text, 'GOSMS.GE');
    return Response.json({ messageId: result.messageId });
  } catch (error) {
    const err = error as SmsError;
    return Response.json({ error: err.message, code: err.errorCode }, { status: 400 });
  }
});
```

Protect the function (Supabase's JWT verification is on by default) so that only your app can trigger sends.

## Rate Limit Error Handling

When OTP rate limits are exceeded, the error includes `retryAfter` (seconds until lockout expires):

```typescript
import { SMS, SmsError, GoSmsErrorCode } from '@gosmsge/gosmsge-node';

const sms = new SMS('your_api_key');

try {
  const result = await sms.sendOtp('995555555555');
  console.log('Remaining attempts:', result.rateLimitInfo?.remaining);
} catch (error) {
  const smsError = error as SmsError;
  if (smsError.errorCode === GoSmsErrorCode.TOO_MANY_REQUESTS) {
    console.error(`Too many attempts. Retry after ${smsError.retryAfter}s`);
  } else if (smsError.errorCode === GoSmsErrorCode.ACCOUNT_LOCKED) {
    console.error(`Account locked. Retry after ${smsError.retryAfter}s`);
  }
}
```

# API Reference

## Constructor

### `new SMS(api_key: string, options?: SMSOptions)`

Creates a new SMS client instance.

**Parameters:**

- `api_key` (string, required) - Your API key from https://gosms.ge
- `options` (object, optional) - Configuration options
  - `debug` (boolean) - Enable debug logging (default: `false`)
  - `timeout` (number) - Request timeout in milliseconds (default: `30000`)
  - `retries` (number) - Number of retry attempts for failed requests (default: `1`)

**Example:**

```typescript
const sms = new SMS('your_api_key');

// With options
const smsDebug = new SMS('your_api_key', {
  debug: true,
  timeout: 15000,
  retries: 3,
});
```

Every request carries a `User-Agent: gosmsge-node/<version> node/<node version>` header (`bun/` or `deno/` on those runtimes) so GOSMS.ge can tell SDK traffic and versions apart. It is not set in browsers.

## Methods

### `send(phoneNumber: string, text: string, senderName: string, urgent?: boolean): Promise<SmsSendResponse>`

Sends an SMS message to a phone number.

**Parameters:**

- `phoneNumber` (string, required) - Phone number as a string (e.g., '995555555555')
- `text` (string, required) - Message text to send
- `senderName` (string, required) - Sender name (must be pre-registered on GOSMS.ge)
- `urgent` (boolean, optional) - Send as urgent message (default: `false`)

**Returns:** Promise resolving to `SmsSendResponse`

**Example:**

```typescript
const result = await sms.send('995555555555', 'Hello!', 'GOSMS.GE');
console.log('Message ID:', result.messageId);
console.log('Balance:', result.balance);

// Send urgent message
await sms.send('995555555555', 'Urgent alert!', 'GOSMS.GE', true);
```

### `sendBulk(senderName: string, phoneNumbers: string[], text: string, urgent?: boolean, noSmsNumber?: string): Promise<SendBulkSmsResponse>`

Sends a bulk SMS message to multiple recipients (max 1000).

**Parameters:**

- `senderName` (string, required) - Sender name (must be pre-registered on GOSMS.ge)
- `phoneNumbers` (string[], required) - Array of phone numbers (max 1000)
- `text` (string, required) - Message text to send
- `urgent` (boolean, optional) - Send as urgent message (default: `false`)
- `noSmsNumber` (string, optional) - Opt-out number for advertising campaigns

**Returns:** Promise resolving to `SendBulkSmsResponse` with per-recipient results

**Example:**

```typescript
const result = await sms.sendBulk('GOSMS.GE', ['995555111111', '995555222222'], 'Hello everyone!');
console.log(`Sent: ${result.successCount}/${result.totalCount}`);
result.messages.forEach(msg => {
  if (!msg.success) console.log(`Failed: ${msg.to} - ${msg.error}`);
});
```

### `sendOtp(phoneNumber: string): Promise<OtpSendResponse>`

Sends an OTP (One-Time Password) SMS message. Returns rate limit information via `rateLimitInfo`.

**Parameters:**

- `phoneNumber` (string, required) - Phone number to send OTP to

**Returns:** Promise resolving to `OtpSendResponse` with hash for verification and rate limit info

**Example:**

```typescript
const result = await sms.sendOtp('995555555555');
console.log('OTP Hash:', result.hash); // Save this for verification
console.log('Balance:', result.balance);

// Check rate limit
if (result.rateLimitInfo) {
  console.log(`Attempts: ${result.rateLimitInfo.remaining}/${result.rateLimitInfo.limit}`);
}
```

### `verifyOtp(phoneNumber: string, hash: string, code: string): Promise<OtpVerifyResponse>`

Verifies an OTP code sent to a phone number. Returns rate limit information via `rateLimitInfo`.

**Parameters:**

- `phoneNumber` (string, required) - Phone number that received the OTP
- `hash` (string, required) - Hash received from `sendOtp()` response
- `code` (string, required) - OTP code entered by the user

**Returns:** Promise resolving to `OtpVerifyResponse` with verify boolean and rate limit info

**Example:**

```typescript
const result = await sms.verifyOtp('995555555555', 'hash_from_sendOtp', '1234');
if (result.verify) {
  console.log('OTP verified successfully');
} else {
  console.log('Invalid OTP code');
}
console.log('Remaining attempts:', result.rateLimitInfo?.remaining);
```

### `status(messageId: string): Promise<CheckStatusResponse>`

Checks the delivery status of a sent SMS message.

**Parameters:**

- `messageId` (string, required) - Message ID received from `send()` response

**Returns:** Promise resolving to `CheckStatusResponse` with message status information

**Example:**

```typescript
const result = await sms.status('12345');
console.log('Status:', result.status); // e.g., 'delivered', 'pending', 'failed'
console.log('From:', result.from);
console.log('To:', result.to);
```

### `balance(): Promise<BalanceResponse>`

Checks the current SMS balance of your account.

**Returns:** Promise resolving to `BalanceResponse` with balance information

**Example:**

```typescript
const result = await sms.balance();
console.log('Balance:', result.balance); // Number of SMS credits remaining
```

### `createSender(name: string): Promise<SenderCreateResponse>`

Creates a new sender name for your account. Note: Sender names must be approved by GOSMS.ge before use.

**Parameters:**

- `name` (string, required) - Sender name to create (e.g., 'MyCompany', 'MyApp')

**Returns:** Promise resolving to `SenderCreateResponse`

**Example:**

```typescript
const result = await sms.createSender('MyCompany');
if (result.success) {
  console.log('Sender name created successfully');
  console.log('Note: Wait for approval before using it');
}
```

### `blacklistCheck(numbers: string[], destinationAddr?: string): Promise<BlacklistCheckResponse>`

Checks whether numbers are on your organization's blacklist. Requires the blacklist **read** permission.

**Parameters:**

- `numbers` (string[], required) - 1-1000 phone numbers
- `destinationAddr` (string, optional) - Short code. Without it, an opt-out for any short code blocks the number (the same rule `send()` uses)

**Returns:** Promise resolving to `BlacklistCheckResponse` - one result per input number, in input order

### `blacklistList(params?: BlacklistListParams): Promise<BlacklistListResponse>`

Fetches one page of the blacklist sync feed, ordered by `updatedAt`. Without `updatedSince` it returns current entries only; with `updatedSince` it returns entries changed at or after that time, including removed ones (`deleted: true`). The bound is inclusive, so the last entry of the previous sync comes back again. Follow `nextCursor` until it is an empty string. Requires the blacklist **read** permission.

**Parameters (`BlacklistListParams`, all optional):**

- `destinationAddr` (string) - omitted = all entries; a short code = only that short code; `''` = only entries without a short code
- `number` (string) - Phone number prefix
- `updatedSince` (string) - RFC 3339 timestamp, or an `updatedAt` value returned by this API
- `cursor` (string) - `nextCursor` from the previous page
- `limit` (number) - Page size, 1-500 (default: 100)

**Returns:** Promise resolving to `BlacklistListResponse`

### `blacklistListAll(params?: BlacklistListParams): AsyncGenerator<BlacklistListItem>`

Async iterator over every feed entry: calls `blacklistList()` page by page until `nextCursor` is empty. Takes the same parameters; `cursor` is the starting point.

```typescript
for await (const item of sms.blacklistListAll({ destinationAddr: '' })) {
  console.log(item.number, item.deleted);
}
```

### `blacklistAdd(entries: BlacklistEntryInput[]): Promise<BlacklistMutationResponse>`

Adds 1-1000 entries (`{ number, destinationAddr? }`) to the blacklist. Requires the blacklist **write** permission. Per-entry `status`: `added`, `exists` or `invalid`.

### `blacklistRemove(entries: BlacklistEntryInput[]): Promise<BlacklistMutationResponse>`

Removes 1-100 entries from the blacklist (sent as a `DELETE` with a JSON body). **Removing a number lets advertising reach that person again.** Requires the blacklist **delete** permission, which only a GOSMS.ge admin can enable. Limited to 1000 removals per API key per day (Tbilisi time) - error `117` when reached. Per-entry `status`: `removed`, `not_found` or `invalid`.

## Response Types

### `SmsSendResponse`

```typescript
{
  success: boolean;
  messageId: number;
  from: string;
  to: string;
  text: string;
  balance: number;
  sendAt: string; // ISO 8601 date string
  segment: number;
  smsCharacters: number;
  encode: string;
}
```

### `SendBulkSmsResponse`

```typescript
{
  success: boolean;
  totalCount: number;
  successCount: number;
  failedCount: number;
  balance: number;
  from: string;
  text: string;
  encode: string;
  segment: number;
  smsCharacters: number;
  messages: BulkSmsResult[];
}
```

### `BulkSmsResult`

```typescript
{
  messageId: number;
  to: string;
  success: boolean;
  error?: string;
}
```

### `OtpSendResponse`

```typescript
{
  success: boolean;
  hash: string;
  balance: number;
  to: string;
  sendAt: string; // ISO 8601 date string
  segment: number;
  smsCharacters: number;
  encode: string;
  rateLimitInfo?: RateLimitInfo;
}
```

### `OtpVerifyResponse`

```typescript
{
  success: boolean;
  verify: boolean;
  rateLimitInfo?: RateLimitInfo;
}
```

### `RateLimitInfo`

Rate limit information extracted from OTP endpoint response headers.

```typescript
{
  limit?: number;      // Maximum attempts allowed
  remaining?: number;  // Attempts remaining
  retryAfter?: number; // Seconds until lockout expires (only on error)
}
```

### `CheckStatusResponse`

```typescript
{
  success: boolean;
  messageId: number;
  from: string;
  to: string;
  text: string;
  status: string;
  sendAt: string; // ISO 8601 date string
  segment: number;
  smsCharacters: number;
  encode: string;
}
```

### `BalanceResponse`

```typescript
{
  success: boolean;
  balance: number;
}
```

### `SenderCreateResponse`

```typescript
{
  success: boolean;
}
```

### `BlacklistCheckResponse`

```typescript
{
  success: boolean;
  results: Array<{
    input: string; // the number as sent
    number?: string; // normalized number (omitted when invalid)
    blocked: boolean;
    invalid?: boolean; // omitted when false
  }>;
}
```

### `BlacklistListResponse`

```typescript
{
  success: boolean;
  items: Array<{
    number: string;
    destinationAddr: string | null;
    createdAt: string;
    updatedAt: string;
    deleted: boolean;
  }>;
  nextCursor: string; // '' when there are no more pages
}
```

### `BlacklistMutationResponse`

```typescript
{
  success: boolean;
  results: Array<{
    input: string;
    number?: string;
    destinationAddr?: string;
    status: 'added' | 'exists' | 'removed' | 'not_found' | 'invalid';
    error?: string;
  }>;
}
```

### `SmsError`

```typescript
{
  errorCode?: number;
  message?: string;
  retryAfter?: number; // Seconds until lockout expires (for error codes 109, 110)
}
```

### `GoSmsErrorCode`

```typescript
{
  INVALID_API_KEY: 100;
  INVALID_SENDER: 101;
  INSUFFICIENT_BALANCE: 102;
  INVALID_PARAMETERS: 103;
  MESSAGE_NOT_FOUND: 104;
  INVALID_PHONE: 105;
  OTP_FAILED: 106;
  SENDER_EXISTS: 107;
  NOT_CONFIGURED: 108;
  TOO_MANY_REQUESTS: 109;
  ACCOUNT_LOCKED: 110;
  OTP_EXPIRED: 111;
  OTP_ALREADY_USED: 112;
  INVALID_NO_SMS_NUMBER: 113;
  BLACKLIST_DELETE_LIMIT_REACHED: 117;
  TEMPORARILY_UNAVAILABLE: 118; // retryable
  BLACKLIST_PERMISSION_DENIED: 119;
}
```

# Testing

This package includes a comprehensive test suite with 100% code coverage.

## Running Tests

```bash
# Run tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage report
npm run test:coverage
```

`npm run smoke` builds the package and makes one real `balance()` call to production with an invalid key; it passes only when the API answers with error code `100` (no real key needed, no SMS sent). CI runs it before every release, daily against the published npm package, and on pull requests.

## Test Coverage

The test suite covers:

- ✅ Constructor validation (API key requirements)
- ✅ SMS sending (regular and urgent messages)
- ✅ Bulk SMS sending (multiple recipients, partial failures)
- ✅ OTP sending and verification
- ✅ Message status checking
- ✅ Balance checking
- ✅ Sender name creation
- ✅ Input validation for all methods
- ✅ Error handling (API errors and network failures)
- ✅ Retry logic with exponential backoff
- ✅ Integration workflow tests

# Versioning & Releases

This project follows [Semantic Versioning](https://semver.org/) with automated releases via GitHub Actions.

## Commit Convention

We use [Conventional Commits](https://www.conventionalcommits.org/) for commit messages:

- `feat:` - New features (triggers MINOR version bump)
- `fix:` - Bug fixes (triggers PATCH version bump)
- `chore:`, `docs:`, `refactor:`, `ci:`, etc. - Other changes (triggers PATCH version bump)
- `BREAKING CHANGE:` - Breaking changes (triggers MAJOR version bump)

Example:

```bash
feat(sms): add support for scheduled messages
fix(validation): correct phone number format validation
```

## Automated Releases

Releases are automatically published when commits are pushed to the `master` branch:

1. Tests run on Node.js 18, 20, and 22
2. Commits since last tag are analyzed for version bump type
3. Version is bumped in `package.json`
4. `CHANGELOG.md` is updated
5. A git tag `vX.Y.Z` is created and pushed
6. Package is published to npm
7. GitHub release is created with release notes

# Contributing

We welcome contributions! Please see [CONTRIBUTING.md](./CONTRIBUTING.md) for detailed guidelines on:

- Development workflow
- Commit message conventions
- Pull request process
- Testing requirements
- Code standards

Quick start for contributors:

```bash
# Fork and clone the repository
git clone https://github.com/gosms-ge/gosmsge-node.git
cd gosmsge-node

# Install dependencies
npm install

# Run tests
npm test

# Build the project
npm run build
```

# More info

You can check out our website https://gosms.ge
