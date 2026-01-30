const express = require('express');
const router = express.Router();
const {param, query} = require('express-validator');

// Función de manejo de errores
const handleValidationErrors = (req, res, next) => {
    const {validationResult} = require('express-validator');
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            success: false,
            message: 'Errores de validación',
            errors: errors.array()
        });
    }
    next();
};

// Rutas del dashboard con endpoints temporales
router.get('/resumen', (req, res) => {
    res.json({
        success: true,
        message: 'Resumen del dashboard - endpoint temporal',
        data: {
            usuarios_activos: 0,
            equipos_activos: 0,
            asignaciones_activas: 0,
            alertas_pendientes: 0
        }
    });
});

router.get('/turno/:turnoId/metricas',
    param('turnoId').isInt({min: 1}).withMessage('Turno ID debe ser un entero positivo'),
    handleValidationErrors,
    (req, res) => {
        res.json({
            success: true,
            message: `Métricas del turno ${req.params.turnoId} - endpoint temporal`,
            data: {
                turno_id: req.params.turnoId,
                especialistas: 0,
                jefes: 0,
                supervisores: 0,
                codificadores: 0
            }
        });
    }
);

router.get('/alertas', (req, res) => {
    res.json({
        success: true,
        message: 'Alertas del sistema - endpoint temporal',
        data: {
            emergencias_recientes: [],
            supervisores_sobrecargados: [],
            equipos_sin_supervisor: []
        }
    });
});

router.get('/estadisticas',
    query('periodo').optional().isIn(['dia', 'semana', 'mes', 'año']).withMessage('Período inválido'),
    query('turnoId').optional().isInt({min: 1}).withMessage('Turno ID inválido'),
    handleValidationErrors,
    (req, res) => {
        const periodo = req.query.periodo || 'semana';
        res.json({
            success: true,
            message: `Estadísticas por ${periodo} - endpoint temporal`,
            data: {
                periodo,
                cambios_total: 0,
                emergencias_total: 0,
                asignaciones_nuevas: 0
            }
        });
    }
);

module.exports = router;