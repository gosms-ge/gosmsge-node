export type MessageId = number | string;
export type ErrorMessageCode = number;
export type ActionType =
  | 'sendsms'
  | 'sendbulk'
  | 'otp/send'
  | 'otp/verify'
  | 'checksms'
  | 'sms-balance'
  | 'sender'
  | 'public/blacklist'
  | 'public/blacklist/check';

export const GoSmsErrorCode = {
  INVALID_API_KEY: 100,
  INVALID_SENDER: 101,
  INSUFFICIENT_BALANCE: 102,
  INVALID_PARAMETERS: 103,
  MESSAGE_NOT_FOUND: 104,
  INVALID_PHONE: 105,
  OTP_FAILED: 106,
  SENDER_EXISTS: 107,
  NOT_CONFIGURED: 108,
  TOO_MANY_REQUESTS: 109,
  ACCOUNT_LOCKED: 110,
  OTP_EXPIRED: 111,
  OTP_ALREADY_USED: 112,
  INVALID_NO_SMS_NUMBER: 113,
  BLACKLIST_DELETE_LIMIT_REACHED: 117,
  TEMPORARILY_UNAVAILABLE: 118,
  BLACKLIST_PERMISSION_DENIED: 119,
} as const;

export interface ISMS {
  send(
    phoneNumber: string,
    text: string,
    senderName: string,
    urgent?: boolean
  ): Promise<SmsSendResponse>;

  sendBulk(
    senderName: string,
    phoneNumbers: string[],
    text: string,
    urgent?: boolean,
    noSmsNumber?: string
  ): Promise<SendBulkSmsResponse>;

  sendOtp(phoneNumber: string): Promise<OtpSendResponse>;

  verifyOtp(phoneNumber: string, hash: string, code: string): Promise<OtpVerifyResponse>;

  status(messageId: string): Promise<CheckStatusResponse>;

  balance(): Promise<BalanceResponse>;

  createSender(name: string): Promise<SenderCreateResponse>;

  blacklistCheck(numbers: string[], destinationAddr?: string): Promise<BlacklistCheckResponse>;

  blacklistList(params?: BlacklistListParams): Promise<BlacklistListResponse>;

  blacklistListAll(
    params?: BlacklistListParams
  ): AsyncGenerator<BlacklistListItem, void, undefined>;

  blacklistAdd(entries: BlacklistEntryInput[]): Promise<BlacklistMutationResponse>;

  blacklistRemove(entries: BlacklistEntryInput[]): Promise<BlacklistMutationResponse>;
}

export interface SmsSendResponse extends SmsError {
  success: boolean;
  messageId: number;
  from: string;
  to: string;
  text: string;
  sendAt: string;
  balance: number;
  encode: string;
  segment: number;
  smsCharacters: number;
}

export interface SendBulkSmsResponse extends SmsError {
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

export interface BulkSmsResult {
  messageId: number;
  to: string;
  success: boolean;
  error?: string;
}

export interface CheckStatusResponse extends SmsError {
  success: boolean;
  messageId: number;
  from: string;
  to: string;
  text: string;
  encode: string;
  sendAt: string;
  segment: number;
  smsCharacters: number;
  status: string;
}

export interface BalanceResponse extends SmsError {
  success: boolean;
  balance: number;
}

export interface OtpSendResponse extends SmsError {
  success: boolean;
  hash: string;
  balance: number;
  to: string;
  sendAt: string;
  encode: string;
  segment: number;
  smsCharacters: number;
  rateLimitInfo?: RateLimitInfo;
}

export interface OtpVerifyResponse extends SmsError {
  success: boolean;
  verify: boolean;
  rateLimitInfo?: RateLimitInfo;
}

export interface SmsError {
  errorCode?: ErrorMessageCode;
  message?: string;
  retryAfter?: number;
}

export interface RateLimitInfo {
  limit?: number;
  remaining?: number;
  retryAfter?: number;
}

export interface SenderCreateResponse extends SmsError {
  success: boolean;
}

/** A number (and optional short code) to add to or remove from the blacklist */
export interface BlacklistEntryInput {
  /** Phone number */
  number: string;
  /** Short code the opt-out applies to; omit for an opt-out not tied to a short code */
  destinationAddr?: string;
}

export interface BlacklistCheckResult {
  /** The number exactly as sent */
  input: string;
  /** Normalized number; omitted when the input is invalid */
  number?: string;
  /** True when the number is blacklisted */
  blocked: boolean;
  /** True when the input is not a valid phone number (omitted when false) */
  invalid?: boolean;
}

export interface BlacklistCheckResponse extends SmsError {
  success: boolean;
  results: BlacklistCheckResult[];
}

export interface BlacklistListParams {
  /**
   * Short code filter (tri-state):
   * - `undefined` - all entries
   * - `'91234'` - only entries for that short code
   * - `''` (empty string) - only entries WITHOUT a short code
   */
  destinationAddr?: string;
  /** Phone number prefix */
  number?: string;
  /** RFC 3339 timestamp, or an `updatedAt` value returned by this API */
  updatedSince?: string;
  /** `nextCursor` from the previous page */
  cursor?: string;
  /** Page size, 1-500 (server default: 100) */
  limit?: number;
}

export interface BlacklistListItem {
  number: string;
  /** Short code, or null when the opt-out is not tied to one */
  destinationAddr: string | null;
  createdAt: string;
  updatedAt: string;
  /** True for entries that were removed from the blacklist */
  deleted: boolean;
}

export interface BlacklistListResponse extends SmsError {
  success: boolean;
  items: BlacklistListItem[];
  /** Cursor for the next page; an empty string means there are no more pages */
  nextCursor: string;
}

/** `added`/`exists` for blacklistAdd, `removed`/`not_found` for blacklistRemove, `invalid` for both */
export type BlacklistRowStatus = 'added' | 'exists' | 'removed' | 'not_found' | 'invalid';

export interface BlacklistRowResult {
  /** The number exactly as sent */
  input: string;
  /** Normalized number; omitted when the input is invalid */
  number?: string;
  destinationAddr?: string;
  status: BlacklistRowStatus;
  /** Reason when status is `invalid` */
  error?: string;
}

export interface BlacklistMutationResponse extends SmsError {
  success: boolean;
  results: BlacklistRowResult[];
}
