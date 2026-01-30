const EmergenciaService = require('../services/emergenciaService');
const {validationResult} = require('express-validator');

class EmergenciaController {
    async manejarEmergenciaSupervisor(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Datos de entrada inválidos',
                    errors: errors.array()
                });
            }

            const {supervisorAsignacionId, motivo} = req.body;
            const gestionadoPor = req.user.id;

            const resultado = await EmergenciaService.manejarEmergenciaSupervisor(
                parseInt(supervisorAsignacionId),
                motivo,
                gestionadoPor
            );

            res.json({
                success: true,
                data: resultado,
                message: 'Emergencia de supervisor gestionada exitosamente'
            });

        } catch (error) {
            console.error('Error al manejar emergencia de supervisor:', error);
            res.status(400).json({
                success: false,
                message: error.message || 'Error al manejar emergencia de supervisor'
            });
        }
    }

    async manejarEmergenciaJefe(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Datos de entrada inválidos',
                    errors: errors.array()
                });
            }

            const {jefeAsignacionId, motivo} = req.body;
            const gestionadoPor = req.user.id;

            const resultado = await EmergenciaService.manejarEmergenciaJefe(
                parseInt(jefeAsignacionId),
                motivo,
                gestionadoPor
            );

            res.json({
                success: true,
                data: resultado,
                message: 'Emergencia de jefe gestionada exitosamente'
            });

        } catch (error) {
            console.error('Error al manejar emergencia de jefe:', error);
            res.status(400).json({
                success: false,
                message: error.message || 'Error al manejar emergencia de jefe'
            });
        }
    }

    async moverCodificador(req, res) {
        try {
            const {codificadorId, nuevoSupervisorId, motivo} = req.body;
            const movidoPor = req.user.id;

            const resultado = await EmergenciaService.moverCodificadorAOtroSupervisor(
                parseInt(codificadorId),
                parseInt(nuevoSupervisorId),
                motivo,
                movidoPor
            );

            res.json({
                success: true,
                data: resultado,
                message: 'Codificador movido exitosamente'
            });

        } catch (error) {
            console.error('Error al mover codificador:', error);
            res.status(400).json({
                success: false,
                message: error.message || 'Error al mover codificador'
            });
        }
    }

    async moverSupervisor(req, res) {
        try {
            const {supervisorId, nuevoJefeId, motivo} = req.body;
            const movidoPor = req.user.id;

            const resultado = await EmergenciaService.moverSupervisorAOtroJefe(
                parseInt(supervisorId),
                parseInt(nuevoJefeId),
                motivo,
                movidoPor
            );

            res.json({
                success: true,
                data: resultado,
                message: 'Supervisor y su equipo movidos exitosamente'
            });

        } catch (error) {
            console.error('Error al mover supervisor:', error);
            res.status(400).json({
                success: false,
                message: error.message || 'Error al mover supervisor'
            });
        }
    }

    async obtenerDisponibilidad(req, res) {
        try {
            const {turnoId} = req.params;

            const disponibilidad = {
                supervisores_disponibles: await EmergenciaService.buscarSupervisorDisponible(parseInt(turnoId)),
                jefes_disponibles: await EmergenciaService.buscarJefeDisponible(null, parseInt(turnoId))
            };

            res.json({
                success: true,
                data: disponibilidad
            });

        } catch (error) {
            console.error('Error al obtener disponibilidad:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error al obtener disponibilidad'
            });
        }
    }
}

module.exports = new EmergenciaController();