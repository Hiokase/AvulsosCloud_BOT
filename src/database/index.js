require('dotenv').config();
const { Pool } = require('pg');
const logger = require('../utils/logger');

const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'By Hokase_bot',
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
});

pool.on('error', (err) => {
    logger.error(`Erro inesperado no pool do PostgreSQL: ${err.message}`);
});

async function query(text, params) {
    const start = Date.now();
    try {
        const res = await pool.query(text, params);
        const duration = Date.now() - start;
        if (duration > 1000) {
            logger.warning(`Query lenta executada em ${duration}ms: ${text.substring(0, 100)}`);
        }
        return res;
    } catch (error) {
        logger.error(`Erro na query: ${error.message}`);
        throw error;
    }
}

async function getClient() {
    const client = await pool.connect();
    return client;
}

async function testConnection() {
    try {
        const result = await query('SELECT NOW()');
        logger.success('Conexão com PostgreSQL estabelecida com sucesso');
        return true;
    } catch (error) {
        logger.error(`Erro ao conectar ao PostgreSQL: ${error.message}`);
        return false;
    }
}

async function initializeDatabase() {
    try {
        const connected = await testConnection();
        if (!connected) {
            return false;
        }

        const createTables = require('./migrations/001_create_tables');
        await createTables.up();
        
        const createGuildConfig = require('./migrations/003_create_guild_config');
        await createGuildConfig.up();
        
        const createRegistroWeb = require('./migrations/004_registro_web');
        await createRegistroWeb.up();
        
        const addIPInfo = require('./migrations/005_add_ip_info');
        await addIPInfo.up();
        
        const fixAvaliacoes = require('./migrations/006_fix_avaliacoes_table');
        await fixAvaliacoes.up();
        
        const createRichPresence = require('./migrations/007_create_rich_presence');
        await createRichPresence.up();
        
        const addPresenceRotationInterval = require('./migrations/008_add_presence_rotation_interval');
        await addPresenceRotationInterval.up();
        
        const createNewFeatures = require('./migrations/009_create_new_features_tables');
        await createNewFeatures.up();
        
        const optimizeLevelsIndexes = require('./migrations/010_optimize_levels_indexes');
        await optimizeLevelsIndexes.up();
        
        const optimizeAllQueries = require('./migrations/011_optimize_all_queries');
        await optimizeAllQueries.up();
        
        try {
            const migrateData = require('./migrations/002_migrate_data');
            await migrateData.migrateJsonData();
        } catch (error) {
            logger.warning(`Migração de dados não executada: ${error.message}`);
        }
        
        logger.success('Banco de dados inicializado com sucesso');
        return true;
    } catch (error) {
        logger.error(`Erro ao inicializar banco de dados: ${error.message}`);
        return false;
    }
}

module.exports = {
    pool,
    query,
    getClient,
    testConnection,
    initializeDatabase
};

