const Gun = require('gun');
const http = require('http');
const path = require('path');
const fs = require('fs');

const GUN_PORT = Number(process.env.GUN_PORT || 8765);
const GUN_HOST = process.env.GUN_HOST || '127.0.0.1';
const GUN_AXE_ENABLED = process.env.GUN_AXE_ENABLED === 'true';
const GUN_DATA_PATH = process.env.GUN_DATA_PATH || path.join(__dirname, '..', 'data', 'radata');
fs.mkdirSync(path.dirname(GUN_DATA_PATH), { recursive: true });
let gunInstance = null;
let gunWebServer = null;

try {
  gunWebServer = http.createServer().listen(GUN_PORT, GUN_HOST, () => {
    console.log(`GunDB peer server running at ${GUN_HOST}:${GUN_PORT}`);
  });
  gunInstance = Gun({ web: gunWebServer, file: GUN_DATA_PATH, multicast: false, axe: GUN_AXE_ENABLED });
} catch (err) {
  console.log('Using in-memory GunDB fallback:', err.message);
  gunInstance = Gun({ file: GUN_DATA_PATH, multicast: false, axe: GUN_AXE_ENABLED });
}

function readNode(node) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Database read timed out.')), 5000);
    node.once((data) => {
      clearTimeout(timeout);
      resolve(data || null);
    });
  });
}

function getGunData(collection, key) {
  return readNode(gunInstance.get(collection).get(key));
}

// Enumerate saved links so delayed reads cannot silently truncate a history.
async function getGunCollection(collection) {
  const root = gunInstance.get(collection);
  const index = await readNode(root);
  const keys = Object.keys(index || {}).filter((key) => key !== '_' && index[key] != null);
  const records = await Promise.all(keys.map((key) => readNode(root.get(key))));
  if (records.some((record) => !record)) throw new Error('Collection changed while reading. Retry the request.');
  return records.map(({ _: metadata, ...record }) => record);
}

function closeGunServer() {
  return new Promise((resolve) => {
    if (!gunWebServer || !gunWebServer.listening) return resolve();
    gunWebServer.close(resolve);
  });
}

module.exports = { gun: gunInstance, getGunData, getGunCollection, closeGunServer };
