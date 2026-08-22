const Gun = require('gun');
const http = require('http');

const GUN_PORT = process.env.GUN_PORT || 8765;
let gunInstance = null;

try {
  const server = http.createServer().listen(GUN_PORT, () => {
    console.log(`GunDB peer server running on port ${GUN_PORT}`);
  });
  gunInstance = Gun({ web: server, file: 'radata' });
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
    }, 1500);

    gunInstance.get(nodePath).get(key).once((data) => {
      if (!resolved) {
        resolved = true;
        clearTimeout(timer);
        resolve(data || null);
      }
    });
  });
}

// Helper to fetch collection items
function getGunCollection(nodePath) {
  return new Promise((resolve) => {
    const items = {};
    let resolved = false;

    const timer = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        resolve(Object.values(items));
      }
    }, 1500);

    gunInstance.get(nodePath).map().once((data, key) => {
      if (data && key && key !== '_') {
        // Strip gun meta property `_`
        const cleanData = { ...data };
        delete cleanData._;
        items[key] = cleanData;
      }
    });
  });
}

module.exports = { gun: gunInstance, getGunData, getGunCollection };
