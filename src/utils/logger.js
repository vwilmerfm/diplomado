const winston = require('winston');
const path = require('path');
const fs = require('fs');

// Crear directorio de logs si no existe
const logsDir = path.join(__dirname, '../../logs');
if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, {recursive: true});
}

// Configurar formatos personalizados
const logFormat = winston.format.combine(
    winston.format.timestamp({
        format: 'YYYY-MM-DD HH:mm:ss'
    }),
    winston.format.errors({stack: true}),
    winston.format.printf(({level, message, timestamp, stack, ...meta}) => {
        let log = `${timestamp} [${level.toUpperCase()}]: ${message}`;

        // Agregar stack trace si existe
        if (stack) {
            log += `\nStack: ${stack}`;
        }

        // Agregar metadata si existe
        if (Object.keys(meta).length > 0) {
            log += `\nMeta: ${JSON.stringify(meta, null, 2)}`;
        }

        return log;
    })
);

const jsonFormat = winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({stack: true}),
    winston.format.json()
);

// Configurar transportes
const transports = [
    // Archivo para errores
    new winston.transports.File({
        filename: path.join(logsDir, 'error.log'),
        level: 'error',
        format: jsonFormat,
        maxsize: 5242880, // 5MB
        maxFiles: 10,
        tailable: true
    }),

    // Archivo para logs combinados
    new winston.transports.File({
        filename: path.join(logsDir, 'combined.log'),
        format: jsonFormat,
        maxsize: 5242880, // 5MB
        maxFiles: 10,
        tailable: true
    }),

    // Archivo para acceso HTTP
    new winston.transports.File({
        filename: path.join(logsDir, 'access.log'),
        level: 'info',
        format: jsonFormat,
        maxsize: 5242880, // 5MB
        maxFiles: 5,
        tailable: true
    })
];

// En desarrollo, también log a consola
if (process.env.NODE_ENV !== 'production') {
    transports.push(
        new winston.transports.Console({
            level: process.env.LOG_LEVEL || 'debug',
            format: winston.format.combine(
                winston.format.colorize({all: true}),
                winston.format.timestamp({format: 'HH:mm:ss'}),
                winston.format.printf(({level, message, timestamp, ...meta}) => {
                    let log = `${timestamp} ${level}: ${message}`;

                    if (Object.keys(meta).length > 0) {
                        log += ` ${JSON.stringify(meta)}`;
                    }

                    return log;
                })
            )
        })
    );
}

// Crear logger principal
const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: logFormat,
    transports,
    // Evitar que Winston capture uncaughtException y unhandledRejection
    exitOnError: false
});

// Crear logger específico para acceso HTTP
const accessLogger = winston.createLogger({
    level: 'info',
    format: jsonFormat,
    transports: [
        new winston.transports.File({
            filename: path.join(logsDir, 'access.log'),
            maxsize: 5242880,
            maxFiles: 5
        })
    ]
});

// Métodos de conveniencia con contexto adicional
class Logger {
    static logInfo(message, meta = {}) {
        logger.info(message, {
            ...meta,
            pid: process.pid,
            memory: process.memoryUsage().heapUsed,
            uptime: process.uptime()
        });
    }

    static logError(message, error = null, meta = {}) {
        const errorMeta = {
            ...meta,
            pid: process.pid,
            memory: process.memoryUsage().heapUsed,
            uptime: process.uptime()
        };

        if (error) {
            errorMeta.error = {
                name: error.name,
                message: error.message,
                stack: error.stack,
                code: error.code || null
            };
        }

        logger.error(message, errorMeta);
    }

    static logWarn(message, meta = {}) {
        logger.warn(message, {
            ...meta,
            pid: process.pid
        });
    }

    static logDebug(message, meta = {}) {
        logger.debug(message, {
            ...meta,
            pid: process.pid
        });
    }

    static logAccess(req, res, responseTime) {
        accessLogger.info('HTTP Request', {
            method: req.method,
            url: req.originalUrl,
            status: res.statusCode,
            responseTime: `${responseTime}ms`,
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            contentLength: res.get('Content-Length'),
            referrer: req.get('Referrer'),
            userId: req.user?.id || null,
            timestamp: new Date().toISOString()
        });
    }

    static logQuery(query, duration, meta = {}) {
        logger.debug('Database Query', {
            query: query.substring(0, 200), // Limitar longitud
            duration: `${duration}ms`,
            ...meta
        });
    }

    static logSecurity(event, details = {}) {
        logger.warn(`Security Event: ${event}`, {
            event,
            ...details,
            timestamp: new Date().toISOString()
        });
    }

    static logPerformance(operation, duration, meta = {}) {
        const level = duration > 1000 ? 'warn' : 'info';
        logger[level](`Performance: ${operation}`, {
            operation,
            duration: `${duration}ms`,
            ...meta
        });
    }

    static logBusinessEvent(event, entity, entityId, userId, details = {}) {
        logger.info(`Business Event: ${event}`, {
            event,
            entity,
            entityId,
            userId,
            ...details,
            timestamp: new Date().toISOString()
        });
    }

    // Método para logging estructurado de emergencias
    static logEmergencia(tipo, asignacionId, motivo, solucion, userId) {
        logger.warn(`Emergencia: ${tipo}`, {
            tipo,
            asignacionId,
            motivo,
            solucion,
            userId,
            timestamp: new Date().toISOString(),
            priority: 'high'
        });
    }

    // Stream para Morgan (middleware de logging HTTP)
    static stream = {
        write: (message) => {
            accessLogger.info(message.trim());
        }
    };

    // Método para limpiar logs antiguos
    static async limpiarLogsAntiguos(diasAMantener = 30) {
        const fs = require('fs').promises;
        const fechaLimite = new Date();
        fechaLimite.setDate(fechaLimite.getDate() - diasAMantener);

        try {
            const archivos = await fs.readdir(logsDir);

            for (const archivo of archivos) {
                const rutaArchivo = path.join(logsDir, archivo);
                const stats = await fs.stat(rutaArchivo);

                if (stats.mtime < fechaLimite) {
                    await fs.unlink(rutaArchivo);
                    logger.info(`Log antiguo eliminado: ${archivo}`);
                }
            }
        } catch (error) {
            logger.error('Error limpiando logs antiguos', error);
        }
    }

    // Método para obtener estadísticas de logs
    static async obtenerEstadisticasLogs() {
        const fs = require('fs').promises;

        try {
            const archivos = await fs.readdir(logsDir);
            const estadisticas = {
                total_archivos: archivos.length,
                tamaño_total: 0,
                archivos: []
            };

            for (const archivo of archivos) {
                const rutaArchivo = path.join(logsDir, archivo);
                const stats = await fs.stat(rutaArchivo);

                estadisticas.tamaño_total += stats.size;
                estadisticas.archivos.push({
                    nombre: archivo,
                    tamaño: stats.size,
                    tamaño_mb: (stats.size / 1024 / 1024).toFixed(2),
                    fecha_modificacion: stats.mtime,
                    fecha_creacion: stats.birthtime
                });
            }

            estadisticas.tamaño_total_mb = (estadisticas.tamaño_total / 1024 / 1024).toFixed(2);

            return estadisticas;
        } catch (error) {
            logger.error('Error obteniendo estadísticas de logs', error);
            return null;
        }
    }
}

// Exportar tanto el logger de Winston como nuestra clase personalizada
module.exports = Logger;
module.exports.winston = logger;
module.exports.accessLogger = accessLogger;