import { readFileSync } from 'fs';
import { join } from 'path';
import { SMS, SDK_VERSION } from '../index';
import { buildUserAgent } from '../lib/user-agent';

// Mock global fetch - no real network calls
global.fetch = jest.fn();

const packageVersion = (
  JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf8')) as { version: string }
).version;

describe('User-Agent', () => {
  const mockFetch = global.fetch as jest.MockedFunction<typeof fetch>;
  const expectedUserAgent = `gosmsge-node/${packageVersion} node/${process.versions.node}`;

  function userAgentOfCall(n = 0): string | undefined {
    const init = mockFetch.mock.calls[n][1] as RequestInit;
    return (init.headers as Record<string, string>)['User-Agent'];
  }

  beforeEach(() => {
    jest.clearAllMocks();
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, balance: 1, results: [] }),
      headers: new Headers(),
    } as Response);
  });

  it('SDK_VERSION matches package.json', () => {
    expect(SDK_VERSION).toBe(packageVersion);
  });

  it('is sent on an existing endpoint (balance)', async () => {
    await new SMS('key').balance();

    expect(userAgentOfCall()).toBe(expectedUserAgent);
    expect(userAgentOfCall()).toMatch(/^gosmsge-node\/\d+\.\d+\.\d+\S* node\/\d+\.\d+\.\d+$/);
  });

  it('is sent on a blacklist endpoint alongside X-Api-Key', async () => {
    await new SMS('key').blacklistCheck(['995555111111']);

    const headers = mockFetch.mock.calls[0][1]?.headers as Record<string, string>;
    expect(headers['User-Agent']).toBe(expectedUserAgent);
    expect(headers['X-Api-Key']).toBe('key');
  });

  describe('buildUserAgent()', () => {
    it('reports node', () => {
      expect(buildUserAgent({ process: { versions: { node: '22.1.0' } } })).toBe(
        `gosmsge-node/${packageVersion} node/22.1.0`
      );
    });

    it('reports bun (which also sets versions.node)', () => {
      expect(buildUserAgent({ process: { versions: { node: '22.6.0', bun: '1.1.30' } } })).toBe(
        `gosmsge-node/${packageVersion} bun/1.1.30`
      );
    });

    it('reports deno', () => {
      expect(
        buildUserAgent({
          process: { versions: { node: '20.11.1' } },
          Deno: { version: { deno: '2.0.0' } },
        })
      ).toBe(`gosmsge-node/${packageVersion} deno/2.0.0`);
    });

    it('omits the runtime part when it cannot be detected', () => {
      expect(buildUserAgent({})).toBe(`gosmsge-node/${packageVersion}`);
    });

    it('is not set in a browser', () => {
      expect(buildUserAgent({ window: {}, document: {} })).toBeUndefined();
    });
  });
});
