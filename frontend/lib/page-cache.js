const PAGE_CACHE = new Map();

export function getPageCache(key) {
  return PAGE_CACHE.get(key) ?? null;
}

export function setPageCache(key, value) {
  PAGE_CACHE.set(key, value);
}

