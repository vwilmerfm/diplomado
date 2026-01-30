const express = require('express');
const router = express.Router();
const AsignacionController = require('../controllers/asignacionController');
const {body, param, query} = require('express-validator');

// Validaciones
const validarCrearAsignacion = [
    body('usuarioId')
        .isInt({min: 1})
        .withMessage('usuarioId debe ser un entero positivo'),
    body('rolId')
        .isInt({min: 1})
        .withMessage('rolId debe ser un entero positivo'),
    body('turnoId')
        .optional()
        .isInt({min: 1})
        .withMessage('turnoId debe ser un entero positivo'),
    body('supervisorId')
        .optional()
        .isInt({min: 1})
        .withMessage('supervisorId debe ser un entero positivo'),
    body('motivo')
        .optional()
        .isLength({min: 5, max: 500})
        .withMessage('El motivo debe tener entre 5 y 500 caracteres')
];

const validarCambiarRol = [
    param('id')
        .isInt({min: 1})
        .withMessage('ID debe ser un entero positivo'),
    body('nuevoRolId')
        .isInt({min: 1})
        .withMessage('nuevoRolId debe ser un entero positivo'),
    body('motivo')
        .isLength({min: 5, max: 500})
        .withMessage('El motivo debe tener entre 5 y 500 caracteres')
];

const validarReasignarSupervisor = [
    param('id')
        .isInt({min: 1})
        .withMessage('ID debe ser un entero positivo'),
    body('nuevoSupervisorId')
        .isInt({min: 1})
        .withMessage('nuevoSupervisorId debe ser un entero positivo'),
    body('motivo')
        .isLength({min: 5, max: 500})
        .withMessage('El motivo debe tener entre 5 y 500 caracteres')
];

// Rutas principales
router.post('/', validarCrearAsignacion, AsignacionController.crearAsignacion);
router.get('/', AsignacionController.obtenerAsignaciones);
router.get('/:id',
    param('id').isInt({min: 1}),
    AsignacionController.obtenerAsignacion
);

// Rutas de modificación
router.put('/:id/cambiar-rol', validarCambiarRol, AsignacionController.cambiarRol);
router.put('/:id/reasignar-supervisor', validarReasignarSupervisor, AsignacionController.reasignarSupervisor);
router.delete('/:id',
    param('id').isInt({min: 1}),
    AsignacionController.desactivarAsignacion
);

// Rutas de consulta
router.get('/:id/subordinados',
    param('id').isInt({min: 1}),
    AsignacionController.obtenerSubordinados
);
router.get('/:id/capacidad',
    param('id').isInt({min: 1}),
    AsignacionController.obtenerCapacidad
);

module.exports = router;