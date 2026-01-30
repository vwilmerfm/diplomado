const logger = require('../utils/logger');

class ErrorHandler {
    static manejarErrores(err, req, res, next) {
        // Log del error completo
        const errorInfo = {
            message: err.message,
            stack: err.stack,
            url: req.originalUrl,
            method: req.method,
            body: req.method !== 'GET' ? req.body : undefined,
            params: req.params,
            query: req.query,
            headers: {
                'user-agent': req.get('User-Agent'),
                'content-type': req.get('Content-Type')
            },
            user: req.user ? {
                id: req.user.id,
                email: req.user.email,
                roles: req.user.roles
            } : null,
            ip: req.ip,
            timestamp: new Date().toISOString()
        };

        logger.logError('Error en aplicación', err, errorInfo);

        // Error de validación de Sequelize
        if (err.name === 'SequelizeValidationError') {
            return res.status(400).json({
                success: false,
                message: 'Error de validación de datos',
                code: 'VALIDATION_ERROR',
                errors: err.errors.map(e => ({
                    field: e.path,
                    message: e.message,
                    value: e.value
                }))
            });
        }

        // Error de constraint único de Sequelize
        if (err.name === 'SequelizeUniqueConstraintError') {
            const field = err.errors[0]?.path || 'unknown';
            return res.status(400).json({
                success: false,
                message: `Ya existe un registro con este ${field}`,
                code: 'UNIQUE_CONSTRAINT_ERROR',
                field: field
            });
        }

        // Error de foreign key de Sequelize
        if (err.name === 'SequelizeForeignKeyConstraintError') {
            return res.status(400).json({
                success: false,
                message: 'Referencia inválida a registro relacionado',
                code: 'FOREIGN_KEY_ERROR',
                table: err.table,
                field: err.fields
            });
        }

        // Error de conexión a base de datos
        if (err.name === 'SequelizeConnectionError') {
            return res.status(503).json({
                success: false,
                message: 'Error de conexión a base de datos',
                code: 'DATABASE_CONNECTION_ERROR'
            });
        }

        // Error de timeout de base de datos
        if (err.name === 'SequelizeTimeoutError') {
            return res.status(504).json({
                success: false,
                message: 'Timeout de base de datos',
                code: 'DATABASE_TIMEOUT_ERROR'
            });
        }

        // Error JWT
        if (err.name === 'JsonWebTokenError') {
            return res.status(401).json({
                success: false,
                message: 'Token inválido',
                code: 'INVALID_TOKEN'
            });
        }

        // Error de token expirado
        if (err.name === 'TokenExpiredError') {
            return res.status(401).json({
                success: false,
                message: 'Token expirado',
                code: 'TOKEN_EXPIRED'
            });
        }

        // Error de sintaxis JSON
        if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
            return res.status(400).json({
                success: false,
                message: 'JSON inválido en el cuerpo de la petición',
                code: 'INVALID_JSON'
            });
        }

        // Error de validación de express-validator
        if (err.type === 'entity.parse.failed') {
            return res.status(400).json({
                success: false,
                message: 'Datos de entrada inválidos',
                code: 'PARSE_ERROR'
            });
        }

        // Error personalizado de la aplicación
        if (err.isOperational) {
            return res.status(err.statusCode || 400).json({
                success: false,
                message: err.message,
                code: err.code || 'OPERATIONAL_ERROR',
                details: err.details || undefined
            });
        }

        // Error de payload muy grande
        if (err.type === 'entity.too.large') {
            return res.status(413).json({
                success: false,
                message: 'Payload demasiado grande',
                code: 'PAYLOAD_TOO_LARGE'
            });
        }

        // Error de rate limiting
        if (err.type === 'rate.limit.exceeded') {
            return res.status(429).json({
                success: false,
                message: 'Demasiadas solicitudes',
                code: 'RATE_LIMIT_EXCEEDED',
                retry_after: err.retryAfter
            });
        }

        // Error por defecto - Error interno del servidor
        const statusCode = err.statusCode || 500;
        const isDevelopment = process.env.NODE_ENV === 'development';

        res.status(statusCode).json({
            success: false,
            message: isDevelopment ? err.message : 'Error interno del servidor',
            code: 'INTERNAL_SERVER_ERROR',
            ...(isDevelopment && {
                stack: err.stack,
                details: errorInfo
            })
        });
    }

    static noEncontrado(req, res) {
        const message = `Ruta ${req.method} ${req.originalUrl} no encontrada`;

        logger.logWarn('Ruta no encontrada', {
            method: req.method,
            url: req.originalUrl,
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            user: req.user?.id || 'anonymous'
        });

        res.status(404).json({
            success: false,
            message,
            code: 'ROUTE_NOT_FOUND',
            available_routes: {
                equipos: '/api/equipos',
                asignaciones: '/api/asignaciones',
                emergencias: '/api/emergencias',
                dashboard: '/api/dashboard',
                usuarios: '/api/usuarios',
                roles: '/api/roles',
                turnos: '/api/turnos',
                historial: '/api/historial'
            }
        });
    }

    static crearError(message, statusCode = 400, code = 'CUSTOM_ERROR', details = null) {
        const error = new Error(message);
        error.statusCode = statusCode;
        error.isOperational = true;
        error.code = code;
        error.details = details;
        return error;
    }

    static crearErrorValidacion(field, message, value = null) {
        return this.crearError(
            `Error de validación en campo '${field}': ${message}`,
            400,
            'FIELD_VALIDATION_ERROR',
            { field, message, value }
        );
    }

    static crearErrorPermisos(requiredRoles = [], userRoles = []) {
        return this.crearError(
            'No tiene permisos suficientes para esta acción',
            403,
            'INSUFFICIENT_PERMISSIONS',
            { requiredRoles, userRoles }
        );
    }

    static crearErrorNoEncontrado(resource, id = null) {
        return this.crearError(
            `${resource} no encontrado${id ? ` con ID ${id}` : ''}`,
            404,
            'RESOURCE_NOT_FOUND',
            { resource, id }
        );
    }
}

module.exports = ErrorHandler;