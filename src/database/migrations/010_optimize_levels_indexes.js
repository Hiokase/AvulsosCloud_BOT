const { query } = require('../index');
const logger = require('../../utils/logger');

async function up() {
    try {
        
        await query('DROP INDEX IF EXISTS idx_levels_guild_xp');
        
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_levels_guild_xp_desc 
            ON user_levels(guild_id, total_xp DESC NULLS LAST)
        `);
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_levels_guild_user_xp 
            ON user_levels(guild_id, user_id, total_xp DESC)
        `);
        
        
        await query('DROP INDEX IF EXISTS idx_economy_guild_balance');
        await query(`
            CREATE INDEX IF NOT EXISTS idx_economy_guild_balance_desc 
            ON user_economy(guild_id, balance DESC NULLS LAST)
        `);
        
        
        await query('ANALYZE user_levels');
        await query('ANALYZE user_economy');
        
        logger.info('Índices de user_levels e user_economy otimizados com sucesso');
    } catch (error) {
        logger.error(`Erro ao otimizar índices de user_levels: ${error.message}`);
        throw error;
    }
}

async function down() {
    try {
        await query('DROP INDEX IF EXISTS idx_levels_guild_xp_desc');
        await query('DROP INDEX IF EXISTS idx_levels_guild_user_xp');
        await query('DROP INDEX IF EXISTS idx_economy_guild_balance_desc');
        
        
        await query('CREATE INDEX IF NOT EXISTS idx_levels_guild_xp ON user_levels(guild_id, total_xp DESC)');
        await query('CREATE INDEX IF NOT EXISTS idx_economy_guild_balance ON user_economy(guild_id, balance DESC)');
        
        logger.info('Índices revertidos');
    } catch (error) {
        logger.error(`Erro ao reverter índices de user_levels: ${error.message}`);
        throw error;
    }
}

module.exports = { up, down };

