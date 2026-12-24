import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import { env } from '../config/env.js';
import { isPublicAddress, literalAddress } from '../utils/ipAddress.js';

const MAX_REDIRECTS = 5;
const REDIRECT_CODES = [301, 302, 303, 307, 308];

const ERROR_MESSAGES = {
  ENOTFOUND: 'Domain name not found',
  EAI_AGAIN: 'Domain name lookup failed',
  ECONNREFUSED: 'Connection refused',
  ECONNRESET: 'Connection closed unexpectedly',
  EHOSTUNREACH: 'Host unreachable',
  ENETUNREACH: 'Network unreachable',
  ETIMEDOUT: 'Connection timed out',
  CERT_HAS_EXPIRED: 'TLS certificate has expired',
  ERR_TLS_CERT_ALTNAME_INVALID: 'TLS certificate does not match the domain',
};

// An error whose message can be shown to the user as it is.
class CheckError extends Error {}

const blocked = () => new CheckError('Private or reserved address blocked');
const allowAddress = env.allowPrivateAddresses ? () => true : isPublicAddress;

// Node connects to the addresses returned here, so the address that was checked
// is always the one used, even if DNS changes its answer.
function guardLookup(lookup, isAllowed) {
  return (hostname, options, callback) => {
    lookup(hostname, { ...options, all: true }, (err, addresses) => {
      if (err) return callback(err);
      if (!addresses.every(({ address }) => isAllowed(address))) return callback(blocked());
      if (options.all) return callback(null, addresses);
      callback(null, addresses[0].address, addresses[0].family);
    });
  };
}

function request(url, { lookup, isAllowed, signal }) {
  return new Promise((resolve, reject) => {
    // Node does not call lookup when the hostname is already an IP address.
    const address = literalAddress(url.hostname);
    if (address && !isAllowed(address)) throw blocked();

    const client = url.protocol === 'https:' ? https : http;
    const req = client.get(
      url,
      { agent: false, lookup, signal, headers: { 'User-Agent': 'PulseWatch/1.0', Accept: '*/*' } },
      (res) => {
        resolve({ statusCode: res.statusCode, location: res.headers.location });
        // Only the status matters, so the body is not downloaded.
        res.on('error', () => {});
        res.destroy();
      },
    );
    req.on('error', reject);
    // Some replies, such as a protocol upgrade, close the request with no response
    // and no error. Without this the check would never end and block all later runs.
    req.on('close', () => reject(new CheckError(ERROR_MESSAGES.ECONNRESET)));
  });
}

async function followRedirects(startUrl, options) {
  let url = new URL(startUrl);
  for (let redirects = 0; ; redirects++) {
    const { statusCode, location } = await request(url, options);
    if (!REDIRECT_CODES.includes(statusCode) || !location) return statusCode;
    if (redirects === MAX_REDIRECTS) throw new CheckError(`More than ${MAX_REDIRECTS} redirects`);

    url = URL.parse(location, url);
    if (!url || !['http:', 'https:'].includes(url.protocol)) {
      throw new CheckError('Redirected to an unsupported URL');
    }
  }
}

function describeError(err) {
  if (err instanceof CheckError) return err.message;
  return ERROR_MESSAGES[err.code] ?? `Request failed (${err.code ?? 'unknown error'})`;
}

// Returns { ok, statusCode, responseTimeMs, error }, or null if `signal` cancelled the check.
// One time limit covers the whole check, including redirects.
export async function checkUrl(
  url,
  { signal, timeoutMs = 10_000, lookup = dns.lookup, isAllowed = allowAddress } = {},
) {
  if (signal?.aborted) return null;

  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const startedAt = performance.now();
  try {
    const statusCode = await followRedirects(url, {
      lookup: guardLookup(lookup, isAllowed),
      isAllowed,
      signal: controller.signal,
    });
    const ok = statusCode >= 200 && statusCode < 400;
    return {
      ok,
      statusCode,
      responseTimeMs: Math.round(performance.now() - startedAt),
      error: ok ? null : `HTTP ${statusCode}`,
    };
  } catch (err) {
    if (signal?.aborted) return null;
    const error = timedOut ? `No response within ${timeoutMs / 1000} seconds` : describeError(err);
    return { ok: false, statusCode: null, responseTimeMs: null, error };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}
