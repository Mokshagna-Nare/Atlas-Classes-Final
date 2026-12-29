import { afterEach, describe, expect, it, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const urls = vi.hoisted(() => vi.fn());
vi.mock('../fileModel', () => ({ filesApi: { urls } }));
import type { FileItem } from '../fileModel';
import { crc32, makeZip, planZip, safeName } from '../zip';

const item = (id: string, name: string, extra: Partial<FileItem> = {}): FileItem => ({
  id, kind: 'file', name, parent_id: null, owner_id: 'me', mime_type: null, size_bytes: 5, description: '', color: null, team_access: null,
  trashed_at: null, trashed_by: null, created_at: '2026-01-02T03:04:06Z', updated_at: '2026-01-02T03:04:06Z', role: 'owner', in_trash: false, ...extra,
});
const folder = (id: string, name: string) => item(id, name, { kind: 'folder', size_bytes: 0 });
const link = async (ids: string[]) => Object.fromEntries(ids.map(id => [id, `https://files.test/${id}`]));

afterEach(() => { vi.unstubAllGlobals(); urls.mockReset(); });

describe('planZip', () => {
  it('numbers files that share a name, ignoring case', () => {
    const plan = planZip([item('a', 'Notes.pdf'), item('b', 'notes.pdf'), item('c', 'README'), item('d', 'README')], new Map());
    expect(plan.files.map(f => f.path)).toEqual(['Notes.pdf', 'notes (2).pdf', 'README', 'README (2)']);
  });
  it('keeps folder structure and adds nothing twice', () => {
    const inner = item('f', 'x.txt');
    const kids = new Map([['A', [folder('B', 'Inner'), item('g', 'y.txt')]], ['B', [inner]]]);
    const plan = planZip([inner, folder('A', 'Outer')], kids);
    expect(plan.files.map(f => f.path).sort()).toEqual(['Outer/Inner/x.txt', 'Outer/y.txt']);
    expect(plan.folders.map(f => f.path)).toEqual(['Outer/', 'Outer/Inner/']);
    expect(plan.bytes).toBe(10);
  });
  it('never lets a name escape its folder', () => {
    expect(safeName('../../etc')).toBe('.._.._etc');
    expect(safeName('..')).toBe('Untitled');
    expect(safeName('a:b?.pdf')).toBe('a_b_.pdf');
  });
});

describe('makeZip', () => {
  it('matches the standard CRC-32 check value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  it('makes a ZIP that unzip accepts, with the same bytes back', async () => {
    urls.mockImplementation(link);
    const big = new Uint8Array(3_000_000).map((_, i) => (i * 31) % 251);
    const contents: Record<string, Uint8Array> = { a: big, b: new Uint8Array(0), c: new TextEncoder().encode('नमस्ते') };
    vi.stubGlobal('fetch', async (url: string) => new Response(new Blob([contents[url.split('/').pop()!] as any]).stream()));
    const plan = planZip([item('a', 'big.bin'), item('b', 'empty.txt'), folder('F', 'भौतिकी'), folder('E', 'Empty')], new Map([['F', [item('c', 'Ω notes.txt')]]]));
    const zip = await makeZip(plan, () => {}, new AbortController().signal);
    const dir = mkdtempSync(join(tmpdir(), 'zip-'));
    try {
      writeFileSync(join(dir, 't.zip'), new Uint8Array(await zip.arrayBuffer()));
      execFileSync('unzip', ['-tq', join(dir, 't.zip')]);
      execFileSync('python3', ['-I', '-c', 'import zipfile,sys; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])', join(dir, 't.zip'), join(dir, 'out')]);
      expect(Buffer.compare(readFileSync(join(dir, 'out', 'big.bin')), Buffer.from(big))).toBe(0);
      expect(readFileSync(join(dir, 'out', 'empty.txt')).length).toBe(0);
      expect(readFileSync(join(dir, 'out', 'भौतिकी', 'Ω notes.txt'), 'utf8')).toBe('नमस्ते');
      expect(readdirSync(join(dir, 'out', 'Empty'))).toEqual([]);
    } finally { rmSync(dir, { recursive: true }); }
  });

  it('tries a failed file again with a fresh link', async () => {
    urls.mockImplementation(link);
    let calls = 0;
    vi.stubGlobal('fetch', async () => (++calls === 1 ? new Response('no', { status: 400 }) : new Response('hello')));
    const seen: number[] = [];
    await makeZip(planZip([item('a', 'a.txt')], new Map()), n => seen.push(n), new AbortController().signal);
    expect(calls).toBe(2);
    expect(seen.at(-1)).toBe(5);
    expect(urls.mock.calls).toEqual([[['a'], true], [['a']]]); // noted in the history once
  });

  it('fails, naming the file, instead of leaving it out', async () => {
    urls.mockImplementation(link);
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('fetch', async (u: string) => (u.endsWith('b') ? new Response('', { status: 404 }) : new Response('hello')));
    await expect(makeZip(planZip([item('a', 'a.txt'), item('b', 'lost.pdf')], new Map()), () => {}, new AbortController().signal))
      .rejects.toMatchObject({ friendly: expect.stringContaining('"lost.pdf"') });
  });

  it('stops when cancelled', async () => {
    urls.mockImplementation(link);
    const c = new AbortController();
    vi.stubGlobal('fetch', (_: string, o: RequestInit) => new Promise((_r, rej) => o.signal!.addEventListener('abort', () => rej(o.signal!.reason))));
    const job = makeZip(planZip([item('a', 'a.txt')], new Map()), () => {}, c.signal);
    setTimeout(() => c.abort(), 20);
    await expect(job).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('asks for links in groups the server accepts', async () => {
    urls.mockImplementation(link);
    vi.stubGlobal('fetch', async () => new Response('hello'));
    await makeZip(planZip(Array.from({ length: 230 }, (_, i) => item(`i${i}`, `${i}.txt`)), new Map()), () => {}, new AbortController().signal);
    expect(urls.mock.calls.map(c => c[0].length)).toEqual([50, 50, 50, 50, 30]);
  });
});
