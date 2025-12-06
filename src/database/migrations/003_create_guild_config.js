const { query } = require('../index');
const logger = require('../../utils/logger');

async function up() {
    try {
        await query(`
            CREATE TABLE IF NOT EXISTS guild_config (
                id SERIAL PRIMARY KEY,
                guild_id VARCHAR(20) NOT NULL UNIQUE,
                channels JSONB DEFAULT '{}'::jsonb,
                roles JSONB DEFAULT '{}'::jsonb,
                colors JSONB DEFAULT '{}'::jsonb,
                footer JSONB DEFAULT '{}'::jsonb,
                api JSONB DEFAULT '{}'::jsonb,
                updated_at TIMESTAMP DEFAULT NOW()
            )
        `);

        await query('CREATE INDEX IF NOT EXISTS idx_guild_config_guild_id ON guild_config(guild_id)');

        logger.info('Tabela guild_config criada/verificada com sucesso');
    } catch (error) {
        logger.error(`Erro ao criar tabela guild_config: ${error.message}`);
        throw error;
    }
}

async function down() {
    try {
        await query('DROP TABLE IF EXISTS guild_config CASCADE');
        logger.info('Tabela guild_config removida com sucesso');
    } catch (error) {
        logger.error(`Erro ao remover tabela guild_config: ${error.message}`);
        throw error;
    }
}

module.exports = { up, down };

