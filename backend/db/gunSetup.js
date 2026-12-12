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

// Helper to fetch node with a fallback timeout
function getGunData(nodePath, key) {
  return new Promise((resolve) => {
    let resolved = false;
    const timer = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        resolve(null);
      }
    }, 500); // reduced timeout

    gunInstance.get(nodePath).get(key).once((data) => {
      if (!resolved) {
        resolved = true;
        clearTimeout(timer);
        resolve(data || null);
      }
    });
  });
}

// Helper to fetch collection items with debounce for instant cold start
function getGunCollection(nodePath) {
  return new Promise((resolve) => {
    const items = {};
    let resolved = false;
    let debounceTimer;

    const finalize = () => {
      if (!resolved) {
        resolved = true;
        resolve(Object.values(items));
      }
    };

    const maxTimer = setTimeout(finalize, 2500); // hard max for cold local or peer reads

    gunInstance.get(nodePath).map().once((data, key) => {
      if (resolved) return;
      if (data && key && key !== '_') {
        const cleanData = { ...data };
        delete cleanData._;
        items[key] = cleanData;
        
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(finalize, 100); // debounce after last item
      }
    });

    debounceTimer = setTimeout(finalize, 350); // allow local storage and peer reads to arrive
  });
}

// Group totals need every linked record. A quiet period in a map stream can
// occur between records, so enumerate the collection node before reading them.
async function getGroupRecords(collection) {
  function read(node) {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Group data read timed out.')), 5000);
      node.once((data) => {
        clearTimeout(timeout);
        resolve(data);
      });
    });
  }

  const root = gunInstance.get(collection);
  const index = await read(root);
  const keys = Object.keys(index || {}).filter((key) => key !== '_' && index[key] != null);
  const records = await Promise.all(keys.map((key) => read(root.get(key))));
  if (records.some((record) => !record)) throw new Error('Group data changed during verification. Retry the check.');
  return records;
}

function closeGunServer() {
  return new Promise((resolve) => {
    if (!gunWebServer || !gunWebServer.listening) return resolve();
    gunWebServer.close(resolve);
  });
}

module.exports = { gun: gunInstance, getGunData, getGunCollection, getGroupRecords, closeGunServer };
