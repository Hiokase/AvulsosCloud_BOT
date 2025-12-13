require('dotenv').config();
const { Pool } = require('pg');
const logger = require('../utils/logger');

// Suporta DATABASE_URL (formato usado por serviços de hospedagem) ou variáveis individuais
let poolConfig;

if (process.env.DATABASE_URL) {
    // Formato: postgres://user:password@host:port/database
    poolConfig = {
        connectionString: process.env.DATABASE_URL,
        ssl: process.env.DB_SSL === 'true' || process.env.DATABASE_URL.includes('sslmode=require') 
            ? { rejectUnauthorized: false } 
            : false,
        max: 20,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000, // Aumentado para 10s em hospedagens
    };
    logger.info('Usando DATABASE_URL para conexão com PostgreSQL');
} else {
    poolConfig = {
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT) || 5432,
        user: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME || 'By Hokase_bot',
        ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
        max: 20,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000, // Aumentado para 10s
    };
    
    if (!process.env.DB_PASSWORD) {
        logger.warning('DB_PASSWORD não definido. A conexão pode falhar.');
    }
    
    logger.info(`Configurando PostgreSQL - Host: ${poolConfig.host}, Port: ${poolConfig.port}, Database: ${poolConfig.database}, User: ${poolConfig.user}`);
}

const pool = new Pool(poolConfig);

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
        logger.success('✅ Conexão com PostgreSQL estabelecida com sucesso');
        return true;
    } catch (error) {
        logger.error(`❌ Erro ao conectar ao PostgreSQL: ${error.message}`);
        if (error.code === 'ECONNREFUSED') {
            logger.error('   → Verifique se o PostgreSQL está rodando e acessível');
            logger.error('   → Verifique as variáveis de ambiente: DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME');
            logger.error('   → Ou use DATABASE_URL no formato: postgres://user:password@host:port/database');
        } else if (error.code === 'ENOTFOUND') {
            logger.error('   → Host do banco de dados não encontrado. Verifique DB_HOST ou DATABASE_URL');
        } else if (error.code === '28P01') {
            logger.error('   → Autenticação falhou. Verifique DB_USER e DB_PASSWORD');
        } else if (error.code === '3D000') {
            logger.error('   → Banco de dados não existe. Verifique DB_NAME');
        }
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

