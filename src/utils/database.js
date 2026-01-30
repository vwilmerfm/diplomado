const db = require('../models');
const logger = require('./logger');
const fs = require('fs').promises;
const path = require('path');

class DatabaseUtils {
    // Inicializar base de datos
    static async inicializar() {
        try {
            logger.logInfo('Iniciando configuración de base de datos...');

            // Verificar conexión
            await db.sequelize.authenticate();
            logger.logInfo('Conexión a base de datos establecida exitosamente');

            // Verificar estado de la base de datos
            const estadoDB = await this.verificarEstadoDB();
            logger.logInfo('Estado de base de datos verificado', estadoDB);

            // Sincronizar modelos (solo en desarrollo)
            if (process.env.NODE_ENV === 'development') {
                await db.sequelize.sync({alter: true});
                logger.logInfo('Modelos sincronizados en modo desarrollo');
            }

            // Insertar datos iniciales si no existen
            await this.insertarDatosIniciales();

            // Configurar hooks de base de datos
            this.configurarHooks();

            logger.logInfo('Base de datos inicializada correctamente');

        } catch (error) {
            logger.logError('Error al inicializar base de datos', error);
            throw error;
        }
    }

    // Verificar estado de la base de datos
    static async verificarEstadoDB() {
        try {
            const resultado = await db.sequelize.query('SELECT version() as version', {
                type: db.Sequelize.QueryTypes.SELECT
            });

            const tablas = await db.sequelize.query(`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public'
        ORDER BY table_name
      `, {
                type: db.Sequelize.QueryTypes.SELECT
            });

            return {
                version: resultado[0]?.version || 'Desconocida',
                tablas_existentes: tablas.map(t => t.table_name),
                total_tablas: tablas.length,
                conexion_activa: true
            };
        } catch (error) {
            logger.logError('Error verificando estado de BD', error);
            return {
                conexion_activa: false,
                error: error.message
            };
        }
    }

    // Insertar datos iniciales
    static async insertarDatosIniciales() {
        const transaction = await db.sequelize.transaction();

        try {
            logger.logInfo('Verificando datos iniciales...');

            // Insertar roles básicos
            const rolesExistentes = await db.Rol.count();

            if (rolesExistentes === 0) {
                await db.Rol.bulkCreate([
                    {
                        id: 1,
                        nombre: 'especialista',
                        nivel_jerarquico: 1,
                        descripcion: 'Especialista que asigna jefes de turno'
                    },
                    {
                        id: 2,
                        nombre: 'jefe_turno',
                        nivel_jerarquico: 2,
                        descripcion: 'Jefe que maneja un turno específico'
                    },
                    {
                        id: 3,
                        nombre: 'supervisor',
                        nivel_jerarquico: 3,
                        descripcion: 'Supervisor que lidera codificadores'
                    },
                    {
                        id: 4,
                        nombre: 'codificador',
                        nivel_jerarquico: 4,
                        descripcion: 'Codificador que ejecuta tareas'
                    }
                ], {transaction});

                logger.logInfo('Roles iniciales insertados');
            }

            // Insertar turnos básicos
            const turnosExistentes = await db.Turno.count();

            if (turnosExistentes === 0) {
                await db.Turno.bulkCreate([
                    {
                        id: 1,
                        nombre: 'mañana',
                        hora_inicio: '08:00:00',
                        hora_fin: '16:00:00'
                    },
                    {
                        id: 2,
                        nombre: 'tarde',
                        hora_inicio: '16:00:00',
                        hora_fin: '00:00:00'
                    }
                ], {transaction});

                logger.logInfo('Turnos iniciales insertados');
            }

            await transaction.commit();
            logger.logInfo('Datos iniciales verificados/insertados correctamente');

        } catch (error) {
            await transaction.rollback();
            logger.logError('Error insertando datos iniciales', error);
            throw error;
        }
    }

    // Configurar hooks de base de datos para auditoría
    static configurarHooks() {
        // Hook para auditar cambios en asignaciones
        db.Asignacion.addHook('afterUpdate', async (asignacion, options) => {
            if (asignacion.changed()) {
                try {
                    await db.HistorialCambio.create({
                        accion: 'actualizacion_asignacion',
                        tabla_afectada: 'asignaciones',
                        registro_id: asignacion.id,
                        datos_anteriores: asignacion._previousDataValues,
                        datos_nuevos: asignacion.dataValues,
                        motivo: 'Actualización automática',
                        realizado_por: options.userId || null
                    });
                } catch (error) {
                    logger.logError('Error creando historial en hook', error);
                }
            }
        });

        // Hook para logging de consultas lentas
        db.sequelize.addHook('afterQuery', (options, sequelize) => {
            if (options.benchmark && options.sequelize?.dialect?.name === 'postgres') {
                const duration = parseFloat(options.benchmark);

                if (duration > 1000) { // Consultas que toman más de 1 segundo
                    logger.logWarn('Consulta lenta detectada', {
                        sql: options.sql?.substring(0, 200),
                        duration: `${duration}ms`,
                        type: options.type
                    });
                }
            }
        });

        logger.logInfo('Hooks de base de datos configurados');
    }

    // Obtener estadísticas generales
    static async obtenerEstadisticasGenerales() {
        try {
            const [usuarios, asignaciones, equipos, historial] = await Promise.all([
                db.Usuario.count({where: {activo: true}}),
                db.Asignacion.count({where: {activo: true}}),
                db.Equipo.count({where: {activo: true}}),
                db.HistorialCambio.count()
            ]);

            // Estadísticas por rol
            const asignacionesPorRol = await db.Asignacion.findAll({
                where: {activo: true},
                include: [{model: db.Rol}],
                attributes: [
                    'rol_id',
                    [db.sequelize.fn('COUNT', db.sequelize.col('Asignacion.id')), 'count']
                ],
                group: ['rol_id', 'Rol.id', 'Rol.nombre'],
                raw: false
            });

            // Estadísticas por turno
            const asignacionesPorTurno = await db.Asignacion.findAll({
                where: {activo: true, turno_id: {[db.Sequelize.Op.ne]: null}},
                include: [{model: db.Turno}],
                attributes: [
                    'turno_id',
                    [db.sequelize.fn('COUNT', db.sequelize.col('Asignacion.id')), 'count']
                ],
                group: ['turno_id', 'Turno.id', 'Turno.nombre'],
                raw: false
            });

            return {
                usuarios_activos: usuarios,
                asignaciones_activas: asignaciones,
                equipos_activos: equipos,
                total_cambios_historial: historial,
                por_rol: asignacionesPorRol.reduce((acc, item) => {
                    acc[item.Rol.nombre] = parseInt(item.dataValues.count);
                    return acc;
                }, {}),
                por_turno: asignacionesPorTurno.reduce((acc, item) => {
                    acc[item.Turno.nombre] = parseInt(item.dataValues.count);
                    return acc;
                }, {}),
                fecha_consulta: new Date()
            };
        } catch (error) {
            logger.logError('Error obteniendo estadísticas generales', error);
            throw error;
        }
    }

    // Limpiar datos de prueba
    static async limpiarDatos(mantenerEstructura = true) {
        const transaction = await db.sequelize.transaction();

        try {
            logger.logInfo('Iniciando limpieza de datos...');

            if (mantenerEstructura) {
                // Solo limpiar datos, mantener roles y turnos
                await db.HistorialCambio.destroy({where: {}, transaction});
                await db.Equipo.destroy({where: {}, transaction});
                await db.Asignacion.destroy({where: {}, transaction});
                await db.Usuario.destroy({where: {}, transaction});
            } else {
                // Limpiar todo
                await db.HistorialCambio.destroy({where: {}, transaction});
                await db.Equipo.destroy({where: {}, transaction});
                await db.Asignacion.destroy({where: {}, transaction});
                await db.Usuario.destroy({where: {}, transaction});
                await db.Turno.destroy({where: {}, transaction});
                await db.Rol.destroy({where: {}, transaction});
            }

            await transaction.commit();
            logger.logInfo('Datos limpiados exitosamente');

        } catch (error) {
            await transaction.rollback();
            logger.logError('Error limpiando datos', error);
            throw error;
        }
    }

    // Crear backup de base de datos
    static async crearBackup(nombreArchivo = null) {
        try {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const nombre = nombreArchivo || `backup_${timestamp}.sql`;
            const rutaBackup = path.join(__dirname, '../../backups', nombre);

            // Crear directorio de backups si no existe
            const dirBackups = path.dirname(rutaBackup);
            await fs.mkdir(dirBackups, {recursive: true});

            // Usar pg_dump para crear backup
            const {spawn} = require('child_process');
            const pgDump = spawn('pg_dump', [
                '-h', process.env.DB_HOST,
                '-p', process.env.DB_PORT || '5432',
                '-U', process.env.DB_USER,
                '-d', process.env.DB_NAME,
                '-f', rutaBackup,
                '--verbose'
            ], {
                env: {...process.env, PGPASSWORD: process.env.DB_PASSWORD}
            });

            return new Promise((resolve, reject) => {
                pgDump.on('close', (code) => {
                    if (code === 0) {
                        logger.logInfo(`Backup creado exitosamente: ${rutaBackup}`);
                        resolve(rutaBackup);
                    } else {
                        reject(new Error(`pg_dump falló con código ${code}`));
                    }
                });

                pgDump.on('error', (error) => {
                    logger.logError('Error ejecutando pg_dump', error);
                    reject(error);
                });
            });

        } catch (error) {
            logger.logError('Error creando backup', error);
            throw error;
        }
    }

    // Restaurar backup
    static async restaurarBackup(rutaArchivo) {
        try {
            logger.logInfo(`Restaurando backup desde: ${rutaArchivo}`);

            const {spawn} = require('child_process');
            const psql = spawn('psql', [
                '-h', process.env.DB_HOST,
                '-p', process.env.DB_PORT || '5432',
                '-U', process.env.DB_USER,
                '-d', process.env.DB_NAME,
                '-f', rutaArchivo
            ], {
                env: {...process.env, PGPASSWORD: process.env.DB_PASSWORD}
            });

            return new Promise((resolve, reject) => {
                psql.on('close', (code) => {
                    if (code === 0) {
                        logger.logInfo('Backup restaurado exitosamente');
                        resolve(true);
                    } else {
                        reject(new Error(`psql falló con código ${code}`));
                    }
                });

                psql.on('error', (error) => {
                    logger.logError('Error ejecutando psql', error);
                    reject(error);
                });
            });

        } catch (error) {
            logger.logError('Error restaurando backup', error);
            throw error;
        }
    }

    // Obtener métricas de rendimiento de BD
    static async obtenerMetricasRendimiento() {
        try {
            const consultas = [
                // Actividad de conexiones
                `SELECT 
          count(*) as total_connections,
          count(*) FILTER (WHERE state = 'active') as active_connections,
          count(*) FILTER (WHERE state = 'idle') as idle_connections
         FROM pg_stat_activity`,

                // Tamaño de base de datos
                `SELECT 
          pg_size_pretty(pg_database_size(current_database())) as database_size,
          pg_database_size(current_database()) as database_size_bytes`,

                // Estadísticas de tablas principales
                `SELECT 
          schemaname,
          tablename,
          n_tup_ins as inserts,
          n_tup_upd as updates,
          n_tup_del as deletes,
          n_live_tup as live_tuples,
          n_dead_tup as dead_tuples
         FROM pg_stat_user_tables 
         ORDER BY n_live_tup DESC`
            ];

            const [conexiones, tamaño, estadisticasTablas] = await Promise.all(
                consultas.map(sql =>
                    db.sequelize.query(sql, {type: db.Sequelize.QueryTypes.SELECT})
                )
            );

            return {
                conexiones: conexiones[0],
                tamaño: tamaño[0],
                tablas: estadisticasTablas,
                timestamp: new Date()
            };

        } catch (error) {
            logger.logError('Error obteniendo métricas de rendimiento', error);
            throw error;
        }
    }

    // Optimizar base de datos
    static async optimizarBaseDatos() {
        try {
            logger.logInfo('Iniciando optimización de base de datos...');

            // Ejecutar VACUUM ANALYZE en tablas principales
            const tablas = ['usuarios', 'asignaciones', 'equipos', 'historial_cambios'];

            for (const tabla of tablas) {
                await db.sequelize.query(`VACUUM ANALYZE ${tabla}`);
                logger.logInfo(`VACUUM ANALYZE completado para tabla: ${tabla}`);
            }

            // Reindexar si es necesario
            await db.sequelize.query('REINDEX DATABASE CONCURRENTLY');

            logger.logInfo('Optimización de base de datos completada');

        } catch (error) {
            logger.logError('Error optimizando base de datos', error);
            throw error;
        }
    }
}

module.exports = DatabaseUtils;