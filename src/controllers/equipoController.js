const EquipoService = require('../services/equipoService');
const {validationResult} = require('express-validator');

class EquipoController {
    async crearEquipo(req, res) {
        try {
            // Validar errores de entrada
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Datos de entrada inválidos',
                    errors: errors.array()
                });
            }

            const {
                nombre,
                turnoId,
                especialistaId,
                jefeId,
                supervisorId
            } = req.body;

            const creadoPor = req.user.id; // Asumiendo middleware de autenticación

            const equipo = await EquipoService.crearEquipo({
                nombre,
                turnoId,
                especialistaId,
                jefeId,
                supervisorId
            }, creadoPor);

            res.status(201).json({
                success: true,
                data: equipo,
                message: 'Equipo creado exitosamente'
            });

        } catch (error) {
            console.error('Error al crear equipo:', error);
            res.status(400).json({
                success: false,
                message: error.message || 'Error al crear equipo'
            });
        }
    }

    async obtenerEquipos(req, res) {
        try {
            const {turnoId, activo = true} = req.query;
            let equipos;

            if (turnoId) {
                equipos = await EquipoService.obtenerEquiposPorTurno(parseInt(turnoId));
            } else {
                // Implementar método para obtener todos los equipos
                equipos = await EquipoService.obtenerTodosLosEquipos(activo);
            }

            res.json({
                success: true,
                data: equipos,
                total: equipos.length
            });

        } catch (error) {
            console.error('Error al obtener equipos:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error al obtener equipos'
            });
        }
    }

    async obtenerEquipo(req, res) {
        try {
            const {id} = req.params;

            const equipo = await EquipoService.obtenerEquipoCompleto(parseInt(id));

            if (!equipo) {
                return res.status(404).json({
                    success: false,
                    message: 'Equipo no encontrado'
                });
            }

            res.json({
                success: true,
                data: equipo
            });

        } catch (error) {
            console.error('Error al obtener equipo:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error al obtener equipo'
            });
        }
    }

    async actualizarEquipo(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Datos de entrada inválidos',
                    errors: errors.array()
                });
            }

            const {id} = req.params;
            const actualizadoPor = req.user.id;

            const equipo = await EquipoService.actualizarEquipo(
                parseInt(id),
                req.body,
                actualizadoPor
            );

            res.json({
                success: true,
                data: equipo,
                message: 'Equipo actualizado exitosamente'
            });

        } catch (error) {
            console.error('Error al actualizar equipo:', error);
            res.status(400).json({
                success: false,
                message: error.message || 'Error al actualizar equipo'
            });
        }
    }

    async desactivarEquipo(req, res) {
        try {
            const {id} = req.params;
            const {motivo} = req.body;
            const desactivadoPor = req.user.id;

            await EquipoService.desactivarEquipo(
                parseInt(id),
                motivo || 'Desactivación manual',
                desactivadoPor
            );

            res.json({
                success: true,
                message: 'Equipo desactivado exitosamente'
            });

        } catch (error) {
            console.error('Error al desactivar equipo:', error);
            res.status(400).json({
                success: false,
                message: error.message || 'Error al desactivar equipo'
            });
        }
    }

    async obtenerJerarquia(req, res) {
        try {
            const {turnoId} = req.params;

            const jerarquia = await EquipoService.obtenerJerarquiaCompleta(parseInt(turnoId));

            res.json({
                success: true,
                data: jerarquia
            });

        } catch (error) {
            console.error('Error al obtener jerarquía:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error al obtener jerarquía'
            });
        }
    }

    async obtenerEstadisticas(req, res) {
        try {
            const {turnoId} = req.query;

            const estadisticas = await EquipoService.obtenerEstadisticasEquipo(
                turnoId ? parseInt(turnoId) : null
            );

            res.json({
                success: true,
                data: estadisticas
            });

        } catch (error) {
            console.error('Error al obtener estadísticas:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error al obtener estadísticas'
            });
        }
    }
}

module.exports = new EquipoController();