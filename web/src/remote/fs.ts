// File operations on the connected phone (Files panel). Each call is one
// request over the session socket; the relay routes the reply back by id.
// Reads and writes are chunked so a large file never becomes one huge message.

import { create } from 'zustand';
import type { FsOp, FsResponse, FsSource } from '@proto/flow';
import { relay } from './session';

/** longer than the agent's own 30 s wait for an app, so its clearer error arrives first */
const TIMEOUT_MS = 40_000;
/** the agent caps one read at 1 MB */
const READ_CHUNK = 1024 * 1024;
/** upload chunk: base64 of it must stay under the relay's 1 MB message limit */
const WRITE_CHUNK = 512 * 1024;

interface Place {
  cwd: string;
  home: string;
}

/** Which source the panel shows and where it is in each, kept across closing and reopening it. */
export const useFiles = create<{ src: FsSource; places: Record<FsSource, Place> }>()(() => ({
  src: 'storage',
  places: { storage: { cwd: '', home: '' }, app: { cwd: '', home: '' } },
}));

export function setPlace(src: FsSource, place: Partial<Place>): void {
  useFiles.setState((s) => ({ places: { ...s.places, [src]: { ...s.places[src], ...place } } }));
}

interface Pending {
  resolve(r: FsResponse): void;
  reject(e: Error): void;
  timer: number;
}
const pending = new Map<number, Pending>();
let seq = 0;

relay.setFsHandler({
  message(res) {
    const p = pending.get(res.id);
    if (!p) return;
    pending.delete(res.id);
    clearTimeout(p.timer);
    if (res.ok) p.resolve(res);
    else p.reject(new Error(res.error || 'Failed'));
  },
  closed() {
    for (const p of pending.values()) {
      clearTimeout(p.timer);
      p.reject(new Error('Disconnected'));
    }
    pending.clear();
  },
});

export function fsCall(op: FsOp, src: FsSource = 'storage'): Promise<FsResponse> {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    if (!relay.isOpen()) return reject(new Error('Not connected'));
    const timer = window.setTimeout(() => {
      pending.delete(id);
      reject(new Error('The phone did not answer. Is Remote Agent up to date?'));
    }, TIMEOUT_MS);
    pending.set(id, { resolve, reject, timer });
    relay.send({ t: 'fs', id, ...(src === 'app' ? { src } : {}), ...op });
  });
}

export async function readFile(src: FsSource, path: string, onProgress?: (done: number, total: number) => void): Promise<Blob> {
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let offset = 0;
  for (;;) {
    const r = await fsCall({ op: 'read', path, offset, len: READ_CHUNK }, src);
    const bytes = b64ToBytes(r.data ?? '');
    parts.push(bytes);
    offset += bytes.length;
    onProgress?.(offset, r.size ?? offset);
    if (r.eof || !bytes.length) break;
  }
  return new Blob(parts);
}

export async function writeFile(src: FsSource, path: string, file: Blob, onProgress?: (done: number, total: number) => void): Promise<void> {
  let offset = 0;
  // do…while: an empty file still gets one write, which creates it.
  do {
    const chunk = new Uint8Array(await file.slice(offset, offset + WRITE_CHUNK).arrayBuffer());
    await fsCall({ op: 'write', path, offset, data: bytesToB64(chunk) }, src);
    offset += chunk.length;
    onProgress?.(offset, file.size);
  } while (offset < file.size);
}

export const joinPath = (dir: string, name: string): string => (dir.endsWith('/') ? dir + name : `${dir}/${name}`);
export const parentPath = (path: string): string => path.replace(/\/[^/]+\/?$/, '') || '/';

export function b64ToBytes(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function bytesToB64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

const MIME: Record<string, string> = {
  json: 'application/json', txt: 'text/plain', log: 'text/plain', csv: 'text/plain', md: 'text/plain',
  xml: 'application/xml', html: 'text/html', htm: 'text/html', svg: 'image/svg+xml',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp',
  pdf: 'application/pdf', mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg',
};

/** Content type from the extension, so the body viewer picks the right view. */
export const mimeOf = (name: string): string | undefined => MIME[name.split('.').pop()?.toLowerCase() ?? ''];
