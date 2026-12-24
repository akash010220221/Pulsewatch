import ipaddr from 'ipaddr.js';

const GLOBAL_IPV6 = ipaddr.parseCIDR('2000::/3');

// True only for addresses on the public internet. Private, loopback, link-local
// and other reserved ranges are false, including IPv4 written as IPv6.
export function isPublicAddress(address) {
  if (!ipaddr.isValid(address)) return false;
  const ip = ipaddr.process(address);
  if (ip.range() !== 'unicast') return false;
  return ip.kind() === 'ipv4' || ip.match(GLOBAL_IPV6);
}

// Returns the IP address in a URL's hostname, or null if it is a domain name.
export function literalAddress(hostname) {
  const address = hostname.replace(/^\[|\]$/g, '');
  return ipaddr.isValid(address) ? address : null;
}
