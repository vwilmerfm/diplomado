class MetricsCollector {
    constructor() {
        this.metrics = {
            requests: 0,
            errors: 0,
            response_times: [],
            endpoints: {},
            users: new Set(),
            start_time: Date.now()
        };
    }

    recordRequest(req, res, responseTime) {
        this.metrics.requests++;
        this.metrics.response_times.push(responseTime);

        // Limpiar tiempos antiguos (mantener últimas 1000)
        if (this.metrics.response_times.length > 1000) {
            this.metrics.response_times = this.metrics.response_times.slice(-1000);
        }

        // Métricas por endpoint
        const endpoint = `${req.method} ${req.route?.path || req.path}`;
        if (!this.metrics.endpoints[endpoint]) {
            this.metrics.endpoints[endpoint] = {
                count: 0,
                avg_response_time: 0,
                errors: 0
            };
        }

        const endpointMetric = this.metrics.endpoints[endpoint];
        endpointMetric.count++;
        endpointMetric.avg_response_time =
            (endpointMetric.avg_response_time * (endpointMetric.count - 1) + responseTime) / endpointMetric.count;

        if (res.statusCode >= 400) {
            this.metrics.errors++;
            endpointMetric.errors++;
        }

        // Usuarios únicos
        if (req.user?.id) {
            this.metrics.users.add(req.user.id);
        }
    }

    getMetrics() {
        const now = Date.now();
        const uptime = now - this.metrics.start_time;

        return {
            uptime_ms: uptime,
            uptime_human: this.formatUptime(uptime),
            total_requests: this.metrics.requests,
            total_errors: this.metrics.errors,
            error_rate: this.metrics.requests > 0 ? (this.metrics.errors / this.metrics.requests * 100).toFixed(2) : 0,
            unique_users: this.metrics.users.size,
            avg_response_time: this.metrics.response_times.length > 0
                ? (this.metrics.response_times.reduce((a, b) => a + b, 0) / this.metrics.response_times.length).toFixed(2)
                : 0,
            requests_per_minute: this.metrics.requests > 0 ? (this.metrics.requests / (uptime / 60000)).toFixed(2) : 0,
            endpoints: this.metrics.endpoints,
            memory_usage: process.memoryUsage(),
            cpu_usage: process.cpuUsage()
        };
    }

    formatUptime(ms) {
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);

        if (days > 0) return `${days}d ${hours % 24}h ${minutes % 60}m`;
        if (hours > 0) return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
        if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
        return `${seconds}s`;
    }

    reset() {
        this.metrics = {
            requests: 0,
            errors: 0,
            response_times: [],
            endpoints: {},
            users: new Set(),
            start_time: Date.now()
        };
    }
}

// Middleware para recopilar métricas
const metricsCollector = new MetricsCollector();

const metricsMiddleware = (req, res, next) => {
    const start = Date.now();

    res.on('finish', () => {
        const responseTime = Date.now() - start;
        metricsCollector.recordRequest(req, res, responseTime);
    });

    next();
};

module.exports = {MetricsCollector, metricsCollector, metricsMiddleware};