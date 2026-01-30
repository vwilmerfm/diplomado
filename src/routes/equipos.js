const express = require('express');
const router = express.Router();
const EquipoController = require('../controllers/equipoController');
const {body, param, query} = require('express-validator');

// Validaciones
const validarCrearEquipo = [
    body('nombre')
        .optional()
        .isLength({min: 3, max: 100})
        .withMessage('El nombre debe tener entre 3 y 100 caracteres'),
    body('turnoId')
        .isInt({min: 1})
        .withMessage('turnoId debe ser un entero positivo'),
    body('especialistaId')
        .isInt({min: 1})
        .withMessage('especialistaId debe ser un entero positivo'),
    body('jefeId')
        .isInt({min: 1})
        .withMessage('jefeId debe ser un entero positivo'),
    body('supervisorId')
        .isInt({min: 1})
        .withMessage('supervisorId debe ser un entero positivo')
];

const validarActualizarEquipo = [
    param('id')
        .isInt({min: 1})
        .withMessage('ID debe ser un entero positivo'),
    body('nombre')
        .optional()
        .isLength({min: 3, max: 100})
        .withMessage('El nombre debe tener entre 3 y 100 caracteres')
];

const validarIdParametro = [
    param('id')
        .isInt({min: 1})
        .withMessage('ID debe ser un entero positivo')
];

// Rutas
router.post('/', validarCrearEquipo, EquipoController.crearEquipo);
router.get('/', EquipoController.obtenerEquipos);
router.get('/:id', validarIdParametro, EquipoController.obtenerEquipo);
router.put('/:id', validarActualizarEquipo, EquipoController.actualizarEquipo);
router.delete('/:id', validarIdParametro, EquipoController.desactivarEquipo);

// Rutas especiales
router.get('/turno/:turnoId/jerarquia',
    param('turnoId').isInt({min: 1}),
    EquipoController.obtenerJerarquia
);
router.get('/estadisticas', EquipoController.obtenerEstadisticas);

module.exports = router;