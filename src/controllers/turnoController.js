const db = require('../models');

class TurnoController {
    async obtenerTurnos(req, res) {
        try {
            const {activo = true} = req.query;

            const turnos = await db.Turno.findAll({
                where: activo !== undefined ? {activo: activo === 'true'} : {},
                order: [['nombre', 'ASC']]
            });

            res.json({
                success: true,
                data: turnos,
                total: turnos.length
            });

        } catch (error) {
            console.error('Error al obtener turnos:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error al obtener turnos'
            });
        }
    }

    async obtenerTurno(req, res) {
        try {
            const {id} = req.params;

            const turno = await db.Turno.findByPk(parseInt(id), {
                include: [
                    {
                        model: db.Asignacion,
                        where: {activo: true},
                        required: false,
                        include: [
                            {model: db.Usuario},
                            {model: db.Rol}
                        ]
                    }
                ]
            });

            if (!turno) {
                return res.status(404).json({
                    success: false,
                    message: 'Turno no encontrado'
                });
            }

            res.json({
                success: true,
                data: turno
            });

        } catch (error) {
            console.error('Error al obtener turno:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error al obtener turno'
            });
        }
    }

    async crearTurno(req, res) {
        try {
            const {nombre, hora_inicio, hora_fin} = req.body;

            const turno = await db.Turno.create({
                nombre,
                hora_inicio,
                hora_fin
            });

            res.status(201).json({
                success: true,
                data: turno,
                message: 'Turno creado exitosamente'
            });

        } catch (error) {
            console.error('Error al crear turno:', error);
            res.status(400).json({
                success: false,
                message: error.message || 'Error al crear turno'
            });
        }
    }

    async actualizarTurno(req, res) {
        try {
            const {id} = req.params;
            const {nombre, hora_inicio, hora_fin, activo} = req.body;

            const turno = await db.Turno.findByPk(parseInt(id));

            if (!turno) {
                return res.status(404).json({
                    success: false,
                    message: 'Turno no encontrado'
                });
            }

            await turno.update({
                nombre: nombre || turno.nombre,
                hora_inicio: hora_inicio || turno.hora_inicio,
                hora_fin: hora_fin || turno.hora_fin,
                activo: activo !== undefined ? activo : turno.activo
            });

            res.json({
                success: true,
                data: turno,
                message: 'Turno actualizado exitosamente'
            });

        } catch (error) {
            console.error('Error al actualizar turno:', error);
            res.status(400).json({
                success: false,
                message: error.message || 'Error al actualizar turno'
            });
        }
    }
}

module.exports = new TurnoController();