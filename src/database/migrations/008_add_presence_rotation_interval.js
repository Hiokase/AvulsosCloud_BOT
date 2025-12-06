const { query } = require('../index');
const logger = require('../../utils/logger');

async function up() {
    try {
        
        await query(`
            ALTER TABLE guild_config 
            ADD COLUMN IF NOT EXISTS rotation_interval_minutes INTEGER DEFAULT 5
        `);

        logger.info('Coluna rotation_interval_minutes adicionada à tabela guild_config');
    } catch (error) {
        logger.error(`Erro ao adicionar coluna rotation_interval_minutes: ${error.message}`);
        throw error;
    }
}

async function down() {
    try {
        await query(`
            ALTER TABLE guild_config 
            DROP COLUMN IF EXISTS rotation_interval_minutes
        `);
        logger.info('Coluna rotation_interval_minutes removida da tabela guild_config');
    } catch (error) {
        logger.error(`Erro ao remover coluna rotation_interval_minutes: ${error.message}`);
        throw error;
    }
}

module.exports = { up, down };

