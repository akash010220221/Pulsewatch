import http from 'node:http';
import net from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { checkUrl } from '../src/services/urlChecker.js';

let server;
let base;
let port;
let hits;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const routes = {
  '/ok': (res) => res.end('ok'),
  '/missing': (res) => res.writeHead(404).end(),
  '/broken': (res) => res.writeHead(500).end(),
  '/not-modified': (res) => res.writeHead(304).end(),
  '/redirect': (res) => res.writeHead(302, { Location: '/ok' }).end(),
  '/redirect-to-broken': (res) => res.writeHead(301, { Location: '/broken' }).end(),
  '/redirect-to-file': (res) => res.writeHead(302, { Location: 'file:///etc/passwd' }).end(),
  '/redirect-to-blocked-ip': (res) =>
    res.writeHead(302, { Location: `http://127.0.0.2:${port}/ok` }).end(),
  '/redirect-to-blocked-name': (res) =>
    res.writeHead(302, { Location: `http://internal.test:${port}/ok` }).end(),
  '/silent': () => {},
  '/endless-body': (res) => res.writeHead(200).write('start'),
  '/disconnect': (res) => res.destroy(),
  '/slow-redirect': async (res) => {
    await wait(150);
    res.writeHead(302, { Location: '/slow' }).end();
  },
  '/slow': async (res) => {
    await wait(150);
    res.end();
  },
};

beforeAll(async () => {
  server = http.createServer((req, res) => {
    hits.push(req.url);
    const hop = req.url.match(/^\/hops\/(\d+)$/)?.[1];
    if (hop === undefined) return routes[req.url](res);
    if (hop === '0') return res.end();
    res.writeHead(302, { Location: `/hops/${hop - 1}` }).end();
  });
  await new Promise((resolve) => server.listen(0, '0.0.0.0', resolve));
  port = server.address().port;
  base = `http://127.0.0.1:${port}`;
});

beforeEach(() => {
  hits = [];
});

afterAll(() => {
  server.closeAllConnections();
  return new Promise((resolve) => server.close(resolve));
});

// Treats the test server as public. Everything else stays blocked.
const isAllowed = (address) => address === '127.0.0.1';
const check = (path, options) => checkUrl(base + path, { isAllowed, ...options });

// Stands in for DNS: every name resolves to the given addresses.
const resolveTo = (...addresses) => (hostname, options, callback) =>
  callback(null, addresses.map((address) => ({ address, family: address.includes(':') ? 6 : 4 })));

const failure = (error) => ({ ok: false, statusCode: null, responseTimeMs: null, error });

describe('results', () => {
  it.each([
    ['/ok', 200],
    ['/not-modified', 304],
    ['/redirect', 200],
    ['/hops/5', 200],
    ['/endless-body', 200],
  ])('%s is up', async (path, statusCode) => {
    expect(await check(path)).toEqual({
      ok: true,
      statusCode,
      responseTimeMs: expect.any(Number),
      error: null,
    });
  });

  it.each([
    ['/missing', 404],
    ['/broken', 500],
    ['/redirect-to-broken', 500],
  ])('%s is down', async (path, statusCode) => {
    expect(await check(path)).toMatchObject({
      ok: false,
      statusCode,
      error: `HTTP ${statusCode}`,
    });
  });

  it.each([
    ['/disconnect', 'Connection closed unexpectedly'],
    ['/hops/6', 'More than 5 redirects'],
    ['/redirect-to-file', 'Redirected to an unsupported URL'],
  ])('%s fails with "%s"', async (path, error) => {
    expect(await check(path)).toEqual(failure(error));
  });

  it('fails instead of hanging when a server answers with a protocol upgrade', async () => {
    const upgrader = net.createServer((socket) => {
      socket.on('error', () => {});
      socket.once('data', () =>
        socket.write('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: x\r\n\r\n'),
      );
    });
    await new Promise((resolve) => upgrader.listen(0, '127.0.0.1', resolve));
    try {
      const url = `http://127.0.0.1:${upgrader.address().port}`;
      const result = await Promise.race([checkUrl(url, { isAllowed, timeoutMs: 300 }), wait(1500)]);
      expect(result).toEqual(failure('Connection closed unexpectedly'));
    } finally {
      upgrader.close();
    }
  });

  it('reports connection, DNS and TLS failures', async () => {
    expect(await checkUrl('http://127.0.0.1:1', { isAllowed })).toEqual(
      failure('Connection refused'),
    );
    const lookup = (hostname, options, callback) =>
      callback(Object.assign(new Error(), { code: 'ENOTFOUND' }));
    expect(await checkUrl('http://nowhere.test', { lookup })).toEqual(
      failure('Domain name not found'),
    );
    const tls = await checkUrl(`https://127.0.0.1:${port}/ok`, { isAllowed });
    expect(tls).toMatchObject({ ok: false, error: expect.stringContaining('Request failed') });
  });
});

describe('time limit', () => {
  it('stops waiting for a server that never answers', async () => {
    expect(await check('/silent', { timeoutMs: 100 })).toEqual(
      failure('No response within 0.1 seconds'),
    );
  });

  it('covers the whole redirect chain, not each request', async () => {
    const result = await check('/slow-redirect', { timeoutMs: 250 });
    expect(result.error).toMatch(/No response within/);
  });

  it('covers a DNS lookup that never finishes', async () => {
    const result = await checkUrl('http://stuck.test', { lookup: () => {}, timeoutMs: 100 });
    expect(result.error).toMatch(/No response within/);
  });

  it('returns null when cancelled, before or during the check', async () => {
    expect(await check('/ok', { signal: AbortSignal.abort() })).toBeNull();
    const controller = new AbortController();
    const pending = check('/silent', { signal: controller.signal });
    setTimeout(() => controller.abort(), 50);
    expect(await pending).toBeNull();
  });
});

describe('private addresses', () => {
  const blocked = failure('Private or reserved address blocked');

  it.each(['127.0.0.1', '[::1]', '[::ffff:127.0.0.1]', '0.0.0.0'])(
    'blocks http://%s by default',
    async (host) => {
      expect(await checkUrl(`http://${host}:${port}/ok`)).toEqual(blocked);
      expect(hits).toEqual([]);
    },
  );

  it.each([
    ['loopback', ['127.0.0.1']],
    ['private', ['10.0.0.1']],
    ['link-local', ['169.254.169.254']],
    ['mapped IPv6', ['::ffff:127.0.0.1']],
    ['mixed public and private', ['8.8.8.8', '127.0.0.1']],
  ])('blocks a domain that resolves to a %s address', async (_, addresses) => {
    const lookup = resolveTo(...addresses);
    expect(await checkUrl(`http://site.test:${port}/ok`, { lookup })).toEqual(blocked);
    expect(hits).toEqual([]);
  });

  it('blocks a redirect to a blocked IP address', async () => {
    expect(await check('/redirect-to-blocked-ip')).toEqual(blocked);
    expect(hits).toEqual(['/redirect-to-blocked-ip']);
  });

  it('blocks a redirect to a domain that resolves to a blocked address', async () => {
    const lookup = resolveTo('127.0.0.2');
    expect(await check('/redirect-to-blocked-name', { lookup })).toEqual(blocked);
    expect(hits).toEqual(['/redirect-to-blocked-name']);
  });

  it('connects to the address that was checked', async () => {
    const lookup = resolveTo('127.0.0.1');
    const result = await checkUrl(`http://site.test:${port}/ok`, { lookup, isAllowed });
    expect(result.ok).toBe(true);
  });
});
