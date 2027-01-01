// A small zip reader and writer, so a backup is one ordinary file that any computer can open.
const T = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
const crc = (b: Uint8Array) => { let c = ~0; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0 }
const head = (size: number, f: (v: DataView<ArrayBuffer>) => void) => { const v = new DataView(new ArrayBuffer(size)); f(v); return v.buffer }

export async function zip(files: { name: string; body: Blob }[]): Promise<Blob> {
  const out: BlobPart[] = [], dir: BlobPart[] = [], now = new Date()
  const time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1, date = now.getFullYear() - 1980 << 9 | now.getMonth() + 1 << 5 | now.getDate()
  let at = 0, dirSize = 0
  for (const f of files) {
    const name = new TextEncoder().encode(f.name), sum = crc(new Uint8Array(await f.body.arrayBuffer())), size = f.body.size
    const common = (v: DataView, o: number) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 6, time, true); v.setUint16(o + 8, date, true); v.setUint32(o + 10, sum, true); v.setUint32(o + 14, size, true); v.setUint32(o + 18, size, true); v.setUint16(o + 22, name.length, true) }
    out.push(head(30, v => { v.setUint32(0, 0x04034b50, true); common(v, 4) }), name, f.body)
    dir.push(head(46, v => { v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); common(v, 6); v.setUint32(42, at, true) }), name)
    at += 30 + name.length + size; dirSize += 46 + name.length
  }
  if (at > 4e9 || files.length > 65000) throw new Error('too large')
  return new Blob([...out, ...dir, head(22, v => { v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, dirSize, true); v.setUint32(16, at, true) })], { type: 'application/zip' })
}

export async function unzip(file: Blob): Promise<Map<string, Blob>> {
  const view = async (a: number, b: number) => new DataView(await file.slice(a, b).arrayBuffer()), from = Math.max(0, file.size - 65557), end = await view(from, file.size)
  let e = end.byteLength - 22; while (e >= 0 && end.getUint32(e, true) !== 0x06054b50) e--
  if (e < 0) throw new Error('not a zip')
  const n = end.getUint16(e + 10, true), at = end.getUint32(e + 16, true), d = await view(at, at + end.getUint32(e + 12, true)), out = new Map<string, Blob>()
  for (let i = 0, p = 0; i < n; i++) {
    if (d.getUint32(p, true) !== 0x02014b50) throw new Error('damaged')
    const how = d.getUint16(p + 10, true), size = d.getUint32(p + 20, true), nl = d.getUint16(p + 28, true), local = d.getUint32(p + 42, true), name = new TextDecoder().decode(new Uint8Array(d.buffer, p + 46, nl))
    const h = await view(local, local + 30), a = local + 30 + h.getUint16(26, true) + h.getUint16(28, true), raw = file.slice(a, a + size)
    if (raw.size !== size) throw new Error('damaged')
    // Re-zipping by a computer compresses the files, so both kinds are read.
    const body = how === 8 ? await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() : raw
    if (crc(new Uint8Array(await body.arrayBuffer())) !== d.getUint32(p + 16, true)) throw new Error('damaged')
    out.set(name, body); p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true)
  }
  return out
}
