const { query } = require('../index');
const logger = require('../../utils/logger');

async function up() {
    try {
        
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_warns_guild_user_created 
            ON warns(guild_id, user_id, created_at DESC)
        `);
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_mutes_expires_active 
            ON mutes(expires_at) 
            WHERE expires_at IS NOT NULL
        `);
        
        
        // Mutes - índice para getActive (sem NOW() - será filtrado na query)
        // Primeiro, removemos o índice problemático se existir
        await query('DROP INDEX IF EXISTS idx_mutes_guild_user_active');
        
        // Criamos um índice simples sem filtro de tempo
        await query(`
            CREATE INDEX IF NOT EXISTS idx_mutes_guild_user_created 
            ON mutes(guild_id, user_id, created_at DESC)
        `);
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_giveaways_expires_active 
            ON giveaways(ends_at) 
            WHERE ended = false
        `);
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_giveaways_guild_ends 
            ON giveaways(guild_id, ends_at ASC) 
            WHERE ended = false
        `);
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_suggestions_guild_status_created 
            ON suggestions(guild_id, status, created_at DESC)
        `);
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_reminders_due 
            ON reminders(remind_at) 
            WHERE completed = false
        `);
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_reminders_guild_user_remind 
            ON reminders(guild_id, user_id, remind_at ASC) 
            WHERE completed = false
        `);
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_polls_expires_active 
            ON polls(ends_at) 
            WHERE ended = false AND ends_at IS NOT NULL
        `);
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_logs_guild_event_created 
            ON advanced_logs(guild_id, event_type, created_at DESC)
        `);
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_registro_logs_guild_created 
            ON registro_logs(guild_id, created_at DESC)
        `);
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_registro_logs_user_created 
            ON registro_logs(user_id, created_at DESC)
        `);
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_registro_logs_code_created 
            ON registro_logs(code, created_at DESC)
        `);
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_banned_ips_banned_at 
            ON banned_ips(banned_at DESC)
        `);
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_banned_ips_ip_expires 
            ON banned_ips(ip_address, expires_at)
        `);
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_registro_codes_code_expires 
            ON registro_codes(code, expires_at) 
            WHERE is_used = false
        `);
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_tickets_user_closed 
            ON tickets(user_id, closed_at) 
            WHERE closed_at IS NULL
        `);
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_tickets_closed_at 
            ON tickets(closed_at) 
            WHERE closed_at IS NULL
        `);
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_server_creations_email_created 
            ON server_creations(user_email, created_at DESC)
        `);
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_server_creations_created 
            ON server_creations(created_at DESC)
        `);
        
        
        await query(`
            CREATE INDEX IF NOT EXISTS idx_rich_presences_guild_active_order 
            ON rich_presences(guild_id, is_active, rotation_order ASC, created_at ASC)
        `);
        
        
        await query('ANALYZE warns');
        await query('ANALYZE mutes');
        await query('ANALYZE giveaways');
        await query('ANALYZE suggestions');
        await query('ANALYZE reminders');
        await query('ANALYZE polls');
        await query('ANALYZE advanced_logs');
        await query('ANALYZE registro_logs');
        await query('ANALYZE banned_ips');
        await query('ANALYZE registro_codes');
        await query('ANALYZE tickets');
        await query('ANALYZE server_creations');
        await query('ANALYZE rich_presences');
        
        logger.info('Todos os índices otimizados com sucesso');
    } catch (error) {
        logger.error(`Erro ao otimizar índices: ${error.message}`);
        throw error;
    }
}

async function down() {
    try {
        
        await query('DROP INDEX IF EXISTS idx_warns_guild_user_created');
        await query('DROP INDEX IF EXISTS idx_mutes_expires_active');
        await query('DROP INDEX IF EXISTS idx_mutes_guild_user_active');
        await query('DROP INDEX IF EXISTS idx_mutes_guild_user_created');
        await query('DROP INDEX IF EXISTS idx_giveaways_expires_active');
        await query('DROP INDEX IF EXISTS idx_giveaways_guild_ends');
        await query('DROP INDEX IF EXISTS idx_suggestions_guild_status_created');
        await query('DROP INDEX IF EXISTS idx_reminders_due');
        await query('DROP INDEX IF EXISTS idx_reminders_guild_user_remind');
        await query('DROP INDEX IF EXISTS idx_polls_expires_active');
        await query('DROP INDEX IF EXISTS idx_logs_guild_event_created');
        await query('DROP INDEX IF EXISTS idx_registro_logs_guild_created');
        await query('DROP INDEX IF EXISTS idx_registro_logs_user_created');
        await query('DROP INDEX IF EXISTS idx_registro_logs_code_created');
        await query('DROP INDEX IF EXISTS idx_banned_ips_banned_at');
        await query('DROP INDEX IF EXISTS idx_banned_ips_ip_expires');
        await query('DROP INDEX IF EXISTS idx_registro_codes_code_expires');
        await query('DROP INDEX IF EXISTS idx_tickets_user_closed');
        await query('DROP INDEX IF EXISTS idx_tickets_closed_at');
        await query('DROP INDEX IF EXISTS idx_server_creations_email_created');
        await query('DROP INDEX IF EXISTS idx_server_creations_created');
        await query('DROP INDEX IF EXISTS idx_rich_presences_guild_active_order');
        
        logger.info('Índices removidos');
    } catch (error) {
        logger.error(`Erro ao remover índices: ${error.message}`);
        throw error;
    }
}

module.exports = { up, down };

