/* Reads and writes .zip backups in small pieces, so large videos do not fill up memory. */
(() => {
  const table = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  async function crc(blob) {
    let c = 0xFFFFFFFF;
    for (let at = 0; at < blob.size; at += 4194304) for (const b of new Uint8Array(await blob.slice(at, at + 4194304).arrayBuffer())) c = table[(c ^ b) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  const bytes = list => { const v = new DataView(new ArrayBuffer(list.reduce((n, [s]) => n + s, 0))); let at = 0; for (const [s, x] of list) { s === 2 ? v.setUint16(at, x, true) : v.setUint32(at, x, true); at += s; } return v.buffer; };

  VWK.makeZip = async files => {
    const parts = [], dir = []; let at = 0, dirSize = 0;
    for (const { name, blob } of files) {
      const n = new TextEncoder().encode(name), meta = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, await crc(blob)], [4, blob.size], [4, blob.size], [2, n.length], [2, 0]];
      parts.push(bytes([[4, 0x04034b50], ...meta]), n, blob);
      dir.push(bytes([[4, 0x02014b50], [2, 20], ...meta, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]), n);
      at += 30 + n.length + blob.size; dirSize += 46 + n.length;
      if (at > 0xF0000000) throw new Error('Your photos and videos are too large for one backup file.');
    }
    return new Blob([...parts, ...dir, bytes([[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, dirSize], [4, at], [2, 0]])], { type: 'application/zip' });
  };

  /* Returns a map of file name to a function that gives its contents as a blob. */
  VWK.readZip = async file => {
    const bad = () => new Error('That backup file is damaged or incomplete.');
    const view = async (a, b) => new DataView(await file.slice(a, b).arrayBuffer());
    const start = Math.max(0, file.size - 65557), tail = await view(start, file.size);
    let e = tail.byteLength - 22; while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw bad();
    const count = tail.getUint16(e + 10, true), at = tail.getUint32(e + 16, true), d = await view(at, at + tail.getUint32(e + 12, true)), out = new Map();
    try {
      for (let i = 0, p = 0; i < count; i++) {
        if (d.getUint32(p, true) !== 0x02014b50) throw bad();
        const method = d.getUint16(p + 10, true), size = d.getUint32(p + 20, true), full = d.getUint32(p + 24, true), n = d.getUint16(p + 28, true), local = d.getUint32(p + 42, true);
        out.set(new TextDecoder().decode(new Uint8Array(d.buffer, p + 46, n)), async () => {
          const h = await view(local, local + 30), from = local + 30 + h.getUint16(26, true) + h.getUint16(28, true), raw = file.slice(from, from + size);
          if (raw.size !== size || (method !== 0 && method !== 8)) throw bad();
          const blob = method ? await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() : raw;
          if (blob.size !== full) throw bad();
          return blob;
        });
        p += 46 + n + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
      }
    } catch { throw bad(); }
    return out;
  };
})();
