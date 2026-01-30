const db = require('../models');
const {Op} = require('sequelize');
const HistorialService = require('./historialService');

class AsignacionService {
    constructor() {
        this.ROLES = {
            ESPECIALISTA: 1,
            JEFE_TURNO: 2,
            SUPERVISOR: 3,
            CODIFICADOR: 4
        };
    }

    async asignarUsuarioARol(datosAsignacion, creadoPor) {
        const {
            usuarioId,
            rolId,
            turnoId,
            supervisorId,
            motivo
        } = datosAsignacion;

        const transaction = await db.sequelize.transaction();

        try {
            // Validar que el usuario no tenga el rol activo en el mismo turno
            await this.validarAsignacionExistente(usuarioId, rolId, turnoId);

            // Validar jerarquía si aplica
            if (supervisorId) {
                await this.validarJerarquia(rolId, supervisorId, turnoId);
            }

            // Obtener especialista responsable
            const especialistaId = await this.obtenerEspecialistaResponsable(turnoId, supervisorId, rolId);

            // Crear asignación
            const asignacion = await db.Asignacion.create({
                usuario_id: usuarioId,
                rol_id: rolId,
                turno_id: turnoId,
                supervisor_id: supervisorId,
                especialista_id: especialistaId,
                creado_por: creadoPor,
                motivo_cambio: motivo
            }, {transaction});

            // Registrar en historial
            await HistorialService.registrar({
                accion: 'asignacion_rol',
                tabla_afectada: 'asignaciones',
                registro_id: asignacion.id,
                usuario_nuevo: usuarioId,
                datos_nuevos: asignacion.toJSON(),
                motivo: motivo || 'Nueva asignación de rol',
                realizado_por: creadoPor
            }, transaction);

            await transaction.commit();
            return await this.obtenerAsignacionCompleta(asignacion.id);

        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    }

    async obtenerAsignacionCompleta(asignacionId) {
        return await db.Asignacion.findByPk(asignacionId, {
            include: [
                {model: db.Usuario},
                {model: db.Rol},
                {model: db.Turno},
                {
                    model: db.Asignacion,
                    as: 'Supervisor',
                    include: [
                        {model: db.Usuario},
                        {model: db.Rol}
                    ]
                },
                {
                    model: db.Asignacion,
                    as: 'Especialista',
                    include: [
                        {model: db.Usuario},
                        {model: db.Rol}
                    ]
                },
                {
                    model: db.Asignacion,
                    as: 'Subordinados',
                    where: {activo: true},
                    required: false,
                    include: [
                        {model: db.Usuario},
                        {model: db.Rol}
                    ]
                }
            ]
        });
    }

    async obtenerAsignacionesPorTurno(turnoId, rolId = null) {
        const whereClause = {
            turno_id: turnoId,
            activo: true
        };

        if (rolId) {
            whereClause.rol_id = rolId;
        }

        return await db.Asignacion.findAll({
            where: whereClause,
            include: [
                {model: db.Usuario},
                {model: db.Rol},
                {
                    model: db.Asignacion,
                    as: 'Supervisor',
                    include: [{model: db.Usuario}]
                }
            ],
            order: [
                [{model: db.Rol}, 'nivel_jerarquico', 'ASC'],
                [{model: db.Usuario}, 'nombre', 'ASC']
            ]
        });
    }

    async obtenerSubordinados(supervisorAsignacionId) {
        return await db.Asignacion.findAll({
            where: {
                supervisor_id: supervisorAsignacionId,
                activo: true
            },
            include: [
                {model: db.Usuario},
                {model: db.Rol},
                {model: db.Turno}
            ]
        });
    }

    async cambiarRol(asignacionId, nuevoRolId, motivo, cambiadoPor) {
        const transaction = await db.sequelize.transaction();

        try {
            const asignacionAnterior = await db.Asignacion.findByPk(asignacionId);

            if (!asignacionAnterior || !asignacionAnterior.activo) {
                throw new Error('Asignación no encontrada o ya inactiva');
            }

            // Desactivar asignación actual
            await db.Asignacion.update({
                activo: false,
                fecha_fin: new Date(),
                motivo_cambio: `Cambio de rol: ${motivo}`
            }, {
                where: {id: asignacionId},
                transaction
            });

            // Crear nueva asignación
            const nuevaAsignacion = await db.Asignacion.create({
                usuario_id: asignacionAnterior.usuario_id,
                rol_id: nuevoRolId,
                turno_id: asignacionAnterior.turno_id,
                supervisor_id: asignacionAnterior.supervisor_id,
                especialista_id: asignacionAnterior.especialista_id,
                creado_por: cambiadoPor,
                motivo_cambio: `Cambio de rol: ${motivo}`
            }, {transaction});

            // Registrar cambio
            await HistorialService.registrar({
                accion: 'cambio_rol',
                tabla_afectada: 'asignaciones',
                registro_id: nuevaAsignacion.id,
                usuario_anterior: asignacionAnterior.usuario_id,
                usuario_nuevo: asignacionAnterior.usuario_id,
                datos_anteriores: asignacionAnterior.toJSON(),
                datos_nuevos: nuevaAsignacion.toJSON(),
                motivo,
                realizado_por: cambiadoPor
            }, transaction);

            await transaction.commit();
            return await this.obtenerAsignacionCompleta(nuevaAsignacion.id);

        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    }

    async reasignarSupervisor(asignacionId, nuevoSupervisorId, motivo, reasignadoPor) {
        const transaction = await db.sequelize.transaction();

        try {
            const asignacion = await db.Asignacion.findByPk(asignacionId);

            if (!asignacion || !asignacion.activo) {
                throw new Error('Asignación no encontrada');
            }

            // Validar nuevo supervisor
            const nuevoSupervisor = await db.Asignacion.findByPk(nuevoSupervisorId);
            if (!nuevoSupervisor) {
                throw new Error('Nuevo supervisor no encontrado');
            }

            const datosAnteriores = asignacion.toJSON();

            // Actualizar asignación
            await db.Asignacion.update({
                supervisor_id: nuevoSupervisorId,
                turno_id: nuevoSupervisor.turno_id, // Hereda el turno
                motivo_cambio: motivo
            }, {
                where: {id: asignacionId},
                transaction
            });

            const asignacionActualizada = await db.Asignacion.findByPk(asignacionId);

            // Registrar cambio
            await HistorialService.registrar({
                accion: 'reasignacion_supervisor',
                tabla_afectada: 'asignaciones',
                registro_id: asignacionId,
                datos_anteriores: datosAnteriores,
                datos_nuevos: asignacionActualizada.toJSON(),
                motivo,
                realizado_por: reasignadoPor
            }, transaction);

            await transaction.commit();
            return await this.obtenerAsignacionCompleta(asignacionId);

        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    }

    async desactivarAsignacion(asignacionId, motivo, desactivadoPor) {
        const transaction = await db.sequelize.transaction();

        try {
            const asignacion = await db.Asignacion.findByPk(asignacionId);

            if (!asignacion) {
                throw new Error('Asignación no encontrada');
            }

            // Verificar subordinados activos
            const subordinados = await this.obtenerSubordinados(asignacionId);
            if (subordinados.length > 0) {
                throw new Error('No se puede desactivar: tiene subordinados activos');
            }

            const datosAnteriores = asignacion.toJSON();

            await db.Asignacion.update({
                activo: false,
                fecha_fin: new Date(),
                motivo_cambio: motivo
            }, {
                where: {id: asignacionId},
                transaction
            });

            await HistorialService.registrar({
                accion: 'desactivacion_asignacion',
                tabla_afectada: 'asignaciones',
                registro_id: asignacionId,
                datos_anteriores: datosAnteriores,
                datos_nuevos: {...datosAnteriores, activo: false},
                motivo,
                realizado_por: desactivadoPor
            }, transaction);

            await transaction.commit();
            return true;

        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    }

    async validarAsignacionExistente(usuarioId, rolId, turnoId) {
        const asignacionExistente = await db.Asignacion.findOne({
            where: {
                usuario_id: usuarioId,
                rol_id: rolId,
                turno_id: turnoId,
                activo: true
            }
        });

        if (asignacionExistente) {
            throw new Error('El usuario ya tiene este rol asignado en el turno');
        }

        // Validar que jefe de turno no esté en otro turno
        if (rolId === this.ROLES.JEFE_TURNO) {
            const jefeEnOtroTurno = await db.Asignacion.findOne({
                where: {
                    usuario_id: usuarioId,
                    rol_id: rolId,
                    turno_id: {[Op.ne]: turnoId},
                    activo: true
                }
            });

            if (jefeEnOtroTurno) {
                throw new Error('El usuario ya es jefe en otro turno');
            }
        }
    }

    async validarJerarquia(rolId, supervisorId, turnoId) {
        const supervisor = await db.Asignacion.findByPk(supervisorId, {
            include: [{model: db.Rol}]
        });

        if (!supervisor || !supervisor.activo) {
            throw new Error('Supervisor no válido');
        }

        // Validar niveles jerárquicos
        const rolNivel = await db.Rol.findByPk(rolId);

        if (supervisor.Rol.nivel_jerarquico >= rolNivel.nivel_jerarquico) {
            throw new Error('El supervisor debe tener un nivel jerárquico menor');
        }

        // Validar mismo turno
        if (supervisor.turno_id !== turnoId) {
            throw new Error('El supervisor debe pertenecer al mismo turno');
        }
    }

    async obtenerEspecialistaResponsable(turnoId, supervisorId, rolId) {
        // Si es especialista, se auto-referencia
        if (rolId === this.ROLES.ESPECIALISTA) {
            return null;
        }

        // Si tiene supervisor, obtener su especialista
        if (supervisorId) {
            const supervisor = await db.Asignacion.findByPk(supervisorId);
            return supervisor.especialista_id;
        }

        // Buscar especialista por turno
        const especialista = await db.Asignacion.findOne({
            where: {
                turno_id: turnoId,
                rol_id: this.ROLES.ESPECIALISTA,
                activo: true
            }
        });

        return especialista ? especialista.id : null;
    }

    async obtenerCapacidadDisponible(asignacionId) {
        const asignacion = await db.Asignacion.findByPk(asignacionId, {
            include: [{model: db.Rol}]
        });

        if (!asignacion) return null;

        const subordinados = await this.obtenerSubordinados(asignacionId);

        let capacidadMaxima;
        switch (asignacion.rol_id) {
            case this.ROLES.ESPECIALISTA:
                capacidadMaxima = 10; // Máximo jefes
                break;
            case this.ROLES.JEFE_TURNO:
                capacidadMaxima = 5; // Máximo supervisores
                break;
            case this.ROLES.SUPERVISOR:
                capacidadMaxima = 10; // Máximo codificadores
                break;
            default:
                capacidadMaxima = 0;
        }

        return {
            capacidad_maxima: capacidadMaxima,
            subordinados_actuales: subordinados.length,
            capacidad_disponible: capacidadMaxima - subordinados.length
        };
    }
}

module.exports = new AsignacionService();