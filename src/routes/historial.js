const express = require('express');
const router = express.Router();
const HistorialController = require('../controllers/historialController');
const {param, query} = require('express-validator');

// Validaciones
const validarHistorialRegistro = [
    param('tabla')
        .isIn(['asignaciones', 'equipos', 'usuarios'])
        .withMessage('Tabla debe ser: asignaciones, equipos o usuarios'),
    param('registroId')
        .isInt({min: 1})
        .withMessage('registroId debe ser un entero positivo'),
    query('limite')
        .optional()
        .isInt({min: 1, max: 500})
        .withMessage('limite debe estar entre 1 y 500')
];

const validarHistorialUsuario = [
    param('usuarioId')
        .isInt({min: 1})
        .withMessage('usuarioId debe ser un entero positivo'),
    query('limite')
        .optional()
        .isInt({min: 1, max: 500})
        .withMessage('limite debe estar entre 1 y 500')
];

const validarHistorialFecha = [
    query('fechaInicio')
        .isISO8601()
        .withMessage('fechaInicio debe ser una fecha válida ISO8601'),
    query('fechaFin')
        .isISO8601()
        .withMessage('fechaFin debe ser una fecha válida ISO8601'),
    query('limite')
        .optional()
        .isInt({min: 1, max: 1000})
        .withMessage('limite debe estar entre 1 y 1000')
];

// Rutas
router.get('/registro/:tabla/:registroId', validarHistorialRegistro, HistorialController.obtenerHistorialPorRegistro);
router.get('/usuario/:usuarioId', validarHistorialUsuario, HistorialController.obtenerHistorialPorUsuario);
router.get('/fecha', validarHistorialFecha, HistorialController.obtenerHistorialPorFecha);
router.get('/estadisticas', validarHistorialFecha, HistorialController.obtenerEstadisticasActividad);

module.exports = router;