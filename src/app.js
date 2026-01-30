const express = require('express');
const compression = require('compression');
require('dotenv').config();

// Importar utilidades básicas
const logger = require('./utils/logger');

// Importar rutas
const routes = require('./routes');

class App {
    constructor() {
        this.app = express();
        this.port = process.env.PORT || 3000;

        this.configurarMiddleware();
        this.configurarRutas();
        this.configurarManejadorErrores();
    }

    configurarMiddleware() {
        // Seguridad básica
        this.app.use((req, res, next) => {
            res.header('X-Content-Type-Options', 'nosniff');
            res.header('X-Frame-Options', 'DENY');
            res.header('X-XSS-Protection', '1; mode=block');
            next();
        });

        // CORS básico
        this.app.use((req, res, next) => {
            res.header('Access-Control-Allow-Origin', process.env.FRONTEND_URL || 'http://localhost:3001');
            res.header('Access-Control-Allow-Credentials', 'true');
            res.header('Access-Control-Allow-Methods', 'GET,HEAD,PUT,PATCH,POST,DELETE');
            res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');

            if (req.method === 'OPTIONS') {
                res.sendStatus(200);
            } else {
                next();
            }
        });

        // Compresión
        this.app.use(compression());

        // Body parsing
        this.app.use(express.json({
            limit: '10mb',
            verify: (req, res, buf) => {
                req.rawBody = buf;
            }
        }));
        this.app.use(express.urlencoded({extended: true, limit: '10mb'}));

        // Trust proxy para obtener IP real
        this.app.set('trust proxy', 1);

        // Logging básico de requests
        this.app.use((req, res, next) => {
            const start = Date.now();

            res.on('finish', () => {
                const duration = Date.now() - start;

                try {
                    logger.logInfo('HTTP Request', {
                        method: req.method,
                        url: req.originalUrl,
                        status: res.statusCode,
                        duration: `${duration}ms`,
                        ip: req.ip,
                        userAgent: req.get('User-Agent'),
                        user: req.user?.id || 'anonymous'
                    });
                } catch (error) {
                    console.log(`${req.method} ${req.originalUrl} - ${res.statusCode} - ${duration}ms`);
                }
            });

            next();
        });
    }

    configurarRutas() {
        // Ruta de salud básica (sin autenticación)
        this.app.get('/', (req, res) => {
            res.json({
                success: true,
                message: 'API de Gestión de Equipos Jerárquicos',
                version: process.env.npm_package_version || '1.0.0',
                timestamp: new Date().toISOString(),
                environment: process.env.NODE_ENV || 'development'
            });
        });

        // Ruta de estado detallado
        this.app.get('/status', async (req, res) => {
            try {
                // Verificar conexión a BD
                let dbStatus = 'unknown';
                let stats = null;

                try {
                    const db = require('./src/models');
                    await db.sequelize.authenticate();
                    dbStatus = 'connected';

                    const DatabaseUtils = require('./src/utils/database');
                    stats = await DatabaseUtils.obtenerEstadisticasGenerales();
                } catch (dbError) {
                    dbStatus = 'disconnected';
                    console.warn('Database not available:', dbError.message);
                }

                res.json({
                    success: true,
                    status: 'healthy',
                    database: dbStatus,
                    statistics: stats,
                    uptime: process.uptime(),
                    memory: process.memoryUsage(),
                    timestamp: new Date().toISOString()
                });
            } catch (error) {
                logger.logError('Status check failed', error);
                res.status(503).json({
                    success: false,
                    status: 'unhealthy',
                    error: error.message
                });
            }
        });

        // Rutas de la API
        this.app.use('/api', routes);

        // Ruta para documentación de API (básica)
        this.app.get('/docs', (req, res) => {
            res.json({
                success: true,
                message: 'Documentación de API',
                endpoints: {
                    equipos: {
                        'GET /api/equipos': 'Listar equipos',
                        'POST /api/equipos': 'Crear equipo',
                        'GET /api/equipos/:id': 'Obtener equipo',
                        'PUT /api/equipos/:id': 'Actualizar equipo',
                        'DELETE /api/equipos/:id': 'Eliminar equipo'
                    },
                    asignaciones: {
                        'GET /api/asignaciones': 'Listar asignaciones',
                        'POST /api/asignaciones': 'Crear asignación',
                        'PUT /api/asignaciones/:id/cambiar-rol': 'Cambiar rol',
                        'PUT /api/asignaciones/:id/reasignar-supervisor': 'Reasignar supervisor'
                    },
                    emergencias: {
                        'POST /api/emergencias/supervisor': 'Emergencia de supervisor',
                        'POST /api/emergencias/jefe': 'Emergencia de jefe',
                        'POST /api/emergencias/mover-codificador': 'Mover codificador',
                        'POST /api/emergencias/mover-supervisor': 'Mover supervisor'
                    },
                    dashboard: {
                        'GET /api/dashboard/resumen': 'Resumen general',
                        'GET /api/dashboard/turno/:id/metricas': 'Métricas por turno',
                        'GET /api/dashboard/alertas': 'Alertas y emergencias'
                    }
                }
            });
        });

        // Manejo de rutas no encontradas
        this.app.use('*', (req, res) => {
            res.status(404).json({
                success: false,
                message: `Ruta ${req.method} ${req.originalUrl} no encontrada`,
                available_routes: ['/api', '/status', '/docs']
            });
        });
    }

    configurarManejadorErrores() {
        this.app.use((err, req, res, next) => {
            console.error('Error:', err);

            try {
                logger.logError('Error en aplicación', err, {
                    url: req.originalUrl,
                    method: req.method,
                    ip: req.ip
                });
            } catch (logError) {
                console.error('Error logging failed:', logError);
            }

            // Error de validación de Sequelize
            if (err.name === 'SequelizeValidationError') {
                return res.status(400).json({
                    success: false,
                    message: 'Error de validación de datos',
                    errors: err.errors?.map(e => ({
                        field: e.path,
                        message: e.message
                    })) || []
                });
            }

            // Error por defecto
            res.status(err.statusCode || 500).json({
                success: false,
                message: process.env.NODE_ENV === 'production'
                    ? 'Error interno del servidor'
                    : err.message
            });
        });
    }

    async inicializar() {
        try {
            // Intentar inicializar base de datos
            try {
                const DatabaseUtils = require('./src/utils/database');
                await DatabaseUtils.inicializar();
                logger.logInfo('Base de datos inicializada correctamente');
            } catch (dbError) {
                console.warn('Base de datos no disponible:', dbError.message);
                console.warn('La aplicación continuará sin base de datos');
            }

            // Verificar variables de entorno críticas
            this.verificarConfiguracion();

            // Iniciar servidor
            this.server = this.app.listen(this.port, () => {
                logger.logInfo(`Servidor ejecutándose en puerto ${this.port}`, {
                    environment: process.env.NODE_ENV,
                    port: this.port,
                    processId: process.pid
                });

                console.log('\n🚀 Servidor iniciado exitosamente!');
                console.log(`📍 URL: http://localhost:${this.port}`);
                console.log(`📊 Status: http://localhost:${this.port}/status`);
                console.log(`📋 Docs: http://localhost:${this.port}/docs`);
                console.log(`🔍 API: http://localhost:${this.port}/api/health\n`);
            });

        } catch (error) {
            logger.logError('Error al inicializar la aplicación', error);
            process.exit(1);
        }
    }

    verificarConfiguracion() {
        const requiredEnvVars = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
        const missing = requiredEnvVars.filter(varName => !process.env[varName]);

        if (missing.length > 0) {
            console.warn(`Variables de entorno faltantes: ${missing.join(', ')}`);
            console.warn('Algunas funcionalidades pueden no estar disponibles');
        } else {
            logger.logInfo('Configuración verificada correctamente');
        }
    }

    // Manejo de cierre graceful
    configurarCierreGraceful() {
        const gracefulShutdown = (signal) => {
            console.log(`\n${signal} recibido. Iniciando cierre graceful...`);

            if (this.server) {
                this.server.close(async () => {
                    console.log('Servidor HTTP cerrado');

                    try {
                        // Cerrar conexión a BD si existe
                        const db = require('./src/models');
                        await db.sequelize.close();
                        console.log('Conexión a base de datos cerrada');
                    } catch (error) {
                        console.warn('Error cerrando BD:', error.message);
                    }

                    console.log('Cierre graceful completado');
                    process.exit(0);
                });

                // Forzar cierre después de 30 segundos
                setTimeout(() => {
                    console.error('Forzando cierre del proceso');
                    process.exit(1);
                }, 30000);
            } else {
                process.exit(0);
            }
        };

        process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
        process.on('SIGINT', () => gracefulShutdown('SIGINT'));

        process.on('uncaughtException', (error) => {
            console.error('Excepción no capturada:', error);
            gracefulShutdown('UNCAUGHT_EXCEPTION');
        });

        process.on('unhandledRejection', (reason, promise) => {
            console.error('Promise rechazada no manejada:', reason);
            gracefulShutdown('UNHANDLED_REJECTION');
        });
    }
}

// Crear e inicializar la aplicación
const app = new App();
app.configurarCierreGraceful();

// Solo inicializar si es el archivo principal
if (require.main === module) {
    app.inicializar();
}

module.exports = app;