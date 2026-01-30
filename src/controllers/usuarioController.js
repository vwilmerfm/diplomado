const db = require('../models');

class UsuarioController {
    async obtenerUsuarios(req, res) {
        try {
            const {activo = true, rol} = req.query;

            let whereClause = {};
            let include = [];

            if (activo !== undefined) {
                whereClause.activo = activo === 'true';
            }

            if (rol) {
                include.push({
                    model: db.Asignacion,
                    include: [{
                        model: db.Rol,
                        where: {nombre: rol}
                    }],
                    where: {activo: true},
                    required: true
                });
            }

            const usuarios = await db.Usuario.findAll({
                where: whereClause,
                include,
                order: [['nombre', 'ASC']]
            });

            res.json({
                success: true,
                data: usuarios,
                total: usuarios.length
            });

        } catch (error) {
            console.error('Error al obtener usuarios:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error al obtener usuarios'
            });
        }
    }

    async obtenerUsuario(req, res) {
        try {
            const {id} = req.params;

            const usuario = await db.Usuario.findByPk(parseInt(id), {
                include: [
                    {
                        model: db.Asignacion,
                        where: {activo: true},
                        required: false,
                        include: [
                            {model: db.Rol},
                            {model: db.Turno}
                        ]
                    }
                ]
            });

            if (!usuario) {
                return res.status(404).json({
                    success: false,
                    message: 'Usuario no encontrado'
                });
            }

            res.json({
                success: true,
                data: usuario
            });

        } catch (error) {
            console.error('Error al obtener usuario:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error al obtener usuario'
            });
        }
    }

    async crearUsuario(req, res) {
        try {
            const {nombre, email, telefono} = req.body;

            // Verificar si el email ya existe
            const usuarioExistente = await db.Usuario.findOne({
                where: {email}
            });

            if (usuarioExistente) {
                return res.status(400).json({
                    success: false,
                    message: 'El email ya está registrado'
                });
            }

            const usuario = await db.Usuario.create({
                nombre,
                email,
                telefono
            });

            res.status(201).json({
                success: true,
                data: usuario,
                message: 'Usuario creado exitosamente'
            });

        } catch (error) {
            console.error('Error al crear usuario:', error);
            res.status(400).json({
                success: false,
                message: error.message || 'Error al crear usuario'
            });
        }
    }

    async actualizarUsuario(req, res) {
        try {
            const {id} = req.params;
            const {nombre, email, telefono, activo} = req.body;

            const usuario = await db.Usuario.findByPk(parseInt(id));

            if (!usuario) {
                return res.status(404).json({
                    success: false,
                    message: 'Usuario no encontrado'
                });
            }

            // Verificar email único si se está cambiando
            if (email && email !== usuario.email) {
                const emailExistente = await db.Usuario.findOne({
                    where: {
                        email,
                        id: {[db.Sequelize.Op.ne]: id}
                    }
                });

                if (emailExistente) {
                    return res.status(400).json({
                        success: false,
                        message: 'El email ya está en uso'
                    });
                }
            }

            await usuario.update({
                nombre: nombre || usuario.nombre,
                email: email || usuario.email,
                telefono: telefono || usuario.telefono,
                activo: activo !== undefined ? activo : usuario.activo,
                updated_at: new Date()
            });

            res.json({
                success: true,
                data: usuario,
                message: 'Usuario actualizado exitosamente'
            });

        } catch (error) {
            console.error('Error al actualizar usuario:', error);
            res.status(400).json({
                success: false,
                message: error.message || 'Error al actualizar usuario'
            });
        }
    }
}

module.exports = new UsuarioController();