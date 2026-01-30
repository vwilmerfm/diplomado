const express = require('express');
const router = express.Router();
const RolController = require('../controllers/rolController');
const {param} = require('express-validator');

// Rutas
router.get('/', RolController.obtenerRoles);
router.get('/:id',
    param('id').isInt({min: 1}),
    RolController.obtenerRol
);

module.exports = router;