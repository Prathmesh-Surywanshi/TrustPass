const Gun = require('gun');
const http = require('http');

const GUN_PORT = process.env.GUN_PORT || 8765;
const GUN_PEERS = (process.env.GUN_PEERS || '').split(',').map((peer) => peer.trim()).filter(Boolean);
if (process.env.NODE_ENV === 'production' && GUN_PEERS.length === 0) {
  throw new Error('Configure GUN_PEERS with at least one peer URL in production.');
}
if (process.env.NODE_ENV === 'production' && GUN_PEERS.some((peer) => !peer.startsWith('https://'))) {
  throw new Error('Production GUN_PEERS must use HTTPS URLs.');
}
let gunInstance = null;

try {
  const server = http.createServer().listen(GUN_PORT, () => {
    console.log(`GunDB peer server running on port ${GUN_PORT}`);
  });
  gunInstance = Gun({ web: server, file: 'radata', peers: GUN_PEERS });
} catch (err) {
  console.log('Using in-memory GunDB fallback:', err.message);
  gunInstance = Gun({ file: 'radata' });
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
    }, 1500); // allow slower peer and cold-start reads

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

    const maxTimer = setTimeout(finalize, 1500); // hard max

    gunInstance.get(nodePath).map().once((data, key) => {
      if (resolved) return;
      if (data && key && key !== '_') {
        const cleanData = { ...data };
        delete cleanData._;
        items[key] = cleanData;
        
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(finalize, 50); // debounce 50ms after last item
      }
    });

    debounceTimer = setTimeout(finalize, 100); // initial wait for first item
  });
}

function putGunData(collection, key, value) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out writing ${collection}/${key} to GunDB.`)), 5000);
    gunInstance.get(collection).get(key).put(value, (ack) => {
      clearTimeout(timer);
      if (ack && ack.err) reject(new Error(ack.err));
      else resolve();
    });
  });
}

function putGunField(collection, key, field, value) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out writing ${collection}/${key}/${field} to GunDB.`)), 5000);
    gunInstance.get(collection).get(key).get(field).put(value, (ack) => {
      clearTimeout(timer);
      if (ack && ack.err) reject(new Error(ack.err));
      else resolve();
    });
  });
}

module.exports = { gun: gunInstance, getGunData, getGunCollection, putGunData, putGunField };
