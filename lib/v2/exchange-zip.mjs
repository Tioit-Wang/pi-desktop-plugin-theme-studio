import { crc32, inflateRawSync } from 'node:zlib';

const MAX = 32 * 1024 * 1024;
const COUNT = 512;
export function safePath(name) {
  if (typeof name !== 'string' || name.length > 240 || name.split('/').some(part =>
    !part || /[\x00-\x1f\\:*?"<>|]|[ .]$/.test(part) || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(part))) {
    throw new Error(`不安全的包路径: ${name}`);
  }
  return name;
}

// The desktop installer accepts STORE only. No filesystem extraction on import.
export function writeZip(files) {
  const body = [], central = [];
  let offset = 0;
  if (!files.size || files.size > COUNT) throw new Error('ZIP 条目数量超限');
  for (const [path, value] of files) {
    const name = Buffer.from(safePath(path));
    const data = Buffer.from(value);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(0x800, 6);
    header.writeUInt16LE(33, 12);
    header.writeUInt32LE(crc32(data), 14);
    header.writeUInt32LE(data.length, 18);
    header.writeUInt32LE(data.length, 22);
    header.writeUInt16LE(name.length, 26);
    const row = Buffer.alloc(46);
    row.writeUInt32LE(0x02014b50);
    row.writeUInt16LE(20, 4);
    header.copy(row, 6, 4);
    row.writeUInt32LE(offset, 42);
    central.push(row, name);
    body.push(header, name, data);
    offset += header.length + name.length + data.length;
    if (offset > MAX) throw new Error('ZIP 体积超限');
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(files.size, 8);
  end.writeUInt16LE(files.size, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  if (offset + directory.length + end.length > MAX) throw new Error('ZIP 体积超限');
  return Buffer.concat([...body, directory, end]);
}

export function readZip(buf) {
  const fail = () => { throw new Error('ZIP 目录、大小或完整性校验失败'); };
  if (buf.length > MAX) fail();
  let end = buf.length - 22;
  for (; end >= Math.max(0, buf.length - 65557); end--) {
    if (buf.readUInt32LE(end) === 0x06054b50 && end + 22 + buf.readUInt16LE(end + 20) === buf.length) break;
  }
  if (end < Math.max(0, buf.length - 65557)) fail();
  const count = buf.readUInt16LE(end + 10);
  const start = buf.readUInt32LE(end + 16);
  if (!count || count > COUNT || buf.readUInt32LE(end + 4) || buf.readUInt16LE(end + 8) !== count ||
    start + buf.readUInt32LE(end + 12) !== end) fail();
  let cursor = start, total = 0;
  const files = new Map(), names = new Set(), ranges = [];
  for (let i = 0; i < count; i++) {
    const row = buf.subarray(cursor, end);
    if (row.length < 46 || row.readUInt32LE() !== 0x02014b50) fail();
    const flags = row.readUInt16LE(8), method = row.readUInt16LE(10);
    const size = row.readUInt32LE(24), packed = row.readUInt32LE(20);
    const length = row.readUInt16LE(28), offset = row.readUInt32LE(42);
    total += size;
    if (flags & ~0x80e || ![0, 8].includes(method) || total > MAX || row.readUInt16LE(34) ||
      (row.readUInt16LE(40) & 0xf000) === 0xa000) fail();
    cursor += 46 + length + row.readUInt16LE(30) + row.readUInt16LE(32);
    if (cursor > end || offset + 30 > start) fail();
    const raw = row.subarray(46, 46 + length);
    const path = new TextDecoder('utf-8', { fatal: true }).decode(raw);
    const key = safePath(path.replace(/\/$/, '')).normalize('NFC').toLowerCase();
    if (names.has(key)) throw new Error(`ZIP 路径冲突: ${path}`);
    names.add(key);
    const local = buf.subarray(offset, start);
    const data = offset + 30 + length + local.readUInt16LE(28);
    if (local.readUInt32LE() !== 0x04034b50 || local.readUInt16LE(6) !== flags || local.readUInt16LE(8) !== method ||
      local.readUInt16LE(26) !== length || !local.subarray(30, 30 + length).equals(raw) ||
      (!(flags & 8) && !local.subarray(14, 26).equals(row.subarray(16, 28))) || data + packed > start ||
      ranges.some(([a, b]) => offset < b && data + packed > a)) fail();
    ranges.push([offset, data + packed]);
    const bytes = buf.subarray(data, data + packed);
    const plain = method ? inflateRawSync(bytes, { maxOutputLength: size || 1 }) : bytes;
    if (plain.length !== size || crc32(plain) !== row.readUInt32LE(16)) fail();
    if (!path.endsWith('/')) files.set(path, plain);
  }
  if (cursor !== end) fail();
  return files;
}
