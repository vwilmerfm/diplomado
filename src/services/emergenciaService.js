const db = require('../models');
const {Op} = require('sequelize');
const AsignacionService = require('./asignacionService');
const HistorialService = require('./historialService');

class EmergenciaService {
    constructor() {
        this.ROLES = {
            ESPECIALISTA: 1,
            JEFE_TURNO: 2,
            SUPERVISOR: 3,
            CODIFICADOR: 4
        };
    }

    async manejarEmergenciaSupervisor(supervisorAsignacionId, motivo, gestionadoPor) {
        const transaction = await db.sequelize.transaction();

        try {
            // Obtener supervisor y su información
            const supervisorAsignacion = await db.Asignacion.findByPk(supervisorAsignacionId, {
                include: [
                    {model: db.Usuario},
                    {model: db.Turno},
                    {model: db.Rol}
                ]
            });

            if (!supervisorAsignacion || !supervisorAsignacion.activo) {
                throw new Error('Supervisor no encontrado o inactivo');
            }

            const turnoId = supervisorAsignacion.turno_id;

            // Obtener codificadores del supervisor
            const codificadores = await AsignacionService.obtenerSubordinados(supervisorAsignacionId);

            let nuevoSupervisorAsignacion;
            let tipoSolucion;

            // 1. Buscar supervisor disponible
            nuevoSupervisorAsignacion = await this.buscarSupervisorDisponible(turnoId);
            tipoSolucion = 'supervisor_disponible';

            if (!nuevoSupervisorAsignacion) {
                // 2. Promover jefe a supervisor temporal
                nuevoSupervisorAsignacion = await this.promoverJefeASupervisor(turnoId, gestionadoPor, transaction);
                tipoSolucion = 'jefe_promovido';
            }

            if (!nuevoSupervisorAsignacion) {
                // 3. Especialista asume control
                nuevoSupervisorAsignacion = await this.especialistaAsumeSupervisor(turnoId, gestionadoPor, transaction);
                tipoSolucion = 'especialista_asume';
            }

            if (!nuevoSupervisorAsignacion) {
                throw new Error('No se encontró solución para la emergencia');
            }

            // Reasignar codificadores
            await this.reasignarCodificadores(codificadores, nuevoSupervisorAsignacion.id, transaction);

            // Desactivar supervisor original
            await db.Asignacion.update({
                activo: false,
                fecha_fin: new Date(),
                motivo_cambio: `Emergencia: ${motivo}`
            }, {
                where: {id: supervisorAsignacionId},
                transaction
            });

            // Registrar emergencia en historial
            await HistorialService.registrar({
                accion: 'emergencia_supervisor',
                tabla_afectada: 'asignaciones',
                registro_id: supervisorAsignacionId,
                usuario_anterior: supervisorAsignacion.usuario_id,
                usuario_nuevo: nuevoSupervisorAsignacion.usuario_id,
                datos_anteriores: supervisorAsignacion.toJSON(),
                datos_nuevos: {
                    ...nuevoSupervisorAsignacion.toJSON(),
                    tipo_solucion: tipoSolucion,
                    codificadores_reasignados: codificadores.length
                },
                motivo: `Emergencia de supervisor: ${motivo}`,
                realizado_por: gestionadoPor
            }, transaction);

            await transaction.commit();

            return {
                supervisor_anterior: supervisorAsignacion,
                supervisor_nuevo: nuevoSupervisorAsignacion,
                tipo_solucion: tipoSolucion,
                codificadores_reasignados: codificadores.length
            };

        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    }

    async manejarEmergenciaJefe(jefeAsignacionId, motivo, gestionadoPor) {
        const transaction = await db.sequelize.transaction();

        try {
            const jefeAsignacion = await db.Asignacion.findByPk(jefeAsignacionId, {
                include: [{model: db.Usuario}, {model: db.Turno}]
            });

            if (!jefeAsignacion) {
                throw new Error('Jefe no encontrado');
            }

            // Obtener supervisores y codificadores bajo este jefe
            const supervisores = await AsignacionService.obtenerSubordinados(jefeAsignacionId);

            let nuevoJefeAsignacion;
            let tipoSolucion;

            // 1. Buscar otro jefe disponible
            nuevoJefeAsignacion = await this.buscarJefeDisponible(
                jefeAsignacion.especialista_id,
                jefeAsignacion.turno_id
            );
            tipoSolucion = 'jefe_disponible';

            if (!nuevoJefeAsignacion) {
                // 2. Especialista asume como jefe
                nuevoJefeAsignacion = await this.especialistaAsumeJefe(
                    jefeAsignacion.turno_id,
                    gestionadoPor,
                    transaction
                );
                tipoSolucion = 'especialista_asume';
            }

            // Reasignar supervisores
            for (const supervisor of supervisores) {
                await AsignacionService.reasignarSupervisor(
                    supervisor.id,
                    nuevoJefeAsignacion.id,
                    `Reasignación por emergencia de jefe: ${motivo}`,
                    gestionadoPor
                );
            }

            // Desactivar jefe original
            await db.Asignacion.update({
                activo: false,
                fecha_fin: new Date(),
                motivo_cambio: `Emergencia: ${motivo}`
            }, {
                where: {id: jefeAsignacionId},
                transaction
            });

            await transaction.commit();

            return {
                jefe_anterior: jefeAsignacion,
                jefe_nuevo: nuevoJefeAsignacion,
                tipo_solucion: tipoSolucion,
                supervisores_reasignados: supervisores.length
            };

        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    }

    async buscarSupervisorDisponible(turnoId) {
        const query = `
      SELECT a.*, COUNT(subordinados.id) as cantidad_subordinados
      FROM asignaciones a
      LEFT JOIN asignaciones subordinados ON a.id = subordinados.supervisor_id 
        AND subordinados.activo = TRUE
      WHERE a.turno_id = :turnoId 
        AND a.rol_id = :rolSupervisor
        AND a.activo = TRUE
      GROUP BY a.id
      HAVING COUNT(subordinados.id) < 8
      ORDER BY COUNT(subordinados.id) ASC
      LIMIT 1
    `;

        const resultado = await db.sequelize.query(query, {
            replacements: {
                turnoId,
                rolSupervisor: this.ROLES.SUPERVISOR
            },
            type: db.Sequelize.QueryTypes.SELECT
        });

        return resultado[0] ? await db.Asignacion.findByPk(resultado[0].id) : null;
    }

    async buscarJefeDisponible(especialistaId, turnoId) {
        const query = `
      SELECT a.*, COUNT(subordinados.id) as cantidad_subordinados
      FROM asignaciones a
      LEFT JOIN asignaciones subordinados ON a.id = subordinados.supervisor_id 
        AND subordinados.activo = TRUE
      WHERE a.turno_id = :turnoId 
        AND a.rol_id = :rolJefe
        AND a.especialista_id = :especialistaId
        AND a.activo = TRUE
      GROUP BY a.id
      HAVING COUNT(subordinados.id) < 5
      ORDER BY COUNT(subordinados.id) ASC
      LIMIT 1
    `;

        const resultado = await db.sequelize.query(query, {
            replacements: {
                turnoId,
                rolJefe: this.ROLES.JEFE_TURNO,
                especialistaId
            },
            type: db.Sequelize.QueryTypes.SELECT
        });

        return resultado[0] ? await db.Asignacion.findByPk(resultado[0].id) : null;
    }

    async promoverJefeASupervisor(turnoId, creadoPor, transaction) {
        // Buscar jefe disponible para promover
        const jefeDisponible = await this.buscarJefeDisponible(null, turnoId);

        if (!jefeDisponible) return null;

        // Crear asignación temporal como supervisor
        return await db.Asignacion.create({
            usuario_id: jefeDisponible.usuario_id,
            rol_id: this.ROLES.SUPERVISOR,
            turno_id: turnoId,
            supervisor_id: jefeDisponible.supervisor_id,
            especialista_id: jefeDisponible.especialista_id,
            creado_por: creadoPor,
            motivo_cambio: 'Promoción temporal por emergencia'
        }, {transaction});
    }

    async especialistaAsumeSupervisor(turnoId, creadoPor, transaction) {
        // Buscar especialista del turno
        const especialista = await db.Asignacion.findOne({
            where: {
                turno_id: turnoId,
                rol_id: this.ROLES.ESPECIALISTA,
                activo: true
            }
        });

        if (!especialista) return null;

        // Crear asignación como supervisor
        return await db.Asignacion.create({
            usuario_id: especialista.usuario_id,
            rol_id: this.ROLES.SUPERVISOR,
            turno_id: turnoId,
            supervisor_id: null, // El especialista no tiene supervisor
            especialista_id: especialista.id,
            creado_por: creadoPor,
            motivo_cambio: 'Especialista asume por emergencia'
        }, {transaction});
    }

    async especialistaAsumeJefe(turnoId, creadoPor, transaction) {
        const especialista = await db.Asignacion.findOne({
            where: {
                turno_id: turnoId,
                rol_id: this.ROLES.ESPECIALISTA,
                activo: true
            }
        });

        if (!especialista) return null;

        return await db.Asignacion.create({
            usuario_id: especialista.usuario_id,
            rol_id: this.ROLES.JEFE_TURNO,
            turno_id: turnoId,
            supervisor_id: null,
            especialista_id: especialista.id,
            creado_por: creadoPor,
            motivo_cambio: 'Especialista asume jefatura por emergencia'
        }, {transaction});
    }

    async reasignarCodificadores(codificadores, nuevoSupervisorId, transaction) {
        for (const codificador of codificadores) {
            await db.Asignacion.update({
                supervisor_id: nuevoSupervisorId,
                motivo_cambio: 'Reasignación por emergencia de supervisor'
            }, {
                where: {id: codificador.id},
                transaction
            });
        }
    }

    async moverCodificadorAOtroSupervisor(codificadorId, nuevoSupervisorId, motivo, movidoPor) {
        return await AsignacionService.reasignarSupervisor(
            codificadorId,
            nuevoSupervisorId,
            motivo,
            movidoPor
        );
    }

    async moverSupervisorAOtroJefe(supervisorId, nuevoJefeId, motivo, movidoPor) {
        return await AsignacionService.reasignarSupervisor(
            supervisorId,
            nuevoJefeId,
            motivo,
            movidoPor
        );
    }
}

module.exports = new EmergenciaService();