class CacheManager {
    constructor() {
        this.cache = new Map();
        this.ttlMap = new Map();
    }

    set(key, value, ttl = 3600000) { // TTL por defecto: 1 hora
        this.cache.set(key, value);

        if (ttl > 0) {
            this.ttlMap.set(key, Date.now() + ttl);

            // Limpiar automáticamente cuando expire
            setTimeout(() => {
                this.delete(key);
            }, ttl);
        }

        return true;
    }

    get(key) {
        if (!this.cache.has(key)) {
            return null;
        }

        // Verificar TTL
        if (this.ttlMap.has(key)) {
            const expiry = this.ttlMap.get(key);
            if (Date.now() > expiry) {
                this.delete(key);
                return null;
            }
        }

        return this.cache.get(key);
    }

    delete(key) {
        this.cache.delete(key);
        this.ttlMap.delete(key);
        return true;
    }

    clear() {
        this.cache.clear();
        this.ttlMap.clear();
        return true;
    }

    has(key) {
        if (!this.cache.has(key)) {
            return false;
        }

        // Verificar TTL
        if (this.ttlMap.has(key)) {
            const expiry = this.ttlMap.get(key);
            if (Date.now() > expiry) {
                this.delete(key);
                return false;
            }
        }

        return true;
    }

    size() {
        return this.cache.size;
    }

    keys() {
        // Limpiar claves expiradas antes de retornar
        const now = Date.now();
        for (const [key, expiry] of this.ttlMap) {
            if (now > expiry) {
                this.delete(key);
            }
        }

        return Array.from(this.cache.keys());
    }

    // Método para invalidar cache por patrón
    invalidatePattern(pattern) {
        const regex = new RegExp(pattern);
        const keysToDelete = [];

        for (const key of this.cache.keys()) {
            if (regex.test(key)) {
                keysToDelete.push(key);
            }
        }

        keysToDelete.forEach(key => this.delete(key));
        return keysToDelete.length;
    }
}

// Instancia singleton
const cache = new CacheManager();

// Middleware para cache HTTP
const cacheMiddleware = (ttl = 300000) => { // 5 minutos por defecto
    return (req, res, next) => {
        const key = `${req.method}:${req.originalUrl}`;
        const cached = cache.get(key);

        if (cached) {
            return res.json(cached);
        }

        // Interceptar res.json para cachear la respuesta
        const originalJson = res.json;
        res.json = function (data) {
            if (res.statusCode === 200 && data.success) {
                cache.set(key, data, ttl);
            }
            originalJson.call(this, data);
        };

        next();
    };
};

module.exports = {CacheManager, cache, cacheMiddleware};