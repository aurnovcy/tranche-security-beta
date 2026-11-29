// In-memory stand-in for a Workers KV namespace, for local runs and tests. Data is lost on restart.
export class MemoryKV {
  constructor() {
    this.map = new Map();
  }
  async get(key, type) {
    const hit = this.map.get(key);
    if (!hit) return null;
    if (hit.expires && hit.expires <= Date.now()) {
      this.map.delete(key);
      return null;
    }
    return type === "json" ? JSON.parse(hit.value) : hit.value;
  }
  async put(key, value, opts = {}) {
    this.map.set(key, { value: String(value), expires: opts.expirationTtl ? Date.now() + opts.expirationTtl * 1000 : null });
  }
  async delete(key) {
    this.map.delete(key);
  }
}
