const db = require('../models');
const {Op} = require('sequelize');
const AsignacionService = require('./asignacionService');
const HistorialService = require('./historialService');

class EquipoService {
    constructor() {
        this.ROLES = {
            ESPECIALISTA: 1,
            JEFE_TURNO: 2,
            SUPERVISOR: 3,
            CODIFICADOR: 4
        };
    }

    async crearEquipo(datosEquipo, creadoPor) {
        const {
            nombre,
            turnoId,
            especialistaId,
            jefeId,
            supervisorId
        } = datosEquipo;

        const transaction = await db.sequelize.transaction();

        try {
            // Validar que las asignaciones existan y sean del rol correcto
            await this.validarAsignacionesEquipo(especialistaId, jefeId, supervisorId, turnoId);

            // Crear equipo
            const equipo = await db.Equipo.create({
                nombre,
                turno_id: turnoId,
                especialista_asignacion_id: especialistaId,
                jefe_asignacion_id: jefeId,
                supervisor_asignacion_id: supervisorId
            }, {transaction});

            // Registrar en historial
            await HistorialService.registrar({
                accion: 'creacion_equipo',
                tabla_afectada: 'equipos',
                registro_id: equipo.id,
                datos_nuevos: equipo.toJSON(),
                motivo: 'Creación de nuevo equipo',
                realizado_por: creadoPor
            }, transaction);

            await transaction.commit();
            return await this.obtenerEquipoCompleto(equipo.id);

        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    }

    async obtenerEquipoCompleto(equipoId) {
        return await db.Equipo.findByPk(equipoId, {
            include: [
                {
                    model: db.Turno
                },
                {
                    model: db.Asignacion,
                    as: 'EspecialistaAsignacion',
                    include: [
                        {model: db.Usuario},
                        {model: db.Rol}
                    ]
                },
                {
                    model: db.Asignacion,
                    as: 'JefeAsignacion',
                    include: [
                        {model: db.Usuario},
                        {model: db.Rol}
                    ]
                },
                {
                    model: db.Asignacion,
                    as: 'SupervisorAsignacion',
                    include: [
                        {model: db.Usuario},
                        {model: db.Rol},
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
                }
            ]
        });
    }

    async obtenerEquiposPorTurno(turnoId) {
        return await db.Equipo.findAll({
            where: {
                turno_id: turnoId,
                activo: true
            },
            include: [
                {
                    model: db.Asignacion,
                    as: 'EspecialistaAsignacion',
                    include: [{model: db.Usuario}]
                },
                {
                    model: db.Asignacion,
                    as: 'JefeAsignacion',
                    include: [{model: db.Usuario}]
                },
                {
                    model: db.Asignacion,
                    as: 'SupervisorAsignacion',
                    include: [{model: db.Usuario}]
                }
            ]
        });
    }

    async obtenerJerarquiaCompleta(turnoId) {
        const query = `
      WITH RECURSIVE jerarquia AS (
        -- Nivel raíz: Especialistas
        SELECT 
          a.id,
          a.usuario_id,
          u.nombre as usuario_nombre,
          r.nombre as rol,
          r.nivel_jerarquico,
          a.supervisor_id,
          a.turno_id,
          0 as nivel,
          CAST(a.id AS TEXT) as path,
          ARRAY[a.id] as path_array
        FROM asignaciones a
        JOIN usuarios u ON a.usuario_id = u.id
        JOIN roles r ON a.rol_id = r.id
        WHERE a.turno_id = :turnoId 
          AND a.rol_id = 1 
          AND a.activo = TRUE
        
        UNION ALL
        
        -- Niveles subordinados
        SELECT 
          a.id,
          a.usuario_id,
          u.nombre as usuario_nombre,
          r.nombre as rol,
          r.nivel_jerarquico,
          a.supervisor_id,
          a.turno_id,
          j.nivel + 1,
          j.path || '>' || a.id,
          j.path_array || a.id
        FROM asignaciones a
        JOIN usuarios u ON a.usuario_id = u.id
        JOIN roles r ON a.rol_id = r.id
        JOIN jerarquia j ON a.supervisor_id = j.id
        WHERE a.activo = TRUE
          AND NOT a.id = ANY(j.path_array) -- Evitar ciclos
      )
      SELECT 
        id,
        usuario_id,
        usuario_nombre,
        rol,
        nivel_jerarquico,
        supervisor_id,
        nivel,
        path
      FROM jerarquia 
      ORDER BY nivel, nivel_jerarquico, usuario_nombre;
    `;

        return await db.sequelize.query(query, {
            replacements: {turnoId},
            type: db.Sequelize.QueryTypes.SELECT
        });
    }

    async obtenerEstadisticasEquipo(turnoId) {
        const query = `
      SELECT 
        r.nombre as rol,
        r.nivel_jerarquico,
        COUNT(a.id) as total_asignaciones,
        COUNT(CASE WHEN a.activo = TRUE THEN 1 END) as activos,
        COUNT(CASE WHEN a.activo = FALSE THEN 1 END) as inactivos,
        AVG(CASE WHEN a.activo = TRUE AND a.fecha_asignacion IS NOT NULL 
            THEN EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - a.fecha_asignacion))/86400 
            END) as dias_promedio_asignacion
      FROM roles r
      LEFT JOIN asignaciones a ON r.id = a.rol_id 
        AND (a.turno_id = :turnoId OR :turnoId IS NULL)
      WHERE r.activo = TRUE
      GROUP BY r.id, r.nombre, r.nivel_jerarquico
      ORDER BY r.nivel_jerarquico;
    `;

        return await db.sequelize.query(query, {
            replacements: {turnoId},
            type: db.Sequelize.QueryTypes.SELECT
        });
    }

    async validarAsignacionesEquipo(especialistaId, jefeId, supervisorId, turnoId) {
        // Validar especialista
        const especialista = await db.Asignacion.findByPk(especialistaId, {
            include: [{model: db.Rol}]
        });

        if (!especialista || especialista.Rol.nivel_jerarquico !== 1) {
            throw new Error('Especialista no válido');
        }

        // Validar jefe
        const jefe = await db.Asignacion.findByPk(jefeId, {
            include: [{model: db.Rol}]
        });

        if (!jefe || jefe.Rol.nivel_jerarquico !== 2 || jefe.turno_id !== turnoId) {
            throw new Error('Jefe de turno no válido o no pertenece al turno');
        }

        // Validar supervisor
        const supervisor = await db.Asignacion.findByPk(supervisorId, {
            include: [{model: db.Rol}]
        });

        if (!supervisor || supervisor.Rol.nivel_jerarquico !== 3 || supervisor.turno_id !== turnoId) {
            throw new Error('Supervisor no válido o no pertenece al turno');
        }

        // Validar jerarquía: supervisor debe reportar al jefe
        if (supervisor.supervisor_id !== jefeId) {
            throw new Error('El supervisor no reporta al jefe especificado');
        }

        return true;
    }

    async actualizarEquipo(equipoId, datosActualizacion, actualizadoPor) {
        const transaction = await db.sequelize.transaction();

        try {
            const equipoAnterior = await db.Equipo.findByPk(equipoId);

            if (!equipoAnterior) {
                throw new Error('Equipo no encontrado');
            }

            // Actualizar equipo
            await db.Equipo.update(datosActualizacion, {
                where: {id: equipoId},
                transaction
            });

            const equipoNuevo = await db.Equipo.findByPk(equipoId);

            // Registrar cambio
            await HistorialService.registrar({
                accion: 'actualizacion_equipo',
                tabla_afectada: 'equipos',
                registro_id: equipoId,
                datos_anteriores: equipoAnterior.toJSON(),
                datos_nuevos: equipoNuevo.toJSON(),
                motivo: 'Actualización de equipo',
                realizado_por: actualizadoPor
            }, transaction);

            await transaction.commit();
            return await this.obtenerEquipoCompleto(equipoId);

        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    }

    async desactivarEquipo(equipoId, motivo, desactivadoPor) {
        const transaction = await db.sequelize.transaction();

        try {
            const equipo = await db.Equipo.findByPk(equipoId);

            if (!equipo) {
                throw new Error('Equipo no encontrado');
            }

            await db.Equipo.update(
                {activo: false},
                {where: {id: equipoId}, transaction}
            );

            await HistorialService.registrar({
                accion: 'desactivacion_equipo',
                tabla_afectada: 'equipos',
                registro_id: equipoId,
                datos_anteriores: equipo.toJSON(),
                datos_nuevos: {...equipo.toJSON(), activo: false},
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
}

module.exports = new EquipoService();