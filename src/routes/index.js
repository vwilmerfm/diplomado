const express = require('express');
const router = express.Router();

// Importar rutas específicas
// const equipoRoutes = require('./equipos');
// const asignacionRoutes = require('./asignaciones');
// const emergenciaRoutes = require('./emergencias');
// const historialRoutes = require('./historial');
// const usuarioRoutes = require('./usuarios');
// const rolRoutes = require('./roles');
// const turnoRoutes = require('./turnos');

// Middleware de autenticación (placeholder)
const authMiddleware = require('../middlewares/auth');

// Aplicar middleware de autenticación a todas las rutas
// router.use(authMiddleware.verificarToken);

// Definir rutas principales
// router.use('/equipos', equipoRoutes);
// router.use('/asignaciones', asignacionRoutes);
// router.use('/emergencias', emergenciaRoutes);
// router.use('/historial', historialRoutes);
// router.use('/usuarios', usuarioRoutes);
// router.use('/roles', rolRoutes);
// router.use('/turnos', turnoRoutes);

// Ruta de salud del API
router.get('/health', (req, res) => {
    res.json({
        success: true,
        message: 'API de Gestión de Equipos funcionando correctamente',
        timestamp: new Date().toISOString()
    });
});

module.exports = router;