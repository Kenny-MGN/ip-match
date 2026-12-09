import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deflateRawSync } from "node:zlib";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const packageJson = JSON.parse(await readFile(path.join(ROOT, "package.json"), "utf8"));
const VERSION = packageJson.version;
const targets = ["firefox", "chromium"];

if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(VERSION)) {
  throw new Error(`Invalid package version: ${VERSION}`);
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date = new Date()) {
  const year = Math.max(1980, date.getFullYear());
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  const day = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time, day };
}

async function listFiles(directory, prefix = "") {
  const entries = [];
  for (const item of await readdir(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, item.name);
    const relative = prefix ? `${prefix}/${item.name}` : item.name;
    if (item.isDirectory()) entries.push(...await listFiles(absolute, relative));
    else if (item.isFile()) entries.push({ absolute, relative });
  }
  return entries.sort((a, b) => a.relative.localeCompare(b.relative));
}

async function createZip(sourceDirectory, destination) {
  const files = await listFiles(sourceDirectory);
  const localRecords = [];
  const centralRecords = [];
  let offset = 0;
  const { time, day } = dosDateTime();

  for (const file of files) {
    const name = Buffer.from(file.relative.replaceAll("\\", "/"), "utf8");
    const raw = await readFile(file.absolute);
    const compressed = deflateRawSync(raw, { level: 9 });
    const crc = crc32(raw);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 filenames
    local.writeUInt16LE(8, 8); // Deflate
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(day, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    localRecords.push(local, name, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(day, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centralRecords.push(central, name);
    offset += local.length + name.length + compressed.length;
  }

  const centralDirectory = Buffer.concat(centralRecords);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  await writeFile(destination, Buffer.concat([...localRecords, centralDirectory, end]));
}

function manifestFiles(manifest) {
  const files = [];
  if (manifest.action?.default_popup) files.push(manifest.action.default_popup);
  for (const value of Object.values(manifest.action?.default_icon || {})) files.push(value);
  for (const value of Object.values(manifest.icons || {})) files.push(value);
  if (manifest.options_ui?.page) files.push(manifest.options_ui.page);
  for (const script of manifest.background?.scripts || []) files.push(script);
  if (manifest.background?.service_worker) files.push(manifest.background.service_worker);
  return files;
}

async function buildTarget(target) {
  const output = path.join(DIST, target);
  for (const name of await readdir(DIST)) {
    if (name.startsWith(`ip-match-${target}-`) && name.endsWith(".zip")) {
      await rm(path.join(DIST, name), { force: true });
    }
  }
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  await cp(path.join(ROOT, "src"), output, { recursive: true });

  const manifestPath = path.join(ROOT, "manifests", `${target}.json`);
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  manifest.version = VERSION;

  const missing = [];
  for (const relative of manifestFiles(manifest)) {
    try { await stat(path.join(output, relative)); }
    catch { missing.push(relative); }
  }
  if (missing.length) throw new Error(`${target} manifest references missing files: ${missing.join(", ")}`);

  const localePath = path.join(output, "_locales", manifest.default_locale, "messages.json");
  JSON.parse(await readFile(localePath, "utf8"));
  await writeFile(path.join(output, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);

  const archive = path.join(DIST, `ip-match-${target}-${VERSION}.zip`);
  await createZip(output, archive);
  console.log(`Built ${target}: ${path.relative(ROOT, output)}`);
  console.log(`Packaged: ${path.relative(ROOT, archive)}`);
}

const requested = process.argv[2] || "all";
if (requested !== "all" && !targets.includes(requested)) {
  throw new Error(`Unknown target "${requested}". Use firefox, chromium, or all.`);
}
if (requested === "all") {
  // Avoid stale archives from older local builds being attached to a release.
  await rm(DIST, { recursive: true, force: true });
} else {
  await rm(path.join(DIST, `ip-match-${requested}-${VERSION}.zip`), { force: true });
}
await mkdir(DIST, { recursive: true });
for (const target of requested === "all" ? targets : [requested]) {
  await buildTarget(target);
}
