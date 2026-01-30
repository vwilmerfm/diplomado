const express = require('express');
const router = express.Router();
const TurnoController = require('../controllers/turnoController');
const {body, param} = require('express-validator');

// Validaciones
const validarCrearTurno = [
    body('nombre')
        .isLength({min: 2, max: 50})
        .withMessage('El nombre debe tener entre 2 y 50 caracteres'),
    body('hora_inicio')
        .optional()
        .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
        .withMessage('hora_inicio debe tener formato HH:MM'),
    body('hora_fin')
        .optional()
        .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
        .withMessage('hora_fin debe tener formato HH:MM')
];

const validarActualizarTurno = [
    param('id')
        .isInt({min: 1})
        .withMessage('ID debe ser un entero positivo'),
    body('nombre')
        .optional()
        .isLength({min: 2, max: 50})
        .withMessage('El nombre debe tener entre 2 y 50 caracteres'),
    body('hora_inicio')
        .optional()
        .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
        .withMessage('hora_inicio debe tener formato HH:MM'),
    body('hora_fin')
        .optional()
        .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
        .withMessage('hora_fin debe tener formato HH:MM'),
    body('activo')
        .optional()
        .isBoolean()
        .withMessage('activo debe ser boolean')
];

// Rutas
router.get('/', TurnoController.obtenerTurnos);
router.get('/:id',
    param('id').isInt({min: 1}),
    TurnoController.obtenerTurno
);
router.post('/', validarCrearTurno, TurnoController.crearTurno);
router.put('/:id', validarActualizarTurno, TurnoController.actualizarTurno);

module.exports = router;