const jwt = require('jsonwebtoken');
const db = require('../models');
const logger = require('../utils/logger');

class AuthMiddleware {
    async verificarToken(req, res, next) {
        try {
            const authHeader = req.header('Authorization');

            if (!authHeader) {
                return res.status(401).json({
                    success: false,
                    message: 'Token de acceso requerido',
                    code: 'TOKEN_MISSING'
                });
            }

            const token = authHeader.replace('Bearer ', '');

            if (!token) {
                return res.status(401).json({
                    success: false,
                    message: 'Formato de token inválido',
                    code: 'TOKEN_INVALID_FORMAT'
                });
            }

            // Verificar token JWT
            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            // Verificar que el usuario existe y está activo
            const usuario = await db.Usuario.findByPk(decoded.userId, {
                include: [
                    {
                        model: db.Asignacion,
                        where: { activo: true },
                        required: false,
                        include: [
                            { model: db.Rol },
                            { model: db.Turno }
                        ]
                    }
                ]
            });

            if (!usuario || !usuario.activo) {
                return res.status(401).json({
                    success: false,
                    message: 'Usuario no válido o inactivo',
                    code: 'USER_INVALID'
                });
            }

            // Extraer roles activos
            const rolesActivos = usuario.Asignacions?.map(asig => asig.Rol.nombre) || [];
            const turnosActivos = usuario.Asignacions?.map(asig => asig.Turno?.nombre).filter(Boolean) || [];

            req.user = {
                id: usuario.id,
                nombre: usuario.nombre,
                email: usuario.email,
                roles: rolesActivos,
                turnos: turnosActivos,
                asignaciones: usuario.Asignacions || []
            };

            // Log de acceso
            logger.logInfo('Usuario autenticado', {
                userId: usuario.id,
                email: usuario.email,
                roles: rolesActivos,
                ip: req.ip,
                userAgent: req.get('User-Agent'),
                endpoint: `${req.method} ${req.originalUrl}`
            });

            next();
        } catch (error) {
            if (error.name === 'JsonWebTokenError') {
                return res.status(401).json({
                    success: false,
                    message: 'Token inválido',
                    code: 'TOKEN_INVALID'
                });
            }

            if (error.name === 'TokenExpiredError') {
                return res.status(401).json({
                    success: false,
                    message: 'Token expirado',
                    code: 'TOKEN_EXPIRED'
                });
            }

            logger.logError('Error de autenticación', error, {
                ip: req.ip,
                endpoint: `${req.method} ${req.originalUrl}`
            });

            return res.status(500).json({
                success: false,
                message: 'Error interno del servidor',
                code: 'INTERNAL_ERROR'
            });
        }
    }

    verificarPermisos(rolesPermitidos) {
        return async (req, res, next) => {
            try {
                if (!req.user) {
                    return res.status(401).json({
                        success: false,
                        message: 'No autenticado',
                        code: 'NOT_AUTHENTICATED'
                    });
                }

                const rolesUsuario = req.user.roles || [];

                // Verificar si tiene al menos uno de los roles permitidos
                const tienePermiso = rolesPermitidos.some(rol => rolesUsuario.includes(rol));

                if (!tienePermiso) {
                    logger.logWarn('Acceso denegado por permisos', {
                        userId: req.user.id,
                        rolesUsuario,
                        rolesRequeridos: rolesPermitidos,
                        endpoint: `${req.method} ${req.originalUrl}`
                    });

                    return res.status(403).json({
                        success: false,
                        message: 'No tiene permisos suficientes para esta acción',
                        code: 'INSUFFICIENT_PERMISSIONS',
                        required_roles: rolesPermitidos,
                        user_roles: rolesUsuario
                    });
                }

                next();
            } catch (error) {
                logger.logError('Error verificando permisos', error);
                return res.status(500).json({
                    success: false,
                    message: 'Error interno del servidor'
                });
            }
        };
    }

    // Middleware específicos por rol
    soloEspecialista() {
        return this.verificarPermisos(['especialista']);
    }

    soloJefesYEspecialistas() {
        return this.verificarPermisos(['especialista', 'jefe_turno']);
    }

    soloSupervisoresYSuperior() {
        return this.verificarPermisos(['especialista', 'jefe_turno', 'supervisor']);
    }

    todosLosRoles() {
        return this.verificarPermisos(['especialista', 'jefe_turno', 'supervisor', 'codificador']);
    }

    // Verificar si el usuario puede gestionar un turno específico
    verificarAccesoTurno() {
        return async (req, res, next) => {
            try {
                const turnoId = parseInt(req.params.turnoId) || parseInt(req.body.turnoId);

                if (!turnoId) {
                    return next(); // Si no hay turno, continuar sin verificar
                }

                const usuario = req.user;
                const esEspecialista = usuario.roles.includes('especialista');

                // Especialistas pueden acceder a todos los turnos
                if (esEspecialista) {
                    return next();
                }

                // Otros roles solo pueden acceder a sus turnos asignados
                const tieneAccesoTurno = usuario.asignaciones.some(asig =>
                    asig.turno_id === turnoId && asig.activo
                );

                if (!tieneAccesoTurno) {
                    return res.status(403).json({
                        success: false,
                        message: 'No tiene acceso a este turno',
                        code: 'TURNO_ACCESS_DENIED'
                    });
                }

                next();
            } catch (error) {
                logger.logError('Error verificando acceso a turno', error);
                return res.status(500).json({
                    success: false,
                    message: 'Error interno del servidor'
                });
            }
        };
    }

    // Verificar si el usuario puede gestionar una asignación específica
    verificarAccesoAsignacion() {
        return async (req, res, next) => {
            try {
                const asignacionId = parseInt(req.params.id);

                if (!asignacionId) {
                    return next();
                }

                const asignacion = await db.Asignacion.findByPk(asignacionId, {
                    include: [{ model: db.Rol }]
                });

                if (!asignacion) {
                    return res.status(404).json({
                        success: false,
                        message: 'Asignación no encontrada'
                    });
                }

                const usuario = req.user;
                const esEspecialista = usuario.roles.includes('especialista');

                // Especialistas pueden gestionar todas las asignaciones
                if (esEspecialista) {
                    return next();
                }

                // Jefes pueden gestionar supervisores y codificadores en su turno
                const esJefe = usuario.roles.includes('jefe_turno');
                if (esJefe && ['supervisor', 'codificador'].includes(asignacion.Rol.nombre)) {
                    const tieneAccesoTurno = usuario.asignaciones.some(asig =>
                        asig.turno_id === asignacion.turno_id && asig.activo
                    );

                    if (tieneAccesoTurno) {
                        return next();
                    }
                }

                // Supervisores solo pueden gestionar sus propios codificadores
                const esSupervisor = usuario.roles.includes('supervisor');
                if (esSupervisor && asignacion.Rol.nombre === 'codificador') {
                    const supervisorAsignacion = usuario.asignaciones.find(asig =>
                        asig.Rol.nombre === 'supervisor' && asig.activo
                    );

                    if (supervisorAsignacion && asignacion.supervisor_id === supervisorAsignacion.id) {
                        return next();
                    }
                }

                return res.status(403).json({
                    success: false,
                    message: 'No tiene permisos para gestionar esta asignación',
                    code: 'ASIGNACION_ACCESS_DENIED'
                });

            } catch (error) {
                logger.logError('Error verificando acceso a asignación', error);
                return res.status(500).json({
                    success: false,
                    message: 'Error interno del servidor'
                });
            }
        };
    }
}

module.exports = new AuthMiddleware();