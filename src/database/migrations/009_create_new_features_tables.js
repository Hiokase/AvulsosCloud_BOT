const { query } = require('../index');
const logger = require('../../utils/logger');

async function up() {
    try {
        
        await query(`
            CREATE TABLE IF NOT EXISTS warns (
                id SERIAL PRIMARY KEY,
                guild_id VARCHAR(20) NOT NULL,
                user_id VARCHAR(20) NOT NULL,
                moderator_id VARCHAR(20) NOT NULL,
                reason TEXT,
                created_at TIMESTAMP DEFAULT NOW()
            )
        `);
        await query('CREATE INDEX IF NOT EXISTS idx_warns_guild_user ON warns(guild_id, user_id)');

        
        await query(`
            CREATE TABLE IF NOT EXISTS mutes (
                id SERIAL PRIMARY KEY,
                guild_id VARCHAR(20) NOT NULL,
                user_id VARCHAR(20) NOT NULL,
                moderator_id VARCHAR(20) NOT NULL,
                reason TEXT,
                expires_at TIMESTAMP,
                created_at TIMESTAMP DEFAULT NOW()
            )
        `);
        await query('CREATE INDEX IF NOT EXISTS idx_mutes_guild_user ON mutes(guild_id, user_id)');
        await query('CREATE INDEX IF NOT EXISTS idx_mutes_expires ON mutes(expires_at)');

        
        await query(`
            CREATE TABLE IF NOT EXISTS user_levels (
                id SERIAL PRIMARY KEY,
                guild_id VARCHAR(20) NOT NULL,
                user_id VARCHAR(20) NOT NULL,
                xp INTEGER DEFAULT 0,
                level INTEGER DEFAULT 0,
                total_xp INTEGER DEFAULT 0,
                last_message_at TIMESTAMP DEFAULT NOW(),
                UNIQUE(guild_id, user_id)
            )
        `);
        await query('CREATE INDEX IF NOT EXISTS idx_levels_guild_user ON user_levels(guild_id, user_id)');
        await query('CREATE INDEX IF NOT EXISTS idx_levels_guild_xp ON user_levels(guild_id, total_xp DESC)');

        
        await query(`
            CREATE TABLE IF NOT EXISTS user_economy (
                id SERIAL PRIMARY KEY,
                guild_id VARCHAR(20) NOT NULL,
                user_id VARCHAR(20) NOT NULL,
                balance INTEGER DEFAULT 0,
                last_daily TIMESTAMP,
                UNIQUE(guild_id, user_id)
            )
        `);
        await query('CREATE INDEX IF NOT EXISTS idx_economy_guild_user ON user_economy(guild_id, user_id)');
        await query('CREATE INDEX IF NOT EXISTS idx_economy_guild_balance ON user_economy(guild_id, balance DESC)');

        
        await query(`
            CREATE TABLE IF NOT EXISTS giveaways (
                id SERIAL PRIMARY KEY,
                guild_id VARCHAR(20) NOT NULL,
                channel_id VARCHAR(20) NOT NULL,
                message_id VARCHAR(20) NOT NULL,
                prize TEXT NOT NULL,
                winners INTEGER DEFAULT 1,
                ends_at TIMESTAMP NOT NULL,
                requirements JSONB DEFAULT '{}'::jsonb,
                participants JSONB DEFAULT '[]'::jsonb,
                ended BOOLEAN DEFAULT false,
                created_by VARCHAR(20) NOT NULL,
                created_at TIMESTAMP DEFAULT NOW()
            )
        `);
        await query('CREATE INDEX IF NOT EXISTS idx_giveaways_guild ON giveaways(guild_id)');
        await query('CREATE INDEX IF NOT EXISTS idx_giveaways_ends_at ON giveaways(ends_at)');

        
        await query(`
            CREATE TABLE IF NOT EXISTS suggestions (
                id SERIAL PRIMARY KEY,
                guild_id VARCHAR(20) NOT NULL,
                user_id VARCHAR(20) NOT NULL,
                message_id VARCHAR(20) NOT NULL,
                channel_id VARCHAR(20) NOT NULL,
                content TEXT NOT NULL,
                status VARCHAR(20) DEFAULT 'pending',
                upvotes INTEGER DEFAULT 0,
                downvotes INTEGER DEFAULT 0,
                voters JSONB DEFAULT '[]'::jsonb,
                created_at TIMESTAMP DEFAULT NOW()
            )
        `);
        await query('CREATE INDEX IF NOT EXISTS idx_suggestions_guild ON suggestions(guild_id)');
        await query('CREATE INDEX IF NOT EXISTS idx_suggestions_status ON suggestions(guild_id, status)');

        
        await query(`
            CREATE TABLE IF NOT EXISTS reminders (
                id SERIAL PRIMARY KEY,
                guild_id VARCHAR(20) NOT NULL,
                user_id VARCHAR(20) NOT NULL,
                channel_id VARCHAR(20),
                message TEXT NOT NULL,
                remind_at TIMESTAMP NOT NULL,
                recurring INTEGER,
                completed BOOLEAN DEFAULT false,
                created_at TIMESTAMP DEFAULT NOW()
            )
        `);
        await query('CREATE INDEX IF NOT EXISTS idx_reminders_user ON reminders(user_id)');
        await query('CREATE INDEX IF NOT EXISTS idx_reminders_remind_at ON reminders(remind_at)');
        await query('CREATE INDEX IF NOT EXISTS idx_reminders_completed ON reminders(completed)');

        
        await query(`
            CREATE TABLE IF NOT EXISTS polls (
                id SERIAL PRIMARY KEY,
                guild_id VARCHAR(20) NOT NULL,
                channel_id VARCHAR(20) NOT NULL,
                message_id VARCHAR(20) NOT NULL,
                question TEXT NOT NULL,
                options JSONB NOT NULL,
                votes JSONB DEFAULT '{}'::jsonb,
                ends_at TIMESTAMP,
                ended BOOLEAN DEFAULT false,
                created_by VARCHAR(20) NOT NULL,
                created_at TIMESTAMP DEFAULT NOW()
            )
        `);
        await query('CREATE INDEX IF NOT EXISTS idx_polls_guild ON polls(guild_id)');
        await query('CREATE INDEX IF NOT EXISTS idx_polls_ends_at ON polls(ends_at)');

        
        await query(`
            CREATE TABLE IF NOT EXISTS word_filters (
                id SERIAL PRIMARY KEY,
                guild_id VARCHAR(20) NOT NULL,
                word TEXT NOT NULL,
                action VARCHAR(20) DEFAULT 'delete',
                whitelist_channels JSONB DEFAULT '[]'::jsonb,
                whitelist_roles JSONB DEFAULT '[]'::jsonb,
                created_at TIMESTAMP DEFAULT NOW(),
                UNIQUE(guild_id, word)
            )
        `);
        await query('CREATE INDEX IF NOT EXISTS idx_word_filters_guild ON word_filters(guild_id)');

        
        await query(`
            CREATE TABLE IF NOT EXISTS advanced_logs (
                id SERIAL PRIMARY KEY,
                guild_id VARCHAR(20) NOT NULL,
                event_type VARCHAR(50) NOT NULL,
                user_id VARCHAR(20),
                target_id VARCHAR(20),
                channel_id VARCHAR(20),
                data JSONB DEFAULT '{}'::jsonb,
                created_at TIMESTAMP DEFAULT NOW()
            )
        `);
        await query('CREATE INDEX IF NOT EXISTS idx_logs_guild ON advanced_logs(guild_id)');
        await query('CREATE INDEX IF NOT EXISTS idx_logs_event_type ON advanced_logs(guild_id, event_type)');
        await query('CREATE INDEX IF NOT EXISTS idx_logs_created_at ON advanced_logs(created_at DESC)');

        
        await query(`
            ALTER TABLE guild_config 
            ADD COLUMN IF NOT EXISTS moderation JSONB DEFAULT '{}'::jsonb,
            ADD COLUMN IF NOT EXISTS automod JSONB DEFAULT '{}'::jsonb,
            ADD COLUMN IF NOT EXISTS levels JSONB DEFAULT '{}'::jsonb,
            ADD COLUMN IF NOT EXISTS economy JSONB DEFAULT '{}'::jsonb,
            ADD COLUMN IF NOT EXISTS welcome JSONB DEFAULT '{}'::jsonb,
            ADD COLUMN IF NOT EXISTS leave JSONB DEFAULT '{}'::jsonb,
            ADD COLUMN IF NOT EXISTS birthday JSONB DEFAULT '{}'::jsonb,
            ADD COLUMN IF NOT EXISTS logs JSONB DEFAULT '{}'::jsonb
        `);

        logger.info('Tabelas de novas funcionalidades criadas/verificadas com sucesso');
    } catch (error) {
        logger.error(`Erro ao criar tabelas de novas funcionalidades: ${error.message}`);
        throw error;
    }
}

async function down() {
    try {
        await query('DROP TABLE IF EXISTS advanced_logs CASCADE');
        await query('DROP TABLE IF EXISTS word_filters CASCADE');
        await query('DROP TABLE IF EXISTS polls CASCADE');
        await query('DROP TABLE IF EXISTS reminders CASCADE');
        await query('DROP TABLE IF EXISTS suggestions CASCADE');
        await query('DROP TABLE IF EXISTS giveaways CASCADE');
        await query('DROP TABLE IF EXISTS user_economy CASCADE');
        await query('DROP TABLE IF EXISTS user_levels CASCADE');
        await query('DROP TABLE IF EXISTS mutes CASCADE');
        await query('DROP TABLE IF EXISTS warns CASCADE');
        
        await query(`
            ALTER TABLE guild_config 
            DROP COLUMN IF EXISTS moderation,
            DROP COLUMN IF EXISTS automod,
            DROP COLUMN IF EXISTS levels,
            DROP COLUMN IF EXISTS economy,
            DROP COLUMN IF EXISTS welcome,
            DROP COLUMN IF EXISTS leave,
            DROP COLUMN IF EXISTS birthday,
            DROP COLUMN IF EXISTS logs
        `);
        
        logger.info('Tabelas de novas funcionalidades removidas com sucesso');
    } catch (error) {
        logger.error(`Erro ao remover tabelas de novas funcionalidades: ${error.message}`);
        throw error;
    }
}

module.exports = { up, down };

