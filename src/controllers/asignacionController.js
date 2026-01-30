const AsignacionService = require('../services/asignacionService');
const {validationResult} = require('express-validator');

class AsignacionController {
    async crearAsignacion(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Datos de entrada inválidos',
                    errors: errors.array()
                });
            }

            const {
                usuarioId,
                rolId,
                turnoId,
                supervisorId,
                motivo
            } = req.body;

            const creadoPor = req.user.id;

            const asignacion = await AsignacionService.asignarUsuarioARol({
                usuarioId,
                rolId,
                turnoId,
                supervisorId,
                motivo
            }, creadoPor);

            res.status(201).json({
                success: true,
                data: asignacion,
                message: 'Asignación creada exitosamente'
            });

        } catch (error) {
            console.error('Error al crear asignación:', error);
            res.status(400).json({
                success: false,
                message: error.message || 'Error al crear asignación'
            });
        }
    }

    async obtenerAsignaciones(req, res) {
        try {
            const {turnoId, rolId, usuarioId, activo = true} = req.query;
            let asignaciones;

            if (usuarioId) {
                asignaciones = await AsignacionService.obtenerAsignacionesPorUsuario(
                    parseInt(usuarioId), activo === 'true'
                );
            } else if (turnoId) {
                asignaciones = await AsignacionService.obtenerAsignacionesPorTurno(
                    parseInt(turnoId), rolId ? parseInt(rolId) : null
                );
            } else {
                asignaciones = await AsignacionService.obtenerTodasLasAsignaciones(
                    activo === 'true'
                );
            }

            res.json({
                success: true,
                data: asignaciones,
                total: asignaciones.length
            });

        } catch (error) {
            console.error('Error al obtener asignaciones:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error al obtener asignaciones'
            });
        }
    }

    async obtenerAsignacion(req, res) {
        try {
            const {id} = req.params;

            const asignacion = await AsignacionService.obtenerAsignacionCompleta(parseInt(id));

            if (!asignacion) {
                return res.status(404).json({
                    success: false,
                    message: 'Asignación no encontrada'
                });
            }

            res.json({
                success: true,
                data: asignacion
            });

        } catch (error) {
            console.error('Error al obtener asignación:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error al obtener asignación'
            });
        }
    }

    async cambiarRol(req, res) {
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
            const {nuevoRolId, motivo} = req.body;
            const cambiadoPor = req.user.id;

            const nuevaAsignacion = await AsignacionService.cambiarRol(
                parseInt(id),
                parseInt(nuevoRolId),
                motivo,
                cambiadoPor
            );

            res.json({
                success: true,
                data: nuevaAsignacion,
                message: 'Rol cambiado exitosamente'
            });

        } catch (error) {
            console.error('Error al cambiar rol:', error);
            res.status(400).json({
                success: false,
                message: error.message || 'Error al cambiar rol'
            });
        }
    }

    async reasignarSupervisor(req, res) {
        try {
            const {id} = req.params;
            const {nuevoSupervisorId, motivo} = req.body;
            const reasignadoPor = req.user.id;

            const asignacion = await AsignacionService.reasignarSupervisor(
                parseInt(id),
                parseInt(nuevoSupervisorId),
                motivo,
                reasignadoPor
            );

            res.json({
                success: true,
                data: asignacion,
                message: 'Supervisor reasignado exitosamente'
            });

        } catch (error) {
            console.error('Error al reasignar supervisor:', error);
            res.status(400).json({
                success: false,
                message: error.message || 'Error al reasignar supervisor'
            });
        }
    }

    async desactivarAsignacion(req, res) {
        try {
            const {id} = req.params;
            const {motivo} = req.body;
            const desactivadoPor = req.user.id;

            await AsignacionService.desactivarAsignacion(
                parseInt(id),
                motivo || 'Desactivación manual',
                desactivadoPor
            );

            res.json({
                success: true,
                message: 'Asignación desactivada exitosamente'
            });

        } catch (error) {
            console.error('Error al desactivar asignación:', error);
            res.status(400).json({
                success: false,
                message: error.message || 'Error al desactivar asignación'
            });
        }
    }

    async obtenerSubordinados(req, res) {
        try {
            const {id} = req.params;

            const subordinados = await AsignacionService.obtenerSubordinados(parseInt(id));

            res.json({
                success: true,
                data: subordinados,
                total: subordinados.length
            });

        } catch (error) {
            console.error('Error al obtener subordinados:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error al obtener subordinados'
            });
        }
    }

    async obtenerCapacidad(req, res) {
        try {
            const {id} = req.params;

            const capacidad = await AsignacionService.obtenerCapacidadDisponible(parseInt(id));

            if (!capacidad) {
                return res.status(404).json({
                    success: false,
                    message: 'Asignación no encontrada'
                });
            }

            res.json({
                success: true,
                data: capacidad
            });

        } catch (error) {
            console.error('Error al obtener capacidad:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error al obtener capacidad'
            });
        }
    }
}

module.exports = new AsignacionController();