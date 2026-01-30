const express = require('express');
const router = express.Router();
const EmergenciaController = require('../controllers/emergenciaController');
const {body, param} = require('express-validator');

// Validaciones
const validarEmergenciaSupervisor = [
    body('supervisorAsignacionId')
        .isInt({min: 1})
        .withMessage('supervisorAsignacionId debe ser un entero positivo'),
    body('motivo')
        .isLength({min: 10, max: 1000})
        .withMessage('El motivo debe tener entre 10 y 1000 caracteres')
];

const validarEmergenciaJefe = [
    body('jefeAsignacionId')
        .isInt({min: 1})
        .withMessage('jefeAsignacionId debe ser un entero positivo'),
    body('motivo')
        .isLength({min: 10, max: 1000})
        .withMessage('El motivo debe tener entre 10 y 1000 caracteres')
];

const validarMoverCodificador = [
    body('codificadorId')
        .isInt({min: 1})
        .withMessage('codificadorId debe ser un entero positivo'),
    body('nuevoSupervisorId')
        .isInt({min: 1})
        .withMessage('nuevoSupervisorId debe ser un entero positivo'),
    body('motivo')
        .isLength({min: 5, max: 500})
        .withMessage('El motivo debe tener entre 5 y 500 caracteres')
];

const validarMoverSupervisor = [
    body('supervisorId')
        .isInt({min: 1})
        .withMessage('supervisorId debe ser un entero positivo'),
    body('nuevoJefeId')
        .isInt({min: 1})
        .withMessage('nuevoJefeId debe ser un entero positivo'),
    body('motivo')
        .isLength({min: 5, max: 500})
        .withMessage('El motivo debe tener entre 5 y 500 caracteres')
];

// Rutas de emergencias
router.post('/supervisor', validarEmergenciaSupervisor, EmergenciaController.manejarEmergenciaSupervisor);
router.post('/jefe', validarEmergenciaJefe, EmergenciaController.manejarEmergenciaJefe);

// Rutas de movimiento excepcional
router.post('/mover-codificador', validarMoverCodificador, EmergenciaController.moverCodificador);
router.post('/mover-supervisor', validarMoverSupervisor, EmergenciaController.moverSupervisor);

// Rutas de consulta
router.get('/disponibilidad/:turnoId',
    param('turnoId').isInt({min: 1}),
    EmergenciaController.obtenerDisponibilidad
);

module.exports = router;