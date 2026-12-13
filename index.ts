import {
  BalanceResponse,
  BlacklistCheckResponse,
  BlacklistCheckResult,
  BlacklistEntryInput,
  BlacklistListItem,
  BlacklistListParams,
  BlacklistListResponse,
  BlacklistMutationResponse,
  BlacklistRowResult,
  BlacklistRowStatus,
  BulkSmsResult,
  CheckStatusResponse,
  ErrorMessageCode,
  GoSmsErrorCode,
  ISMS,
  MessageId,
  OtpSendResponse,
  OtpVerifyResponse,
  RateLimitInfo,
  SendBulkSmsResponse,
  SenderCreateResponse,
  SmsError,
  SmsSendResponse,
} from './lib';
import { buildUserAgent, SDK_VERSION } from './lib/user-agent';

interface SMSInterface {
  new (api_key: string, options?: SMSOptions): ISMS;
}

interface RequestOptions {
  /** Extra request headers (merged over Content-Type) */
  headers?: Record<string, string>;
  /** Query string parameters */
  query?: URLSearchParams;
}

/** Client-side limits that mirror the server-side limits of the blacklist API */
const BLACKLIST_MAX_CHECK = 1000;
const BLACKLIST_MAX_ADD = 1000;
const BLACKLIST_MAX_REMOVE = 100;
const BLACKLIST_MAX_LIST_LIMIT = 500;

interface SMSOptions {
  debug?: boolean;
  timeout?: number;
  retries?: number;
}

const SMS: SMSInterface = class SMS implements ISMS {
  private readonly apiKey: string;
  private readonly gateway_url: string;
  private readonly debug: boolean;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly baseHeaders: Record<string, string>;

  /**
   * Creates a new SMS client instance
   * @param api_key - Your API key from https://gosms.ge
   * @param options - Optional configuration options
   * @param options.debug - Enable debug logging (default: false)
   * @param options.timeout - Request timeout in milliseconds (default: 30000)
   * @param options.retries - Number of retry attempts for failed requests (default: 1)
   * @throws {TypeError} If api_key is not provided or not a string
   * @example
   * ```typescript
   * const sms = new SMS('your_api_key');
   * // With options
   * const smsDebug = new SMS('your_api_key', { debug: true, retries: 3 });
   * ```
   */
  constructor(api_key: string, options: SMSOptions = {}) {
    if (!api_key) {
      throw new TypeError('api_key is required');
    }
    if (typeof api_key !== 'string') {
      throw new TypeError('api_key is required to be a string');
    }

    this.apiKey = api_key;
    this.gateway_url = 'https://api.gosms.ge/api';
    this.debug = options.debug || false;
    this.timeout = options.timeout || 30000;
    this.retries = options.retries !== undefined ? options.retries : 1;

    this.baseHeaders = { 'Content-Type': 'application/json' };
    const userAgent = buildUserAgent();
    if (userAgent) {
      this.baseHeaders['User-Agent'] = userAgent;
    }
  }

  /**
   * Internal logging method for debug mode
   * @private
   */
  private log(...args: unknown[]): void {
    if (this.debug) {
      // eslint-disable-next-line no-console
      console.log('[GOSMS Debug]', ...args);
    }
  }

  /**
   * Validates phone number parameter
   * @private
   */
  private validatePhoneNumber(phoneNumber: unknown, paramName: string): void {
    if (!phoneNumber) {
      throw new TypeError(`${paramName} is required, it must be a string`);
    }
    if (typeof phoneNumber !== 'string') {
      throw new TypeError(`${paramName} is required, it must be a string`);
    }
  }

  /**
   * Validates string parameter
   * @private
   */
  private validateString(value: unknown, paramName: string, position: string): void {
    if (!value || typeof value !== 'string') {
      throw new TypeError(`${position} argument ${paramName} is required, it must be string`);
    }
  }

  /**
   * Delay helper for retry logic
   * @private
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Extracts rate limit info from response headers
   * @private
   */
  private extractRateLimitInfo(headers: Headers): RateLimitInfo | undefined {
    const limit = headers.get('X-RateLimit-Limit');
    const remaining = headers.get('X-RateLimit-Remaining');
    const retryAfter = headers.get('Retry-After');

    if (limit === null && remaining === null && retryAfter === null) {
      return undefined;
    }

    return {
      limit: limit ? parseInt(limit, 10) : undefined,
      remaining: remaining ? parseInt(remaining, 10) : undefined,
      retryAfter: retryAfter ? parseInt(retryAfter, 10) : undefined,
    };
  }

  /**
   * Centralized HTTP request handler with retry logic
   * @private
   */
  private async makeRequest<T>(
    endpoint: string,
    data: Record<string, unknown> | undefined,
    method: 'GET' | 'POST' | 'DELETE' = 'POST',
    options: RequestOptions = {}
  ): Promise<{ data: T; headers: Headers }> {
    let lastError: unknown;
    const query = options.query?.toString();
    const url = `${this.gateway_url}/${endpoint}${query ? `?${query}` : ''}`;

    for (let attempt = 1; attempt <= this.retries; attempt++) {
      try {
        this.log(`Request attempt ${attempt}/${this.retries} to ${endpoint}`);

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeout);

        const response = await fetch(url, {
          method,
          // per-request headers win over the defaults (Content-Type, User-Agent)
          headers: { ...this.baseHeaders, ...options.headers },
          // GET requests must not carry a body; DELETE may (the blacklist API needs one)
          body: method === 'GET' || data === undefined ? undefined : JSON.stringify(data),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        const responseData = (await response.json()) as T | SmsError;

        if (!response.ok) {
          this.log(`Request failed with status ${response.status}:`, responseData);
          const errorData = responseData as SmsError;
          const retryAfterHeader = response.headers.get('Retry-After');
          if (retryAfterHeader) {
            errorData.retryAfter = parseInt(retryAfterHeader, 10);
          }
          // eslint-disable-next-line @typescript-eslint/only-throw-error
          throw errorData;
        }

        this.log('Request successful:', responseData);
        return { data: responseData as T, headers: response.headers };
      } catch (err) {
        lastError = err;
        this.log(`Attempt ${attempt} failed:`, err);

        if (attempt < this.retries) {
          const delayMs = Math.pow(2, attempt - 1) * 1000;
          this.log(`Retrying in ${delayMs}ms...`);
          await this.delay(delayMs);
        }
      }
    }

    throw lastError;
  }

  /**
   * Sends an SMS message to a phone number
   * @param phoneNumber - Phone number as a string
   * @param text - Message text to send
   * @param senderName - Sender name (must be pre-registered on GOSMS.ge)
   * @param urgent - Send as urgent message (default: false)
   * @returns Promise resolving to send response or error
   * @throws {TypeError} If parameters are invalid
   * @example
   * ```typescript
   * const result = await sms.send('995555123456', 'Hello!', 'GOSMS.GE');
   * console.log('Message ID:', result.messageId);
   *
   * // Send urgent message
   * await sms.send('995555123456', 'Urgent alert!', 'GOSMS.GE', true);
   * ```
   */
  async send(
    phoneNumber: string,
    text: string,
    senderName: string,
    urgent: boolean = false
  ): Promise<SmsSendResponse> {
    this.validatePhoneNumber(phoneNumber, 'phoneNumber');
    this.validateString(text, 'text', 'Second');
    this.validateString(senderName, 'senderName', 'Third');

    const { data } = await this.makeRequest<SmsSendResponse>('sendsms', {
      api_key: this.apiKey,
      to: phoneNumber,
      from: senderName,
      text: text,
      urgent: urgent,
    });
    return data;
  }

  /**
   * Sends a bulk SMS message to multiple recipients (max 1000)
   * @param senderName - Sender name (must be pre-registered on GOSMS.ge)
   * @param phoneNumbers - Array of phone numbers
   * @param text - Message text to send
   * @param urgent - Send as urgent message (default: false)
   * @param noSmsNumber - Optional opt-out number for advertising campaigns
   * @returns Promise resolving to bulk send response with per-recipient results
   * @throws {TypeError} If parameters are invalid
   * @example
   * ```typescript
   * const result = await sms.sendBulk('GOSMS.GE', ['995555111111', '995555222222'], 'Hello!');
   * console.log(`Sent: ${result.successCount}/${result.totalCount}`);
   * result.messages.forEach(msg => {
   *   if (!msg.success) console.log(`Failed: ${msg.to} - ${msg.error}`);
   * });
   * ```
   */
  async sendBulk(
    senderName: string,
    phoneNumbers: string[],
    text: string,
    urgent: boolean = false,
    noSmsNumber?: string
  ): Promise<SendBulkSmsResponse> {
    this.validateString(senderName, 'senderName', 'First');
    if (!Array.isArray(phoneNumbers) || phoneNumbers.length === 0) {
      throw new TypeError('phoneNumbers is required, it must be a non-empty array of strings');
    }
    this.validateString(text, 'text', 'Third');

    const payload: Record<string, unknown> = {
      api_key: this.apiKey,
      from: senderName,
      to: phoneNumbers,
      text: text,
      urgent: urgent,
    };

    if (noSmsNumber) {
      payload.noSmsNumber = noSmsNumber;
    }

    const { data } = await this.makeRequest<SendBulkSmsResponse>('sendbulk', payload);
    return data;
  }

  /**
   * Sends an OTP (One-Time Password) SMS message
   * @param phoneNumber - Phone number to send OTP to
   * @returns Promise resolving to OTP send response with hash for verification
   * @throws {TypeError} If phoneNumber parameter is invalid
   * @example
   * ```typescript
   * const result = await sms.sendOtp('995555123456');
   * console.log('OTP Hash:', result.hash); // Save this for verification
   * console.log('Balance:', result.balance);
   * ```
   */
  async sendOtp(phoneNumber: string): Promise<OtpSendResponse> {
    this.validatePhoneNumber(phoneNumber, 'phoneNumber');

    const { data, headers } = await this.makeRequest<OtpSendResponse>('otp/send', {
      api_key: this.apiKey,
      phone: phoneNumber,
    });
    data.rateLimitInfo = this.extractRateLimitInfo(headers);
    return data;
  }

  /**
   * Verifies an OTP code sent to a phone number
   * @param phoneNumber - Phone number that received the OTP
   * @param hash - Hash received from sendOtp() response
   * @param code - OTP code entered by the user
   * @returns Promise resolving to verification result with verify boolean
   * @throws {TypeError} If any parameter is invalid
   * @example
   * ```typescript
   * const result = await sms.verifyOtp('995555123456', 'hash_from_sendOtp', '1234');
   * if (result.verify) {
   *   console.log('OTP verified successfully');
   * } else {
   *   console.log('Invalid OTP code');
   * }
   * ```
   */
  async verifyOtp(phoneNumber: string, hash: string, code: string): Promise<OtpVerifyResponse> {
    this.validatePhoneNumber(phoneNumber, 'phoneNumber');
    this.validateString(hash, 'hash', 'Second');
    this.validateString(code, 'code', 'Third');

    const { data, headers } = await this.makeRequest<OtpVerifyResponse>('otp/verify', {
      api_key: this.apiKey,
      phone: phoneNumber,
      hash: hash,
      code: code,
    });
    data.rateLimitInfo = this.extractRateLimitInfo(headers);
    return data;
  }

  /**
   * Checks the delivery status of a sent SMS message
   * @param messageId - Message ID received from send() response
   * @returns Promise resolving to message status information
   * @throws {TypeError} If messageId is not provided
   * @example
   * ```typescript
   * const result = await sms.status('12345');
   * console.log('Status:', result.status); // e.g., 'delivered', 'pending', 'failed'
   * console.log('From:', result.from);
   * console.log('To:', result.to);
   * ```
   */
  async status(messageId: string): Promise<CheckStatusResponse> {
    if (!messageId) {
      throw new TypeError('Message Id is required, it must be a string');
    }

    const { data } = await this.makeRequest<CheckStatusResponse>('checksms', {
      api_key: this.apiKey,
      messageId: messageId,
    });
    return data;
  }

  /**
   * Checks the current SMS balance of your account
   * @returns Promise resolving to balance information
   * @example
   * ```typescript
   * const result = await sms.balance();
   * console.log('Balance:', result.balance); // Number of SMS credits remaining
   * ```
   */
  async balance(): Promise<BalanceResponse> {
    const { data } = await this.makeRequest<BalanceResponse>('sms-balance', {
      api_key: this.apiKey,
    });
    return data;
  }

  /**
   * Creates a new sender name for your account
   * Note: Sender names must be approved by GOSMS.ge before use
   * @param name - Sender name to create (e.g., 'MyCompany', 'MyApp')
   * @returns Promise resolving to creation success response
   * @throws {TypeError} If name parameter is invalid
   * @example
   * ```typescript
   * const result = await sms.createSender('MyCompany');
   * if (result.success) {
   *   console.log('Sender name created successfully');
   *   console.log('Note: Wait for approval before using it');
   * }
   * ```
   */
  async createSender(name: string): Promise<SenderCreateResponse> {
    const { data } = await this.makeRequest<SenderCreateResponse>('sender', {
      api_key: this.apiKey,
      name: name,
    });
    return data;
  }

  /**
   * Headers for the public blacklist API. Unlike every other endpoint, the
   * blacklist API takes the API key ONLY in the `X-Api-Key` header — never in
   * the body or query string.
   * @private
   */
  private blacklistHeaders(): Record<string, string> {
    return { 'X-Api-Key': this.apiKey };
  }

  /**
   * Validates a list of blacklist entries ({ number, destinationAddr? })
   * @private
   */
  private validateBlacklistEntries(entries: unknown, max: number): void {
    if (!Array.isArray(entries) || entries.length === 0) {
      throw new TypeError('entries is required, it must be a non-empty array');
    }
    if (entries.length > max) {
      throw new RangeError(`entries must contain at most ${max} items, got ${entries.length}`);
    }
    // Array.from turns holes in a sparse array (e.g. new Array(1)) into undefined, which
    // forEach would otherwise skip and JSON.stringify would send as null.
    Array.from(entries).forEach((entry: unknown, i: number) => {
      if (!entry || typeof entry !== 'object') {
        throw new TypeError(`entries[${i}] must be an object with a number`);
      }
      const { number, destinationAddr } = entry as Record<string, unknown>;
      if (!number || typeof number !== 'string') {
        throw new TypeError(`entries[${i}].number is required, it must be a string`);
      }
      if (destinationAddr !== undefined && typeof destinationAddr !== 'string') {
        throw new TypeError(`entries[${i}].destinationAddr must be a string`);
      }
    });
  }

  /**
   * Checks whether phone numbers are on your organization's blacklist (opt-out list)
   *
   * Requires the API key to have the blacklist **read** permission (error 119 otherwise).
   * @param numbers - Phone numbers to check (1-1000)
   * @param destinationAddr - Optional short code. Without it, an opt-out for any
   *   short code in your organization blocks the number (the same rule `send()` uses)
   * @returns Promise resolving to one result per input number, in input order
   * @throws {TypeError} If numbers is not a non-empty array of strings
   * @throws {RangeError} If more than 1000 numbers are passed
   * @example
   * ```typescript
   * const { results } = await sms.blacklistCheck(['995555111111', '995555222222']);
   * results.forEach(r => {
   *   if (r.invalid) console.log(`${r.input}: invalid number`);
   *   else console.log(`${r.number}: ${r.blocked ? 'blocked' : 'ok'}`);
   * });
   *
   * // Only opt-outs for a specific short code
   * await sms.blacklistCheck(['995555111111'], '91234');
   * ```
   */
  async blacklistCheck(
    numbers: string[],
    destinationAddr?: string
  ): Promise<BlacklistCheckResponse> {
    if (!Array.isArray(numbers) || numbers.length === 0) {
      throw new TypeError('numbers is required, it must be a non-empty array of strings');
    }
    if (numbers.length > BLACKLIST_MAX_CHECK) {
      throw new RangeError(
        `numbers must contain at most ${BLACKLIST_MAX_CHECK} items, got ${numbers.length}`
      );
    }
    // Array.from so holes in a sparse array are validated too (forEach skips them).
    Array.from(numbers).forEach((n, i) => {
      if (!n || typeof n !== 'string') {
        throw new TypeError(`numbers[${i}] is required, it must be a string`);
      }
    });
    if (destinationAddr !== undefined && typeof destinationAddr !== 'string') {
      throw new TypeError('destinationAddr must be a string');
    }

    const payload: Record<string, unknown> = { numbers };
    if (destinationAddr !== undefined) {
      payload.destinationAddr = destinationAddr;
    }

    const { data } = await this.makeRequest<BlacklistCheckResponse>(
      'public/blacklist/check',
      payload,
      'POST',
      { headers: this.blacklistHeaders() }
    );
    return data;
  }

  /**
   * Fetches one page of the blacklist sync feed
   *
   * Entries are ordered by `updatedAt`, then id. Without `updatedSince` only current
   * entries are returned; with it, entries changed at or after that time,
   * including removed ones (`deleted: true`). The bound is inclusive. Follow `nextCursor` until it is an empty string (or use
   * {@link blacklistListAll}); for the next incremental sync pass the last seen
   * `updatedAt` as `updatedSince`.
   *
   * Requires the API key to have the blacklist **read** permission (error 119 otherwise).
   * @param params - Optional filters
   * @param params.destinationAddr - `undefined` = all entries; a short code = only that
   *   short code; `''` (empty string) = only entries WITHOUT a short code
   * @param params.number - Phone number prefix
   * @param params.updatedSince - RFC 3339 timestamp, or an `updatedAt` value from this API
   * @param params.cursor - `nextCursor` from the previous page
   * @param params.limit - Page size, 1-500 (server default: 100)
   * @returns Promise resolving to a page of items and the next cursor
   * @throws {TypeError} If a parameter has the wrong type
   * @throws {RangeError} If limit is outside 1-500
   * @example
   * ```typescript
   * let cursor: string | undefined;
   * do {
   *   const page = await sms.blacklistList({ cursor, limit: 500 });
   *   page.items.forEach(item => console.log(item.number, item.deleted));
   *   cursor = page.nextCursor || undefined;
   * } while (cursor);
   *
   * // Only entries that have no short code
   * await sms.blacklistList({ destinationAddr: '' });
   * ```
   */
  async blacklistList(params: BlacklistListParams = {}): Promise<BlacklistListResponse> {
    if (params === null || typeof params !== 'object') {
      throw new TypeError('params must be an object');
    }
    const { destinationAddr, number, updatedSince, cursor, limit } = params;

    const query = new URLSearchParams();
    const stringParams: Array<[string, unknown]> = [
      ['destinationAddr', destinationAddr],
      ['number', number],
      ['updatedSince', updatedSince],
      ['cursor', cursor],
    ];
    for (const [name, value] of stringParams) {
      if (value === undefined) continue;
      if (typeof value !== 'string') {
        throw new TypeError(`${name} must be a string`);
      }
      // destinationAddr is tri-state: an empty string is sent on purpose
      // ("entries without a short code"); for the other params it means "not set".
      if (value === '' && name !== 'destinationAddr') continue;
      query.append(name, value);
    }
    if (limit !== undefined) {
      if (!Number.isInteger(limit) || limit < 1 || limit > BLACKLIST_MAX_LIST_LIMIT) {
        throw new RangeError(`limit must be an integer between 1 and ${BLACKLIST_MAX_LIST_LIMIT}`);
      }
      query.append('limit', String(limit));
    }

    const { data } = await this.makeRequest<BlacklistListResponse>(
      'public/blacklist',
      undefined,
      'GET',
      { headers: this.blacklistHeaders(), query }
    );
    return data;
  }

  /**
   * Iterates over every blacklist feed entry, following `nextCursor` page by page
   * until the server returns an empty cursor
   *
   * Takes the same filters as {@link blacklistList}; `cursor` is the starting point.
   * @param params - Optional filters (see blacklistList)
   * @returns Async iterator over all matching entries
   * @example
   * ```typescript
   * let lastUpdatedAt: string | undefined;
   * for await (const item of sms.blacklistListAll({ updatedSince: savedUpdatedAt })) {
   *   if (item.deleted) removeLocally(item.number, item.destinationAddr);
   *   else addLocally(item.number, item.destinationAddr);
   *   lastUpdatedAt = item.updatedAt;
   * }
   * // persist lastUpdatedAt for the next sync
   * ```
   */
  async *blacklistListAll(
    params: BlacklistListParams = {}
  ): AsyncGenerator<BlacklistListItem, void, undefined> {
    // Check before spreading: { ...123, cursor } is a valid object, so a scalar would
    // otherwise slip past blacklistList's own check and fetch the whole, unfiltered feed.
    if (params === null || typeof params !== 'object') {
      throw new TypeError('params must be an object');
    }
    let cursor = params.cursor;
    do {
      const page = await this.blacklistList({ ...params, cursor });
      for (const item of page.items ?? []) {
        yield item;
      }
      cursor = page.nextCursor || undefined;
    } while (cursor);
  }

  /**
   * Adds numbers to your organization's blacklist (opt-out list)
   *
   * Requires the API key to have the blacklist **write** permission (error 119 otherwise).
   * @param entries - Entries to add (1-1000). Omit `destinationAddr` for an opt-out
   *   that is not tied to a short code
   * @returns Promise resolving to one result per entry; status is `added`, `exists` or `invalid`
   * @throws {TypeError} If entries is not a non-empty array of { number, destinationAddr? }
   * @throws {RangeError} If more than 1000 entries are passed
   * @example
   * ```typescript
   * const { results } = await sms.blacklistAdd([
   *   { number: '995555111111' },
   *   { number: '995555222222', destinationAddr: '91234' },
   * ]);
   * results.forEach(r => console.log(r.input, r.status, r.error ?? ''));
   * ```
   */
  async blacklistAdd(entries: BlacklistEntryInput[]): Promise<BlacklistMutationResponse> {
    this.validateBlacklistEntries(entries, BLACKLIST_MAX_ADD);

    const { data } = await this.makeRequest<BlacklistMutationResponse>(
      'public/blacklist',
      { entries },
      'POST',
      { headers: this.blacklistHeaders() }
    );
    return data;
  }

  /**
   * Removes numbers from your organization's blacklist (opt-out list)
   *
   * **Warning:** removing a number lets advertising reach that person again. Only
   * remove numbers when the person has asked to receive messages again.
   *
   * Requires the API key to have the blacklist **delete** permission, which only a
   * GoSMS.ge admin can enable (error 119 otherwise). Limits: 100 entries per request
   * and 1000 removals per API key per day, Tbilisi time (error 117 when reached).
   * @param entries - Entries to remove (1-100)
   * @returns Promise resolving to one result per entry; status is `removed`, `not_found` or `invalid`
   * @throws {TypeError} If entries is not a non-empty array of { number, destinationAddr? }
   * @throws {RangeError} If more than 100 entries are passed
   * @example
   * ```typescript
   * const { results } = await sms.blacklistRemove([{ number: '995555111111' }]);
   * results.forEach(r => console.log(r.input, r.status));
   * ```
   */
  async blacklistRemove(entries: BlacklistEntryInput[]): Promise<BlacklistMutationResponse> {
    this.validateBlacklistEntries(entries, BLACKLIST_MAX_REMOVE);

    const { data } = await this.makeRequest<BlacklistMutationResponse>(
      'public/blacklist',
      { entries },
      'DELETE',
      { headers: this.blacklistHeaders() }
    );
    return data;
  }
};

export {
  SMS,
  SDK_VERSION,
  ISMS,
  BalanceResponse,
  BlacklistCheckResponse,
  BlacklistCheckResult,
  BlacklistEntryInput,
  BlacklistListItem,
  BlacklistListParams,
  BlacklistListResponse,
  BlacklistMutationResponse,
  BlacklistRowResult,
  BlacklistRowStatus,
  BulkSmsResult,
  SmsSendResponse,
  SendBulkSmsResponse,
  CheckStatusResponse,
  OtpSendResponse,
  OtpVerifyResponse,
  RateLimitInfo,
  SenderCreateResponse,
  SmsError,
  ErrorMessageCode,
  GoSmsErrorCode,
  MessageId,
};
