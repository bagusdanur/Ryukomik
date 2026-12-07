import { lookup } from 'node:dns/promises';
import { request as httpsRequest } from 'node:https';
import { isIP } from 'node:net';
import { getImageProxyReferer, parseProxyImageUrl } from './imageProxyPolicy';

export class ImageProxyBlockedError extends Error {}
const MAX_BYTES = 12 * 1024 * 1024;
const REDIRECT_CODES = new Set([301, 302, 303, 307, 308]);

// Sebagian CDN (mis. cdn.uqni.net) mengirim gambar dengan
// Content-Type: application/octet-stream. Menolak berdasarkan header saja
// membuat gambar valid berubah jadi 502. Jadi isi byte-nya yang diperiksa:
// hanya format raster yang lolos, dan Content-Type dikoreksi dari hasil itu
// supaya SVG/HTML tidak pernah bisa disajikan dari origin kita.
export function sniffRasterType(body: Buffer): string {
  if (body.length < 12) return '';
  if (body[0] === 0xff && body[1] === 0xd8 && body[2] === 0xff) return 'image/jpeg';
  if (body.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (body.subarray(0, 4).toString('ascii') === 'GIF8') return 'image/gif';
  if (body.subarray(0, 4).toString('ascii') === 'RIFF' && body.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  const ftyp = body.subarray(4, 12).toString('ascii');
  if (ftyp.includes('ftypavif') || ftyp.includes('ftypavis')) return 'image/avif';
  return '';
}

export function isPublicImageAddress(address: string) {
  if (isIP(address) === 4) {
    const [a,b,c] = address.split('.').map(Number);
    return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)))) ||
      (a === 100 && b >= 64 && b <= 127) || (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
      (a === 203 && b === 0 && c === 113));
  }
  if (isIP(address) === 6) {
    const first = parseInt(address.split(':')[0],16);
    return first >= 0x2000 && first <= 0x3fff && !/^2001:0?db8:/i.test(address);
  }
  return false;
}

export async function fetchProxyImage(input: URL, deadline = Date.now() + 15000, redirects = 0): Promise<{ status: number; headers: Record<string,string>; body: Buffer }> {
  const url = parseProxyImageUrl(input.href);
  if (!url) throw new ImageProxyBlockedError('Image host is not allowed');
  let timer: ReturnType<typeof setTimeout>;
  const addresses = await Promise.race([
    lookup(url.hostname, {all: true}),
    new Promise<never>((_,reject) => { timer = setTimeout(() => reject(new Error('Image DNS timeout')), Math.max(1,deadline-Date.now())); }),
  ]).finally(() => clearTimeout(timer));
  const address = addresses.find(value => value.family === 4 && isPublicImageAddress(value.address)) || addresses.find(value => isPublicImageAddress(value.address));
  if (!address) throw new ImageProxyBlockedError('Image address is not public');
  if (Date.now() >= deadline) throw new Error('Image fetch timeout');
  const response = await new Promise<{status: number; headers: Record<string,string>; body: Buffer}>((resolve,reject) => {
    const req = httpsRequest({
      hostname: address.address, family: address.family, servername: url.hostname,
      port: 443, path: `${url.pathname}${url.search}`, method: 'GET',
      rejectUnauthorized: process.env.IMAGE_PROXY_STRICT_TLS === '1',
      headers: (() => {
        // Referer kosong = jangan kirim header sama sekali (kiryuu 403 bila ada).
        const base: Record<string, string> = { Host: url.host, 'User-Agent': 'Mozilla/5.0', Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8', 'Accept-Encoding': 'identity' };
        const referer = getImageProxyReferer(url);
        if (referer) base.Referer = referer;
        return base;
      })(),
    }, res => {
      const status = res.statusCode || 502;
      const headers = Object.fromEntries(Object.entries(res.headers).map(([k,v]) => [k,Array.isArray(v) ? v.join(',') : String(v ?? '')]));
      if (REDIRECT_CODES.has(status) || status < 200 || status >= 300) {
        res.destroy(); resolve({status,headers,body: Buffer.alloc(0)}); return;
      }
      if (Number(headers['content-length'] || 0) > MAX_BYTES) {
        res.destroy(); reject(new Error('Image too large')); return;
      }
      let size = 0;
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => {
        size += chunk.length;
        if (size > MAX_BYTES) { req.destroy(new Error('Image too large')); return; }
        chunks.push(chunk);
      });
      res.on('end', () => {
        const body = Buffer.concat(chunks);
        const declared = (headers['content-type'] || '').toLowerCase();
        if (/^image\/(jpeg|jpg|png|webp|gif|avif)\b/.test(declared)) {
          resolve({status, headers, body});
          return;
        }
        const sniffed = sniffRasterType(body);
        if (sniffed) {
          resolve({status, headers: {...headers, 'content-type': sniffed}, body});
          return;
        }
        reject(new Error('Origin response is not an image'));
      });
      res.on('aborted', () => reject(new Error('Incomplete image response from origin')));
      res.on('error', reject);
    });
    const timeout = setTimeout(() => req.destroy(new Error('Image fetch timeout')), Math.max(1,deadline-Date.now()));
    req.on('close', () => clearTimeout(timeout));
    req.on('error', reject);
    req.end();
  });
  if (REDIRECT_CODES.has(response.status)) {
    if (redirects >= 3 || !response.headers.location) throw new Error('Image redirect limit exceeded');
    return fetchProxyImage(new URL(response.headers.location,url), deadline, redirects+1);
  }
  return response;
}
