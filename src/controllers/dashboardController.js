const EquipoService = require('../services/equipoService');
const AsignacionService = require('../services/asignacionService');
const HistorialService = require('../services/historialService');
const db = require('../models');

class DashboardController {
    async obtenerResumenGeneral(req, res) {
        try {
            const resumen = await Promise.all([
                // Conteos generales
                db.Usuario.count({where: {activo: true}}),
                db.Asignacion.count({where: {activo: true}}),
                db.Equipo.count({where: {activo: true}}),

                // Por rol
                db.Asignacion.findAll({
                    where: {activo: true},
                    include: [{model: db.Rol}],
                    attributes: ['rol_id', [db.sequelize.fn('COUNT', '*'), 'count']],
                    group: ['rol_id', 'Rol.id', 'Rol.nombre'],
                    raw: false
                }),

                // Por turno
                db.Asignacion.findAll({
                    where: {activo: true},
                    include: [{model: db.Turno}],
                    attributes: ['turno_id', [db.sequelize.fn('COUNT', '*'), 'count']],
                    group: ['turno_id', 'Turno.id', 'Turno.nombre'],
                    raw: false
                }),

                // Actividad reciente (últimos 7 días)
                HistorialService.obtenerHistorialPorFecha(
                    new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
                    new Date(),
                    10
                )
            ]);

            const [totalUsuarios, totalAsignaciones, totalEquipos, porRol, porTurno, actividadReciente] = resumen;

            const dashboard = {
                totales: {
                    usuarios: totalUsuarios,
                    asignaciones: totalAsignaciones,
                    equipos: totalEquipos
                },
                distribucion: {
                    por_rol: porRol.reduce((acc, item) => {
                        acc[item.Rol.nombre] = parseInt(item.dataValues.count);
                        return acc;
                    }, {}),
                    por_turno: porTurno.reduce((acc, item) => {
                        acc[item.Turno?.nombre || 'Sin turno'] = parseInt(item.dataValues.count);
                        return acc;
                    }, {})
                },
                actividad_reciente: actividadReciente.slice(0, 10),
                fecha_actualizacion: new Date()
            };

            res.json({
                success: true,
                data: dashboard
            });

        } catch (error) {
            console.error('Error obteniendo resumen del dashboard:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error obteniendo resumen del dashboard'
            });
        }
    }

    async obtenerMetricasTurno(req, res) {
        try {
            const {turnoId} = req.params;

            const metricas = {
                jerarquia: await EquipoService.obtenerJerarquiaCompleta(parseInt(turnoId)),
                estadisticas: await EquipoService.obtenerEstadisticasEquipo(parseInt(turnoId)),
                equipos: await EquipoService.obtenerEquiposPorTurno(parseInt(turnoId)),
                capacidad: await this.calcularCapacidadTurno(parseInt(turnoId))
            };

            res.json({
                success: true,
                data: metricas
            });

        } catch (error) {
            console.error('Error obteniendo métricas del turno:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error obteniendo métricas del turno'
            });
        }
    }

    async calcularCapacidadTurno(turnoId) {
        const asignaciones = await db.Asignacion.findAll({
            where: {
                turno_id: turnoId,
                activo: true
            },
            include: [{model: db.Rol}]
        });

        const capacidad = {
            especialistas: {actual: 0, maximo: 10},
            jefes: {actual: 0, maximo: 5},
            supervisores: {actual: 0, maximo: 20},
            codificadores: {actual: 0, maximo: 100}
        };

        asignaciones.forEach(asig => {
            switch (asig.Rol.nombre) {
                case 'especialista':
                    capacidad.especialistas.actual++;
                    break;
                case 'jefe_turno':
                    capacidad.jefes.actual++;
                    break;
                case 'supervisor':
                    capacidad.supervisores.actual++;
                    break;
                case 'codificador':
                    capacidad.codificadores.actual++;
                    break;
            }
        });

        // Calcular porcentajes
        Object.keys(capacidad).forEach(rol => {
            const {actual, maximo} = capacidad[rol];
            capacidad[rol].porcentaje = Math.round((actual / maximo) * 100);
            capacidad[rol].disponible = maximo - actual;
        });

        return capacidad;
    }

    async obtenerAlertasEmergencias(req, res) {
        try {
            const fechaLimite = new Date(Date.now() - 24 * 60 * 60 * 1000); // Últimas 24 horas

            const emergenciasRecientes = await db.HistorialCambio.findAll({
                where: {
                    accion: {
                        [db.Sequelize.Op.in]: ['emergencia_supervisor', 'emergencia_jefe', 'reasignacion_emergencia']
                    },
                    fecha_cambio: {
                        [db.Sequelize.Op.gte]: fechaLimite
                    }
                },
                include: [
                    {
                        model: db.Usuario,
                        as: 'RealizadoPor',
                        attributes: ['nombre', 'email']
                    }
                ],
                order: [['fecha_cambio', 'DESC']],
                limit: 20
            });

            // Detectar patrones problemáticos
            const alertas = [];

            // Verificar supervisores con sobrecarga
            const supervisoresConSobrecarga = await db.sequelize.query(`
        SELECT 
          a.id as supervisor_id,
          u.nombre,
          COUNT(subordinados.id) as cantidad_subordinados
        FROM asignaciones a
        JOIN usuarios u ON a.usuario_id = u.id
        LEFT JOIN asignaciones subordinados ON a.id = subordinados.supervisor_id 
          AND subordinados.activo = TRUE
        WHERE a.rol_id = 3 AND a.activo = TRUE
        GROUP BY a.id, u.nombre
        HAVING COUNT(subordinados.id) > 8
      `, {type: db.Sequelize.QueryTypes.SELECT});

            supervisoresConSobrecarga.forEach(supervisor => {
                alertas.push({
                    tipo: 'sobrecarga_supervisor',
                    nivel: 'warning',
                    mensaje: `Supervisor ${supervisor.nombre} tiene ${supervisor.cantidad_subordinados} subordinados (límite recomendado: 8)`,
                    supervisor_id: supervisor.supervisor_id,
                    cantidad: supervisor.cantidad_subordinados
                });
            });

            // Verificar equipos sin supervisores activos
            const equiposSinSupervisor = await db.Equipo.findAll({
                include: [
                    {
                        model: db.Asignacion,
                        as: 'SupervisorAsignacion',
                        where: {activo: false},
                        required: true
                    },
                    {model: db.Turno}
                ]
            });

            equiposSinSupervisor.forEach(equipo => {
                alertas.push({
                    tipo: 'equipo_sin_supervisor',
                    nivel: 'error',
                    mensaje: `Equipo "${equipo.nombre}" en turno ${equipo.Turno.nombre} no tiene supervisor activo`,
                    equipo_id: equipo.id
                });
            });

            res.json({
                success: true,
                data: {
                    emergencias_recientes: emergenciasRecientes,
                    alertas: alertas,
                    resumen: {
                        total_emergencias_24h: emergenciasRecientes.length,
                        supervisores_sobrecargados: supervisoresConSobrecarga.length,
                        equipos_sin_supervisor: equiposSinSupervisor.length
                    }
                }
            });

        } catch (error) {
            console.error('Error obteniendo alertas:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error obteniendo alertas'
            });
        }
    }
}

module.exports = new DashboardController();