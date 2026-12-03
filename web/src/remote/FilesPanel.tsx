// Files panel under the phone screen, like Android Studio's Device Explorer:
// browse the phone's shared storage, or the private folder of an app in
// support mode (the app serves its own files through the agent), preview, download, upload (button or
// drag & drop), new folder, rename and delete. Double-click opens a folder or
// previews a file; Backspace goes up, Delete deletes.

import type { FsEntry, FsSource } from '@proto/flow';
import {
  ArrowUp, Download, File, Folder, FolderPlus, HardDrive, House, Pencil, RefreshCw, Trash2, Upload, X,
} from 'lucide-react';
import { type DragEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { BodyViewer } from '../body/BodyViewer';
import { useDrag } from '../hooks/useDrag';
import type { BodySource } from '../lib/body/analyze';
import { downloadBlob } from '../lib/clipboard';
import { bytesText, clamp } from '../lib/format';
import { useLayout } from '../store/layout';
import { bytesToB64, fsCall, joinPath, mimeOf, parentPath, readFile, setPlace, useFiles, writeFile } from './fs';
import { useSession } from './session';

/** Larger files are downloaded instead of previewed. */
const PREVIEW_MAX = 10 * 1024 * 1024;

interface Busy {
  label: string;
  done: number;
  total: number;
}

const errText = (e: unknown): string => (e instanceof Error ? e.message : String(e));
const fmtTime = (ms: number): string => (ms ? new Date(ms).toLocaleString('en-GB', { hour12: false }) : '');

export function FilesPanel() {
  const src = useFiles((s) => s.src);
  const { cwd, home } = useFiles((s) => s.places[s.src]);
  const [app, setApp] = useState<{ connected: boolean; name: string } | null>(null);
  const online = useSession((s) => s.connected);
  const setFilesSize = useLayout((s) => s.setFilesSize);
  const [entries, setEntries] = useState<FsEntry[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<Busy | null>(null);
  const [preview, setPreview] = useState<{ name: string; src: BodySource } | null>(null);
  const [pathInput, setPathInput] = useState(cwd);
  const [dragOver, setDragOver] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const open = async (path: string) => {
    setLoading(true);
    setError('');
    try {
      const r = await fsCall({ op: 'list', path }, src);
      setPlace(src, { cwd: r.path ?? path });
      setEntries(r.entries ?? []);
      setSelected(null);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  };
  const refresh = () => open(cwd || home);

  // On connect or source switch: find the home of the source (and, for the
  // storage, whether files access is on and whether an app is in support mode).
  useEffect(() => {
    if (!online) return;
    let cancelled = false;
    setEntries([]);
    setSelected(null);
    setPreview(null);
    setError('');
    fsCall({ op: 'roots' }, src)
      .then((r) => {
        if (cancelled) return;
        setPlace(src, { home: r.home ?? '' });
        if (src === 'storage') setApp(r.app ?? null);
        if (src === 'storage' && !r.access) {
          setError('Files access is off on the phone. Ask the user to open Remote Agent and tap "Turn on" next to Files.');
          return;
        }
        open(useFiles.getState().places[src].cwd || r.home || '/');
      })
      .catch((e) => !cancelled && setError(errText(e)));
    return () => { cancelled = true; };
  }, [online, src]);

  const switchTo = (next: FsSource) => useFiles.setState({ src: next });
  useEffect(() => setPathInput(cwd), [cwd]);

  // Run one long operation at a time with a progress line; refresh after changes.
  const run = async (label: string, fn: (progress: (done: number, total: number) => void) => Promise<void>, reload = true) => {
    setBusy({ label, done: 0, total: 0 });
    setError('');
    try {
      await fn((done, total) => setBusy({ label, done, total }));
      if (reload) await refresh();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(null);
    }
  };

  const sel = entries.find((e) => e.name === selected) ?? null;
  /** an app only serves its own folder, so Up stops at its home */
  const atTop = !cwd || cwd === '/' || (src === 'app' && cwd === home);

  const download = (e: FsEntry) => {
    if (e.dir) return setError('Only files can be downloaded.');
    run(`Downloading ${e.name}`, async (p) => downloadBlob(await readFile(src, joinPath(cwd, e.name), p), e.name), false);
  };

  const showPreview = (e: FsEntry) => {
    // A Hive box is binary; the app reads it through its own adapters and sends JSON.
    if (src === 'app' && e.name.endsWith('.hive')) {
      return run(`Opening ${e.name}`, async () => {
        const r = await fsCall({ op: 'hive', path: joinPath(cwd, e.name) }, src);
        setPreview({ name: `${e.name} (JSON)`, src: { raw: r.data ?? '', enc: 'base64', ctype: 'application/json' } });
      }, false);
    }
    if (e.size > PREVIEW_MAX) return download(e);
    run(`Opening ${e.name}`, async (p) => {
      const blob = await readFile(src, joinPath(cwd, e.name), p);
      const raw = bytesToB64(new Uint8Array(await blob.arrayBuffer()));
      setPreview({ name: e.name, src: { raw, enc: 'base64', ctype: mimeOf(e.name) } });
    }, false);
  };

  const activate = (e: FsEntry) => (e.dir ? open(joinPath(cwd, e.name)) : showPreview(e));

  const upload = (files: File[]) => {
    if (!files.length) return;
    const existing = files.filter((f) => entries.some((e) => e.name === f.name));
    if (existing.length && !confirm(`Replace ${existing.map((f) => f.name).join(', ')} on the phone?`)) return;
    run('Uploading', async () => {
      for (const f of files) {
        await writeFile(src, joinPath(cwd, f.name), f, (done, total) => setBusy({ label: `Uploading ${f.name}`, done, total }));
      }
    });
  };

  const newFolder = () => {
    const name = prompt('New folder name')?.trim();
    if (name) run(`Creating ${name}`, async () => { await fsCall({ op: 'mkdir', path: joinPath(cwd, name) }, src); });
  };

  const rename = (e: FsEntry) => {
    const to = prompt(`Rename ${e.name} to`, e.name)?.trim();
    if (to && to !== e.name) {
      run(`Renaming ${e.name}`, async () => { await fsCall({ op: 'rename', path: joinPath(cwd, e.name), to: joinPath(cwd, to) }, src); });
    }
  };

  const remove = (e: FsEntry) => {
    const what = e.dir ? `the folder ${e.name} and everything in it` : e.name;
    if (!confirm(`Delete ${what} from the phone? This cannot be undone.`)) return;
    run(`Deleting ${e.name}`, async () => {
      await fsCall({ op: 'delete', path: joinPath(cwd, e.name) }, src);
      if (preview?.name === e.name) setPreview(null);
    });
  };

  const onKey = (ev: KeyboardEvent) => {
    if ((ev.target as HTMLElement).tagName === 'INPUT') return;
    if (ev.key === 'Backspace' && !atTop) open(parentPath(cwd));
    else if (ev.key === 'Enter' && sel) activate(sel);
    else if (ev.key === 'Delete' && sel) remove(sel);
    else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      const i = entries.findIndex((e) => e.name === selected);
      const next = entries[clamp(i + (ev.key === 'ArrowDown' ? 1 : -1), 0, entries.length - 1)];
      if (next) setSelected(next.name);
    } else return;
    ev.preventDefault();
  };

  const onDrop = (ev: DragEvent) => {
    ev.preventDefault();
    setDragOver(false);
    upload(Array.from(ev.dataTransfer.files));
  };

  // Top edge resizes the panel (the phone screen shrinks to fit).
  const resize = useDrag({
    axis: 'row',
    onMove: (e) => {
      const viewer = panel.current?.parentElement;
      if (!viewer) return;
      const r = viewer.getBoundingClientRect();
      setFilesSize(clamp(r.bottom - e.clientY, 140, r.height - 160));
    },
  });

  const busy0 = busy !== null;
  const appLabel = app?.name ? `${app.name} data` : 'App data';
  const pct = busy && busy.total ? Math.round((busy.done / busy.total) * 100) : null;

  return (
    <div id="files" ref={panel} tabIndex={-1} onKeyDown={onKey}>
      <div id="filesResize" onPointerDown={resize.onPointerDown} />
      <div className="files-tools">
        <div className="seg small" role="tablist">
          <button type="button" className={src === 'storage' ? 'on' : ''} title="The phone's shared storage" onClick={() => switchTo('storage')}>
            <HardDrive size={13} /> Phone storage
          </button>
          <button
            type="button"
            className={src === 'app' ? 'on' : ''}
            title={app?.connected ? "The app's private folder (support mode is on)" : 'Needs support mode turned on in the app'}
            onClick={() => switchTo('app')}
          >
            <span className={`dot${app?.connected ? ' on' : ''}`} /> {appLabel}
          </button>
        </div>
        <button type="button" className="ibtn square ghost" title="Up (Backspace)" disabled={atTop} onClick={() => open(parentPath(cwd))}><ArrowUp size={15} /></button>
        <button type="button" className="ibtn square ghost" title="Home" disabled={!home} onClick={() => open(home)}><House size={15} /></button>
        <button type="button" className="ibtn square ghost" title="Refresh" disabled={!cwd} onClick={refresh}><RefreshCw size={14} className={loading ? 'spin' : ''} /></button>
        <form className="files-path" onSubmit={(e) => { e.preventDefault(); open(pathInput.trim() || '/'); }}>
          <input value={pathInput} spellCheck={false} onChange={(e) => setPathInput(e.target.value)} placeholder="/storage/emulated/0" />
        </form>
        <span className="sep" />
        <button type="button" className="ibtn ghost" title="Upload files here (or drop them on the list)" disabled={!cwd || busy0} onClick={() => fileInput.current?.click()}><Upload size={14} /> Upload</button>
        <button type="button" className="ibtn ghost" title="New folder" disabled={!cwd || busy0} onClick={newFolder}><FolderPlus size={14} /> New folder</button>
        <button type="button" className="ibtn square ghost" title="Download" disabled={!sel || sel.dir || busy0} onClick={() => sel && download(sel)}><Download size={14} /></button>
        <button type="button" className="ibtn square ghost" title="Rename" disabled={!sel || busy0} onClick={() => sel && rename(sel)}><Pencil size={14} /></button>
        <button type="button" className="ibtn square ghost danger" title="Delete (Del)" disabled={!sel || busy0} onClick={() => sel && remove(sel)}><Trash2 size={14} /></button>
        <input ref={fileInput} type="file" multiple hidden onChange={(e) => { upload(Array.from(e.target.files ?? [])); e.target.value = ''; }} />
      </div>

      <div className="files-body">
        <div
          className={`files-list${dragOver ? ' drop' : ''}`}
          onDragOver={(e) => { e.preventDefault(); if (cwd) setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
        >
          <table>
            <thead><tr><th>Name</th><th className="num">Size</th><th>Modified</th></tr></thead>
            <tbody>
              {entries.map((e) => (
                <tr
                  key={e.name}
                  className={e.name === selected ? 'sel' : ''}
                  onClick={() => setSelected(e.name)}
                  onDoubleClick={() => activate(e)}
                >
                  <td className="name">{e.dir ? <Folder size={14} className="dir" /> : <File size={14} />}<span>{e.name}</span></td>
                  <td className="num">{e.dir ? '' : bytesText(e.size || undefined)}</td>
                  <td className="time">{fmtTime(e.mtime)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!entries.length && !loading && !error && cwd && <div className="files-empty">Empty folder</div>}
          {error && <div className="files-error">{error}</div>}
        </div>

        {preview && (
          <div className="files-preview">
            <div className="files-preview-head">
              <span>{preview.name}</span>
              <button type="button" className="ibtn square ghost" title="Close preview" onClick={() => setPreview(null)}><X size={14} /></button>
            </div>
            <BodyViewer src={preview.src} title={preview.name} name={preview.name} />
          </div>
        )}
      </div>

      <div className="files-foot">
        {busy ? (
          <span className="busy">{busy.label}{pct !== null ? ` · ${pct}% (${bytesText(busy.done)} / ${bytesText(busy.total)})` : '…'}</span>
        ) : (
          <span>{entries.length} item{entries.length === 1 ? '' : 's'}{sel && !sel.dir ? ` · ${sel.name} · ${bytesText(sel.size || undefined)}` : ''}</span>
        )}
      </div>
    </div>
  );
}
