const { query } = require('../index');
const logger = require('../../utils/logger');

async function up() {
    try {
        await query(`
            ALTER TABLE registro_logs 
            ADD COLUMN IF NOT EXISTS ip_info JSONB DEFAULT NULL
        `);

        await query('CREATE INDEX IF NOT EXISTS idx_registro_logs_ip_info ON registro_logs USING GIN (ip_info)');

        logger.info('Campo ip_info adicionado à tabela registro_logs');
    } catch (error) {
        logger.error(`Erro ao adicionar campo ip_info: ${error.message}`);
        throw error;
    }
}

async function down() {
    try {
        await query('DROP INDEX IF EXISTS idx_registro_logs_ip_info');
        await query('ALTER TABLE registro_logs DROP COLUMN IF EXISTS ip_info');
        logger.info('Campo ip_info removido da tabela registro_logs');
    } catch (error) {
        logger.error(`Erro ao remover campo ip_info: ${error.message}`);
        throw error;
    }
}

module.exports = { up, down };

