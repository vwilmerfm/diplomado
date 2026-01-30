const db = require('../models');

class RolController {
    async obtenerRoles(req, res) {
        try {
            const {activo = true} = req.query;

            const roles = await db.Rol.findAll({
                where: activo !== undefined ? {activo: activo === 'true'} : {},
                order: [['nivel_jerarquico', 'ASC']]
            });

            res.json({
                success: true,
                data: roles,
                total: roles.length
            });

        } catch (error) {
            console.error('Error al obtener roles:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error al obtener roles'
            });
        }
    }

    async obtenerRol(req, res) {
        try {
            const {id} = req.params;

            const rol = await db.Rol.findByPk(parseInt(id));

            if (!rol) {
                return res.status(404).json({
                    success: false,
                    message: 'Rol no encontrado'
                });
            }

            res.json({
                success: true,
                data: rol
            });

        } catch (error) {
            console.error('Error al obtener rol:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error al obtener rol'
            });
        }
    }
}

module.exports = new RolController();