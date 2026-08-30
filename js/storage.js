/* localStorage 读写：图鉴 + 抽卡记录。浏览器与 Node 通用（UMD）。 */
(function (global) {
  'use strict';

  const KEYS = {
    collection: 'popmart-collection',
    records: 'popmart-records',
    schemaVersion: 'popmart-schema-version',
  };
  const SCHEMA_VERSION = '1';
  const RECORDS_CAP = 500;

  function readJSON(store, key, fallback) {
    const raw = store.getItem(key);
    if (!raw) return fallback;
    try {
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function createStorage(store) {
    store = store || global.localStorage;
    if (!store) throw new Error('localStorage 不可用，请注入 store');
    if (store.getItem(KEYS.schemaVersion) !== SCHEMA_VERSION) {
      store.setItem(KEYS.schemaVersion, SCHEMA_VERSION);
    }

    return {
      getCollection() {
        return readJSON(store, KEYS.collection, {});
      },
      addToCollection(seriesId, styleId) {
        const col = readJSON(store, KEYS.collection, {});
        const list = col[seriesId] || (col[seriesId] = []);
        if (!list.includes(styleId)) list.push(styleId);
        store.setItem(KEYS.collection, JSON.stringify(col));
      },
      getRecords() {
        return readJSON(store, KEYS.records, []);
      },
      addRecord(record) {
        const list = readJSON(store, KEYS.records, []);
        list.unshift(record);
        if (list.length > RECORDS_CAP) list.length = RECORDS_CAP;
        store.setItem(KEYS.records, JSON.stringify(list));
      },
      clearRecords() {
        store.setItem(KEYS.records, JSON.stringify([]));
      },
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createStorage, KEYS };
  } else {
    global.PopMartStorage = { createStorage };
  }
})(typeof window !== 'undefined' ? window : globalThis);
