const { query } = require('../index');
const logger = require('../../utils/logger');

async function up() {
    try {
        await query(`
            CREATE TABLE IF NOT EXISTS registro_codes (
                id SERIAL PRIMARY KEY,
                user_id VARCHAR(20) NOT NULL,
                guild_id VARCHAR(20) NOT NULL,
                code VARCHAR(50) UNIQUE NOT NULL,
                ip_address VARCHAR(45),
                user_agent TEXT,
                is_used BOOLEAN DEFAULT false,
                expires_at TIMESTAMP NOT NULL,
                created_at TIMESTAMP DEFAULT NOW()
            )
        `);

        await query('CREATE INDEX IF NOT EXISTS idx_registro_codes_user_id ON registro_codes(user_id)');
        await query('CREATE INDEX IF NOT EXISTS idx_registro_codes_code ON registro_codes(code)');
        await query('CREATE INDEX IF NOT EXISTS idx_registro_codes_expires_at ON registro_codes(expires_at)');
        await query('CREATE INDEX IF NOT EXISTS idx_registro_codes_guild_id ON registro_codes(guild_id)');

        await query(`
            CREATE TABLE IF NOT EXISTS registro_logs (
                id SERIAL PRIMARY KEY,
                user_id VARCHAR(20) NOT NULL,
                guild_id VARCHAR(20) NOT NULL,
                code VARCHAR(50),
                ip_address VARCHAR(45),
                user_agent TEXT,
                is_vpn BOOLEAN DEFAULT false,
                vpn_provider VARCHAR(255),
                is_proxy BOOLEAN DEFAULT false,
                is_tor BOOLEAN DEFAULT false,
                country VARCHAR(2),
                city VARCHAR(100),
                provider_name VARCHAR(255),
                roles_assigned JSONB,
                status VARCHAR(20) NOT NULL,
                blocked_reason TEXT,
                created_at TIMESTAMP DEFAULT NOW()
            )
        `);

        await query('CREATE INDEX IF NOT EXISTS idx_registro_logs_user_id ON registro_logs(user_id)');
        await query('CREATE INDEX IF NOT EXISTS idx_registro_logs_guild_id ON registro_logs(guild_id)');
        await query('CREATE INDEX IF NOT EXISTS idx_registro_logs_ip_address ON registro_logs(ip_address)');
        await query('CREATE INDEX IF NOT EXISTS idx_registro_logs_created_at ON registro_logs(created_at)');
        await query('CREATE INDEX IF NOT EXISTS idx_registro_logs_status ON registro_logs(status)');

        await query(`
            CREATE TABLE IF NOT EXISTS banned_ips (
                id SERIAL PRIMARY KEY,
                ip_address VARCHAR(45) UNIQUE NOT NULL,
                reason TEXT,
                banned_by VARCHAR(20),
                banned_at TIMESTAMP DEFAULT NOW(),
                expires_at TIMESTAMP
            )
        `);

        await query('CREATE INDEX IF NOT EXISTS idx_banned_ips_ip_address ON banned_ips(ip_address)');
        await query('CREATE INDEX IF NOT EXISTS idx_banned_ips_expires_at ON banned_ips(expires_at)');

        await query(`
            CREATE TABLE IF NOT EXISTS registro_settings (
                id SERIAL PRIMARY KEY,
                guild_id VARCHAR(20) UNIQUE NOT NULL,
                anti_vpn_enabled BOOLEAN DEFAULT true,
                provider_blocker_enabled BOOLEAN DEFAULT false,
                blocked_providers JSONB DEFAULT '[]'::jsonb,
                code_expiry_minutes INTEGER DEFAULT 15,
                web_url VARCHAR(255),
                updated_at TIMESTAMP DEFAULT NOW()
            )
        `);

        logger.info('Tabelas do sistema de registro web criadas com sucesso');
    } catch (error) {
        logger.error(`Erro ao criar tabelas de registro web: ${error.message}`);
        throw error;
    }
}

async function down() {
    try {
        await query('DROP TABLE IF EXISTS registro_settings CASCADE');
        await query('DROP TABLE IF EXISTS banned_ips CASCADE');
        await query('DROP TABLE IF EXISTS registro_logs CASCADE');
        await query('DROP TABLE IF EXISTS registro_codes CASCADE');
        logger.info('Tabelas de registro web removidas com sucesso');
    } catch (error) {
        logger.error(`Erro ao remover tabelas de registro web: ${error.message}`);
        throw error;
    }
}

module.exports = { up, down };

