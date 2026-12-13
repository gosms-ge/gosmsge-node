import {
  SMS,
  BlacklistCheckResponse,
  BlacklistListItem,
  BlacklistListResponse,
  BlacklistMutationResponse,
  GoSmsErrorCode,
  SmsError,
} from '../index';

// Mock global fetch - no real network calls
global.fetch = jest.fn();

function mockOkResponse(data: unknown): Partial<Response> {
  return { ok: true, json: async () => data, headers: new Headers() };
}

function mockErrorResponse(data: unknown, headers?: Headers): Partial<Response> {
  return { ok: false, status: 400, json: async () => data, headers: headers ?? new Headers() };
}

function listItem(number: string, overrides: Partial<BlacklistListItem> = {}): BlacklistListItem {
  return {
    number,
    destinationAddr: null,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    deleted: false,
    ...overrides,
  };
}

describe('Blacklist API', () => {
  const apiKey = 'test_api_key_123';
  const mockFetch = global.fetch as jest.MockedFunction<typeof fetch>;
  let sms: InstanceType<typeof SMS>;

  /** Returns [url, init] of the n-th fetch call */
  function call(n = 0): [string, RequestInit] {
    const [url, init] = mockFetch.mock.calls[n];
    return [url as string, init as RequestInit];
  }

  function headersOf(init: RequestInit): Record<string, string> {
    return init.headers as Record<string, string>;
  }

  /** Asserts the API key is only sent in the X-Api-Key header */
  function expectHeaderAuth(n = 0): void {
    const [url, init] = call(n);
    expect(headersOf(init)['X-Api-Key']).toBe(apiKey);
    expect(url).not.toContain('api_key');
    expect(url).not.toContain(apiKey);
    if (typeof init.body === 'string') {
      expect(init.body).not.toContain('api_key');
      expect(init.body).not.toContain(apiKey);
    }
  }

  beforeEach(() => {
    jest.clearAllMocks();
    sms = new SMS(apiKey);
  });

  describe('blacklistCheck()', () => {
    const response: BlacklistCheckResponse = {
      success: true,
      results: [
        { input: '555111111', number: '995555111111', blocked: true },
        { input: 'abc', blocked: false, invalid: true },
      ],
    };

    it('posts numbers with header auth and returns results', async () => {
      mockFetch.mockResolvedValueOnce(mockOkResponse(response) as Response);

      const result = await sms.blacklistCheck(['555111111', 'abc']);

      expect(result).toEqual(response);
      const [url, init] = call();
      expect(url).toBe('https://api.gosms.ge/api/public/blacklist/check');
      expect(init.method).toBe('POST');
      expect(headersOf(init)['Content-Type']).toBe('application/json');
      expect(JSON.parse(init.body as string)).toEqual({ numbers: ['555111111', 'abc'] });
      expectHeaderAuth();
    });

    it('sends destinationAddr when given', async () => {
      mockFetch.mockResolvedValueOnce(mockOkResponse(response) as Response);

      await sms.blacklistCheck(['555111111'], '91234');

      expect(JSON.parse(call()[1].body as string)).toEqual({
        numbers: ['555111111'],
        destinationAddr: '91234',
      });
    });

    it('rejects an empty or non-array numbers list', async () => {
      await expect(sms.blacklistCheck([])).rejects.toThrow(TypeError);
      await expect(sms.blacklistCheck('995555111111' as any)).rejects.toThrow(TypeError);
      await expect(sms.blacklistCheck(['995555111111', 5 as any])).rejects.toThrow(
        'numbers[1] is required'
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('enforces the 1000-number limit', async () => {
      mockFetch.mockResolvedValueOnce(mockOkResponse(response) as Response);
      const max = Array.from({ length: 1000 }, (_, i) => `99555500${i}`);
      await expect(sms.blacklistCheck(max)).resolves.toEqual(response);

      await expect(sms.blacklistCheck([...max, '995555999999'])).rejects.toThrow(RangeError);
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('rejects a non-string destinationAddr', async () => {
      await expect(sms.blacklistCheck(['995555111111'], 91234 as any)).rejects.toThrow(
        'destinationAddr must be a string'
      );
    });
  });

  describe('blacklistList()', () => {
    const page: BlacklistListResponse = {
      success: true,
      items: [listItem('995555111111')],
      nextCursor: '',
    };

    it('sends a GET without body or query by default', async () => {
      mockFetch.mockResolvedValueOnce(mockOkResponse(page) as Response);

      const result = await sms.blacklistList();

      expect(result).toEqual(page);
      const [url, init] = call();
      expect(url).toBe('https://api.gosms.ge/api/public/blacklist');
      expect(init.method).toBe('GET');
      expect(init.body).toBeUndefined();
      expectHeaderAuth();
    });

    it('omits destinationAddr when undefined (all entries)', async () => {
      mockFetch.mockResolvedValueOnce(mockOkResponse(page) as Response);

      await sms.blacklistList({ destinationAddr: undefined, limit: 50 });

      const url = new URL(call()[0]);
      expect(url.searchParams.has('destinationAddr')).toBe(false);
      expect(url.searchParams.get('limit')).toBe('50');
    });

    it('sends an empty destinationAddr when "" (entries without a short code)', async () => {
      mockFetch.mockResolvedValueOnce(mockOkResponse(page) as Response);

      await sms.blacklistList({ destinationAddr: '' });

      const [rawUrl] = call();
      expect(rawUrl).toBe('https://api.gosms.ge/api/public/blacklist?destinationAddr=');
      const url = new URL(rawUrl);
      expect(url.searchParams.has('destinationAddr')).toBe(true);
      expect(url.searchParams.get('destinationAddr')).toBe('');
    });

    it('sends all filters as query parameters', async () => {
      mockFetch.mockResolvedValueOnce(mockOkResponse(page) as Response);

      await sms.blacklistList({
        destinationAddr: '91234',
        number: '995555',
        updatedSince: '2026-12-01T10:00:00+04:00',
        cursor: 'abc',
        limit: 500,
      });

      const url = new URL(call()[0]);
      expect(Object.fromEntries(url.searchParams)).toEqual({
        destinationAddr: '91234',
        number: '995555',
        updatedSince: '2026-12-01T10:00:00+04:00',
        cursor: 'abc',
        limit: '500',
      });
      expectHeaderAuth();
    });

    it('skips empty strings for filters other than destinationAddr', async () => {
      mockFetch.mockResolvedValueOnce(mockOkResponse(page) as Response);

      await sms.blacklistList({ number: '', cursor: '', updatedSince: '' });

      expect(call()[0]).toBe('https://api.gosms.ge/api/public/blacklist');
    });

    it.each([0, 501, 1.5, -1, NaN])('rejects limit %p', async limit => {
      await expect(sms.blacklistList({ limit })).rejects.toThrow(RangeError);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('accepts the limit bounds 1 and 500', async () => {
      mockFetch.mockResolvedValue(mockOkResponse(page) as Response);
      await sms.blacklistList({ limit: 1 });
      await sms.blacklistList({ limit: 500 });
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('rejects non-string filters and non-object params', async () => {
      await expect(sms.blacklistList({ cursor: 1 as any })).rejects.toThrow(
        'cursor must be a string'
      );
      await expect(sms.blacklistList(null as any)).rejects.toThrow('params must be an object');
    });
  });

  describe('sparse arrays', () => {
    it('rejects holes before sending a request', async () => {
      // forEach skips holes, so these used to pass validation and send [null].
      await expect(sms.blacklistCheck(new Array(1))).rejects.toThrow('numbers[0] is required');
      const numbers = ['995555111111'];
      numbers[2] = '995555222222'; // hole at index 1
      await expect(sms.blacklistCheck(numbers)).rejects.toThrow('numbers[1] is required');
      await expect(sms.blacklistAdd(new Array(1))).rejects.toThrow('entries[0] must be an object');
      await expect(sms.blacklistRemove(new Array(2))).rejects.toThrow(
        'entries[0] must be an object'
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('blacklistListAll()', () => {
    it('rejects non-object params without fetching the unfiltered feed', async () => {
      // Spreading a scalar ({ ...123, cursor }) yields an object, which used to slip past
      // blacklistList's own check and request every entry.
      for (const bad of [123, 'x', true, null]) {
        await expect(sms.blacklistListAll(bad as any).next()).rejects.toThrow(
          'params must be an object'
        );
      }
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('follows nextCursor until it is empty', async () => {
      mockFetch
        .mockResolvedValueOnce(
          mockOkResponse({
            success: true,
            items: [listItem('995555000001'), listItem('995555000002')],
            nextCursor: 'c1',
          }) as Response
        )
        .mockResolvedValueOnce(
          mockOkResponse({
            success: true,
            items: [listItem('995555000003', { deleted: true })],
            nextCursor: 'c2',
          }) as Response
        )
        .mockResolvedValueOnce(
          mockOkResponse({ success: true, items: [], nextCursor: '' }) as Response
        );

      const numbers: string[] = [];
      for await (const item of sms.blacklistListAll({ destinationAddr: '', limit: 2 })) {
        numbers.push(item.number);
      }

      expect(numbers).toEqual(['995555000001', '995555000002', '995555000003']);
      expect(mockFetch).toHaveBeenCalledTimes(3);

      const urls = mockFetch.mock.calls.map(c => new URL(c[0] as string));
      expect(urls[0].searchParams.has('cursor')).toBe(false);
      expect(urls[1].searchParams.get('cursor')).toBe('c1');
      expect(urls[2].searchParams.get('cursor')).toBe('c2');
      // filters are kept on every page, including the tri-state empty destinationAddr
      urls.forEach(u => {
        expect(u.searchParams.get('destinationAddr')).toBe('');
        expect(u.searchParams.get('limit')).toBe('2');
      });
      [0, 1, 2].forEach(expectHeaderAuth);
    });

    it('stops after a single page when nextCursor is empty and tolerates null items', async () => {
      mockFetch.mockResolvedValueOnce(
        mockOkResponse({ success: true, items: null, nextCursor: '' }) as Response
      );

      const items: BlacklistListItem[] = [];
      for await (const item of sms.blacklistListAll()) items.push(item);

      expect(items).toEqual([]);
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('starts from the given cursor', async () => {
      mockFetch.mockResolvedValueOnce(
        mockOkResponse({ success: true, items: [], nextCursor: '' }) as Response
      );

      for await (const _item of sms.blacklistListAll({ cursor: 'start' })) {
        // no items
      }

      expect(new URL(call()[0]).searchParams.get('cursor')).toBe('start');
    });

    it('propagates API errors from a later page', async () => {
      const error: SmsError = { errorCode: 103, message: 'invalid cursor' };
      mockFetch
        .mockResolvedValueOnce(
          mockOkResponse({
            success: true,
            items: [listItem('995555000001')],
            nextCursor: 'c1',
          }) as Response
        )
        .mockResolvedValueOnce(mockErrorResponse(error) as Response);

      const seen: string[] = [];
      await expect(
        (async (): Promise<void> => {
          for await (const item of sms.blacklistListAll()) seen.push(item.number);
        })()
      ).rejects.toEqual(error);
      expect(seen).toEqual(['995555000001']);
    });
  });

  describe('blacklistAdd()', () => {
    const response: BlacklistMutationResponse = {
      success: true,
      results: [
        { input: '995555111111', number: '995555111111', status: 'added' },
        {
          input: '995555222222',
          number: '995555222222',
          destinationAddr: '91234',
          status: 'exists',
        },
      ],
    };

    it('posts entries with header auth', async () => {
      mockFetch.mockResolvedValueOnce(mockOkResponse(response) as Response);
      const entries = [
        { number: '995555111111' },
        { number: '995555222222', destinationAddr: '91234' },
      ];

      const result = await sms.blacklistAdd(entries);

      expect(result).toEqual(response);
      const [url, init] = call();
      expect(url).toBe('https://api.gosms.ge/api/public/blacklist');
      expect(init.method).toBe('POST');
      expect(JSON.parse(init.body as string)).toEqual({ entries });
      expectHeaderAuth();
    });

    it('enforces the 1000-entry limit', async () => {
      const entries = Array.from({ length: 1001 }, (_, i) => ({ number: `99555500${i}` }));
      await expect(sms.blacklistAdd(entries)).rejects.toThrow(RangeError);

      mockFetch.mockResolvedValueOnce(mockOkResponse(response) as Response);
      await expect(sms.blacklistAdd(entries.slice(0, 1000))).resolves.toEqual(response);
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('validates entries', async () => {
      await expect(sms.blacklistAdd([])).rejects.toThrow('entries is required');
      await expect(sms.blacklistAdd(['995555111111'] as any)).rejects.toThrow(
        'entries[0] must be an object'
      );
      await expect(sms.blacklistAdd([{ number: '' }])).rejects.toThrow(
        'entries[0].number is required'
      );
      await expect(
        sms.blacklistAdd([{ number: '995555111111' }, { number: '1', destinationAddr: 5 as any }])
      ).rejects.toThrow('entries[1].destinationAddr must be a string');
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('passes through a 119 permission error', async () => {
      const error: SmsError = {
        errorCode: 119,
        message: 'API key lacks the blacklist write permission',
      };
      mockFetch.mockResolvedValueOnce(mockErrorResponse(error) as Response);

      await expect(sms.blacklistAdd([{ number: '995555111111' }])).rejects.toEqual(error);
      expect(error.errorCode).toBe(GoSmsErrorCode.BLACKLIST_PERMISSION_DENIED);
    });
  });

  describe('blacklistRemove()', () => {
    const response: BlacklistMutationResponse = {
      success: true,
      results: [
        { input: '995555111111', number: '995555111111', status: 'removed' },
        { input: '995555333333', number: '995555333333', status: 'not_found' },
      ],
    };

    it('sends a DELETE with a JSON body and header auth', async () => {
      mockFetch.mockResolvedValueOnce(mockOkResponse(response) as Response);
      const entries = [{ number: '995555111111' }, { number: '995555333333' }];

      const result = await sms.blacklistRemove(entries);

      expect(result).toEqual(response);
      const [url, init] = call();
      expect(url).toBe('https://api.gosms.ge/api/public/blacklist');
      expect(init.method).toBe('DELETE');
      expect(typeof init.body).toBe('string');
      expect(JSON.parse(init.body as string)).toEqual({ entries });
      expect(headersOf(init)['Content-Type']).toBe('application/json');
      expectHeaderAuth();
    });

    it('enforces the 100-entry limit', async () => {
      const entries = Array.from({ length: 101 }, (_, i) => ({ number: `99555500${i}` }));
      await expect(sms.blacklistRemove(entries)).rejects.toThrow(RangeError);

      mockFetch.mockResolvedValueOnce(mockOkResponse(response) as Response);
      await expect(sms.blacklistRemove(entries.slice(0, 100))).resolves.toEqual(response);
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('passes through a 117 daily-limit error', async () => {
      const error: SmsError = {
        errorCode: 117,
        message: 'Daily blacklist delete limit reached for this API key',
      };
      mockFetch.mockResolvedValueOnce(mockErrorResponse(error) as Response);

      await expect(sms.blacklistRemove([{ number: '995555111111' }])).rejects.toEqual(error);
    });

    it('passes through a 118 error with retryAfter from the header', async () => {
      mockFetch.mockResolvedValueOnce(
        mockErrorResponse(
          { errorCode: 118, message: 'Too many requests' },
          new Headers({ 'Retry-After': '5' })
        ) as Response
      );

      await expect(sms.blacklistRemove([{ number: '995555111111' }])).rejects.toEqual({
        errorCode: GoSmsErrorCode.TEMPORARILY_UNAVAILABLE,
        message: 'Too many requests',
        retryAfter: 5,
      });
    });
  });

  describe('error codes', () => {
    it('exposes the blacklist error codes', () => {
      expect(GoSmsErrorCode.INVALID_NO_SMS_NUMBER).toBe(113);
      expect(GoSmsErrorCode.BLACKLIST_DELETE_LIMIT_REACHED).toBe(117);
      expect(GoSmsErrorCode.TEMPORARILY_UNAVAILABLE).toBe(118);
      expect(GoSmsErrorCode.BLACKLIST_PERMISSION_DENIED).toBe(119);
    });
  });

  describe('existing endpoints are unchanged', () => {
    it('still sends api_key in the body and no X-Api-Key header', async () => {
      mockFetch.mockResolvedValueOnce(mockOkResponse({ success: true, balance: 1 }) as Response);

      await sms.balance();

      const [url, init] = call();
      expect(url).toBe('https://api.gosms.ge/api/sms-balance');
      expect(headersOf(init)['X-Api-Key']).toBeUndefined();
      expect(headersOf(init)['Content-Type']).toBe('application/json');
      expect(JSON.parse(init.body as string)).toEqual({ api_key: apiKey });
    });
  });
});
