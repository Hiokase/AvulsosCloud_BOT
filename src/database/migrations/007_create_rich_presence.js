const { query } = require('../index');
const logger = require('../../utils/logger');

async function up() {
    try {
        await query(`
            CREATE TABLE IF NOT EXISTS rich_presences (
                id SERIAL PRIMARY KEY,
                guild_id VARCHAR(20) NOT NULL,
                name VARCHAR(100) NOT NULL,
                type VARCHAR(20) NOT NULL DEFAULT 'Playing',
                status VARCHAR(20) NOT NULL DEFAULT 'online',
                url VARCHAR(500),
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW(),
                is_active BOOLEAN DEFAULT true,
                rotation_order INTEGER DEFAULT 0
            )
        `);

        await query('CREATE INDEX IF NOT EXISTS idx_rich_presences_guild_id ON rich_presences(guild_id)');
        await query('CREATE INDEX IF NOT EXISTS idx_rich_presences_active ON rich_presences(guild_id, is_active)');

        logger.info('Tabela rich_presences criada/verificada com sucesso');
    } catch (error) {
        logger.error(`Erro ao criar tabela rich_presences: ${error.message}`);
        throw error;
    }
}

async function down() {
    try {
        await query('DROP TABLE IF EXISTS rich_presences CASCADE');
        logger.info('Tabela rich_presences removida com sucesso');
    } catch (error) {
        logger.error(`Erro ao remover tabela rich_presences: ${error.message}`);
        throw error;
    }
}

module.exports = { up, down };

