const {body, param, query, validationResult} = require('express-validator');

class ValidationMiddleware {
    // Middleware para manejar errores de validación
    static handleValidationErrors(req, res, next) {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Errores de validación',
                errors: errors.array().map(error => ({
                    field: error.path || error.param,
                    message: error.msg,
                    value: error.value
                }))
            });
        }
        next();
    }

    // Validaciones comunes
    static validateId() {
        return [
            param('id').isInt({min: 1}).withMessage('ID debe ser un entero positivo')
        ];
    }

    static validatePagination() {
        return [
            query('page').optional().isInt({min: 1}).withMessage('Página debe ser un entero positivo'),
            query('limit').optional().isInt({min: 1, max: 100}).withMessage('Límite debe estar entre 1 y 100'),
            query('sortBy').optional().isIn(['id', 'nombre', 'fecha_creacion', 'fecha_actualizacion']).withMessage('Campo de ordenamiento inválido'),
            query('sortOrder').optional().isIn(['ASC', 'DESC']).withMessage('Orden debe ser ASC o DESC')
        ];
    }

    static validateDateRange() {
        return [
            query('fechaInicio').optional().isISO8601().withMessage('Fecha de inicio debe ser válida (ISO8601)'),
            query('fechaFin').optional().isISO8601().withMessage('Fecha de fin debe ser válida (ISO8601)'),
            query('fechaInicio').optional().custom((value, {req}) => {
                if (req.query.fechaFin && new Date(value) >= new Date(req.query.fechaFin)) {
                    throw new Error('Fecha de inicio debe ser anterior a fecha de fin');
                }
                return true;
            })
        ];
    }

    static validateAsignacion() {
        return [
            body('usuarioId').isInt({min: 1}).withMessage('Usuario ID requerido'),
            body('rolId').isInt({min: 1}).withMessage('Rol ID requerido'),
            body('turnoId').optional().isInt({min: 1}).withMessage('Turno ID debe ser válido'),
            body('supervisorId').optional().isInt({min: 1}).withMessage('Supervisor ID debe ser válido'),
            body('motivo').optional().isLength({
                min: 5,
                max: 500
            }).withMessage('Motivo debe tener entre 5 y 500 caracteres')
        ];
    }

    static validateUsuario() {
        return [
            body('nombre').trim().isLength({
                min: 2,
                max: 100
            }).withMessage('Nombre debe tener entre 2 y 100 caracteres'),
            body('email').isEmail().normalizeEmail().withMessage('Email debe ser válido'),
            body('telefono').optional().isMobilePhone('any').withMessage('Teléfono debe ser válido'),
            body('activo').optional().isBoolean().withMessage('Activo debe ser verdadero o falso')
        ];
    }

    static validateEquipo() {
        return [
            body('nombre').optional().isLength({
                min: 3,
                max: 100
            }).withMessage('Nombre debe tener entre 3 y 100 caracteres'),
            body('turnoId').isInt({min: 1}).withMessage('Turno ID requerido'),
            body('especialistaId').isInt({min: 1}).withMessage('Especialista ID requerido'),
            body('jefeId').isInt({min: 1}).withMessage('Jefe ID requerido'),
            body('supervisorId').isInt({min: 1}).withMessage('Supervisor ID requerido')
        ];
    }

    static validateEmergencia() {
        return [
            body('motivo').isLength({min: 10, max: 1000}).withMessage('Motivo debe tener entre 10 y 1000 caracteres'),
            body('prioridad').optional().isIn(['baja', 'media', 'alta', 'critica']).withMessage('Prioridad inválida')
        ];
    }
}

module.exports = ValidationMiddleware;