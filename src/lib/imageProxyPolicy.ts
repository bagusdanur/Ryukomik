// Shared by URL selection in the browser and the server proxy route.
const EXACT_IMAGE_HOSTS = new Set([
  'pic.desu.xxx', 'doujin.desu.xxx', 'doujindesu.tv', 'doujindesu.com',
  'sektedoujin.com', 'sektedoujin.cc', 'kiryuu.org', 'kiryuu.to',
  // Verified image responses from current reader URLs on 2026-10-03.
  'cdn.komikindo.info', 'cdnasu.xyz', 'cdn.uqni.net', 'cdnkomikindo.xyz',
  'wibulep.xyz', 'cdnime.xyz', 'cdn.doujindesu.dev', 'cdnfgo.xyz',
]);
const IMAGE_HOST_FAMILIES = [
  'desu.pics', 'desu.photos', 'desu.xxx', 'doujindesu.tv', 'doujindesu.com',
  'sektedoujin.com', 'sektedoujin.cc', 'kiryuu.org', 'kiryuu.to', 'kiryuu.io', 'kiryuu.id', 'yuucdn.com',
  'komiku.to', 'mangaku.top', 'komikstation.org', 'klikcdn.com', 'rosyscans.com', 'rosyscans.id', 'rosyscans.online',
  // Sekte memecah gambar per shard: cdn.uqni.net, cdn-2.uqni.net, dst.
  'uqni.net',
];
const SEKTE_CDN_HOSTS = new Set([
  'cdn.komikindo.info', 'cdnasu.xyz', 'cdn.uqni.net', 'cdnkomikindo.xyz',
  'wibulep.xyz', 'cdnime.xyz', 'cdnfgo.xyz',
]);

export function isHostnameOrSubdomain(host: string, domain: string) {
  return host === domain || host.endsWith(`.${domain}`);
}

export function isAllowedImageHostname(value: string) {
  const host = value.toLowerCase().replace(/\.$/, '');
  return EXACT_IMAGE_HOSTS.has(host) || IMAGE_HOST_FAMILIES.some(domain => isHostnameOrSubdomain(host, domain));
}

export function parseProxyImageUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      isAllowedImageHostname(url.hostname) ? url : null;
  } catch {
    return null;
  }
}

export function getImageProxyReferer(url: URL) {
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  // v7.kiryuu.to / cdn.kiryuu.io: paling stabil TANPA Referer (kiryuu.to 403 jika ada Referer).
  if (
    isHostnameOrSubdomain(host, 'kiryuu.org') ||
    isHostnameOrSubdomain(host, 'kiryuu.to') ||
    isHostnameOrSubdomain(host, 'kiryuu.io') ||
    isHostnameOrSubdomain(host, 'kiryuu.id')
  ) return '';
  if (isHostnameOrSubdomain(host, 'yuucdn.com')) return 'https://kiryuu.org/';
  if (isHostnameOrSubdomain(host, 'komiku.to') || isHostnameOrSubdomain(host, 'mangaku.top')) return 'https://komiku.to/';
  if (isHostnameOrSubdomain(host, 'komikstation.org') || isHostnameOrSubdomain(host, 'klikcdn.com')) return 'https://komikstation.org/';
  if (isHostnameOrSubdomain(host, 'rosyscans.com') || isHostnameOrSubdomain(host, 'rosyscans.id') || isHostnameOrSubdomain(host, 'rosyscans.online')) return 'https://rosyscans.com/';
  if (host === 'sektedoujin.cc' || isHostnameOrSubdomain(host, 'sektedoujin.com') ||
      SEKTE_CDN_HOSTS.has(host) || isHostnameOrSubdomain(host, 'uqni.net')) return 'https://sektedoujin.cc/';
  if (host === 'pic.desu.xxx' || host === 'doujin.desu.xxx' || host === 'cdn.doujindesu.dev' ||
      ['desu.pics', 'desu.photos', 'desu.xxx', 'doujindesu.tv', 'doujindesu.com'].some(domain => isHostnameOrSubdomain(host, domain))) return 'https://doujin.desu.xxx/';
  return url.origin;
}

export function resolveProxyImageUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    // Upgrade known legacy HTTP image links; transport always remains HTTPS.
    if (url.protocol === 'http:' && !url.port && !url.username && !url.password && isAllowedImageHostname(url.hostname)) url.protocol = 'https:';
    return parseProxyImageUrl(url.href);
  } catch {
    return null;
  }
}
