const HistorialService = require('../services/historialService');

class HistorialController {
    async obtenerHistorialPorRegistro(req, res) {
        try {
            const {tabla, registroId} = req.params;
            const {limite = 50} = req.query;

            const historial = await HistorialService.obtenerHistorialPorRegistro(
                tabla,
                parseInt(registroId),
                parseInt(limite)
            );

            res.json({
                success: true,
                data: historial,
                total: historial.length
            });

        } catch (error) {
            console.error('Error al obtener historial:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error al obtener historial'
            });
        }
    }

    async obtenerHistorialPorUsuario(req, res) {
        try {
            const {usuarioId} = req.params;
            const {limite = 100} = req.query;

            const historial = await HistorialService.obtenerHistorialPorUsuario(
                parseInt(usuarioId),
                parseInt(limite)
            );

            res.json({
                success: true,
                data: historial,
                total: historial.length
            });

        } catch (error) {
            console.error('Error al obtener historial por usuario:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error al obtener historial por usuario'
            });
        }
    }

    async obtenerHistorialPorFecha(req, res) {
        try {
            const {fechaInicio, fechaFin} = req.query;
            const {limite = 200} = req.query;

            if (!fechaInicio || !fechaFin) {
                return res.status(400).json({
                    success: false,
                    message: 'fechaInicio y fechaFin son requeridos'
                });
            }

            const historial = await HistorialService.obtenerHistorialPorFecha(
                new Date(fechaInicio),
                new Date(fechaFin),
                parseInt(limite)
            );

            res.json({
                success: true,
                data: historial,
                total: historial.length
            });

        } catch (error) {
            console.error('Error al obtener historial por fecha:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error al obtener historial por fecha'
            });
        }
    }

    async obtenerEstadisticasActividad(req, res) {
        try {
            const {fechaInicio, fechaFin} = req.query;

            if (!fechaInicio || !fechaFin) {
                return res.status(400).json({
                    success: false,
                    message: 'fechaInicio y fechaFin son requeridos'
                });
            }

            const estadisticas = await HistorialService.obtenerEstadisticasActividad(
                new Date(fechaInicio),
                new Date(fechaFin)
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

module.exports = new HistorialController();