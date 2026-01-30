const express = require('express');
const router = express.Router();
const UsuarioController = require('../controllers/usuarioController');
const {body, param} = require('express-validator');

// Validaciones
const validarCrearUsuario = [
    body('nombre')
        .isLength({min: 2, max: 100})
        .withMessage('El nombre debe tener entre 2 y 100 caracteres'),
    body('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Email debe ser válido'),
    body('telefono')
        .optional()
        .isMobilePhone('any')
        .withMessage('Teléfono debe ser válido')
];

const validarActualizarUsuario = [
    param('id')
        .isInt({min: 1})
        .withMessage('ID debe ser un entero positivo'),
    body('nombre')
        .optional()
        .isLength({min: 2, max: 100})
        .withMessage('El nombre debe tener entre 2 y 100 caracteres'),
    body('email')
        .optional()
        .isEmail()
        .normalizeEmail()
        .withMessage('Email debe ser válido'),
    body('telefono')
        .optional()
        .isMobilePhone('any')
        .withMessage('Teléfono debe ser válido'),
    body('activo')
        .optional()
        .isBoolean()
        .withMessage('activo debe ser boolean')
];

// Rutas
router.get('/', UsuarioController.obtenerUsuarios);
router.get('/:id',
    param('id').isInt({min: 1}),
    UsuarioController.obtenerUsuario
);
router.post('/', validarCrearUsuario, UsuarioController.crearUsuario);
router.put('/:id', validarActualizarUsuario, UsuarioController.actualizarUsuario);

module.exports = router;