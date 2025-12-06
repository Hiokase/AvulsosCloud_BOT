const { query } = require('../index');
const logger = require('../../utils/logger');

async function up() {
    try {
        await query(`
            CREATE TABLE IF NOT EXISTS avaliacoes (
                id SERIAL PRIMARY KEY,
                user_id VARCHAR(20) NOT NULL UNIQUE,
                created_at TIMESTAMP DEFAULT NOW()
            )
        `);

        await query(`
            CREATE TABLE IF NOT EXISTS registro_config (
                id SERIAL PRIMARY KEY,
                guild_id VARCHAR(20) NOT NULL UNIQUE,
                message_id VARCHAR(20),
                channel_id VARCHAR(20),
                roles JSONB,
                updated_at TIMESTAMP DEFAULT NOW()
            )
        `);

        await query(`
            CREATE TABLE IF NOT EXISTS verification_codes (
                id SERIAL PRIMARY KEY,
                user_id VARCHAR(20) NOT NULL,
                code VARCHAR(10) NOT NULL,
                created_at TIMESTAMP DEFAULT NOW(),
                expires_at TIMESTAMP NOT NULL
            )
        `);

        await query('CREATE INDEX IF NOT EXISTS idx_verification_codes_user_id ON verification_codes(user_id)');
        await query('CREATE INDEX IF NOT EXISTS idx_verification_codes_expires_at ON verification_codes(expires_at)');

        await query(`
            CREATE TABLE IF NOT EXISTS tickets (
                id SERIAL PRIMARY KEY,
                channel_id VARCHAR(20) NOT NULL UNIQUE,
                user_id VARCHAR(20) NOT NULL,
                staff_role_id VARCHAR(20),
                type VARCHAR(50),
                created_at TIMESTAMP DEFAULT NOW(),
                closed_at TIMESTAMP
            )
        `);

        await query('CREATE INDEX IF NOT EXISTS idx_tickets_user_id ON tickets(user_id)');
        await query('CREATE INDEX IF NOT EXISTS idx_tickets_closed_at ON tickets(closed_at)');

        await query(`
            CREATE TABLE IF NOT EXISTS server_creations (
                id SERIAL PRIMARY KEY,
                user_email VARCHAR(255),
                server_name VARCHAR(255),
                server_id VARCHAR(50),
                memory INTEGER,
                disk INTEGER,
                created_at TIMESTAMP DEFAULT NOW()
            )
        `);

        logger.info('Tabelas criadas/verificadas com sucesso');
    } catch (error) {
        logger.error(`Erro ao criar tabelas: ${error.message}`);
        throw error;
    }
}

async function down() {
    try {
        await query('DROP TABLE IF EXISTS server_creations CASCADE');
        await query('DROP TABLE IF EXISTS tickets CASCADE');
        await query('DROP TABLE IF EXISTS verification_codes CASCADE');
        await query('DROP TABLE IF EXISTS registro_config CASCADE');
        await query('DROP TABLE IF EXISTS avaliacoes CASCADE');
        logger.info('Tabelas removidas com sucesso');
    } catch (error) {
        logger.error(`Erro ao remover tabelas: ${error.message}`);
        throw error;
    }
}

module.exports = { up, down };

