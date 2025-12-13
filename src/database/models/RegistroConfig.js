const { query } = require('../index');

class RegistroConfig {
    static async get(guildId) {
        
        const result = await query(
            `SELECT id, message_id, channel_id, roles, updated_at 
             FROM registro_config 
             WHERE guild_id = $1
             LIMIT 1`,
            [guildId]
        );
        if (!result.rows[0]) return null;
        const config = result.rows[0];
        if (config.roles && typeof config.roles === 'object') {
            config.roles = Array.isArray(config.roles) ? config.roles : [];
        } else if (config.roles) {
            try {
                const parsed = JSON.parse(config.roles);
                config.roles = Array.isArray(parsed) ? parsed : [];
            } catch {
                config.roles = [];
            }
        } else {
            config.roles = [];
        }
        return config;
    }

    static async create(guildId, messageId, channelId, roles) {
        const result = await query(
            `INSERT INTO registro_config (guild_id, message_id, channel_id, roles, updated_at)
             VALUES ($1, $2, $3, $4::jsonb, NOW())
             ON CONFLICT (guild_id) 
             DO UPDATE SET message_id = $2, channel_id = $3, roles = $4::jsonb, updated_at = NOW()
             RETURNING *`,
            [guildId, messageId, channelId, JSON.stringify(roles)]
        );
        const config = result.rows[0];
        if (config && config.roles && typeof config.roles !== 'object') {
            try {
                const parsed = JSON.parse(config.roles);
                config.roles = Array.isArray(parsed) ? parsed : [];
            } catch {
                config.roles = Array.isArray(roles) ? roles : [];
            }
        } else if (config && (!config.roles || !Array.isArray(config.roles))) {
            config.roles = Array.isArray(roles) ? roles : [];
        }
        return config;
    }

    static async update(guildId, data) {
        // Primeiro, tenta obter o registro existente
        const existing = await this.get(guildId);
        
        // Prepara os valores para inserção/atualização
        // Se data tem o campo, usa ele; senão usa o existente; senão usa null/[]
        const messageId = data.messageId !== undefined ? data.messageId : (existing?.message_id || null);
        const channelId = data.channelId !== undefined ? data.channelId : (existing?.channel_id || null);
        const roles = data.roles !== undefined ? data.roles : (existing?.roles || []);
        
        // Garante que roles é sempre um array
        const rolesArray = Array.isArray(roles) ? roles : [];
        
        // Usa INSERT ... ON CONFLICT para garantir que cria se não existir
        const result = await query(
            `INSERT INTO registro_config (guild_id, message_id, channel_id, roles, updated_at)
             VALUES ($1, $2, $3, $4::jsonb, NOW())
             ON CONFLICT (guild_id) 
             DO UPDATE SET 
                 message_id = COALESCE(EXCLUDED.message_id, registro_config.message_id),
                 channel_id = COALESCE(EXCLUDED.channel_id, registro_config.channel_id),
                 roles = EXCLUDED.roles,
                 updated_at = NOW()
             RETURNING *`,
            [guildId, messageId, channelId, JSON.stringify(rolesArray)]
        );
        
        if (!result.rows[0]) return null;
        const config = result.rows[0];
        if (config.roles && typeof config.roles !== 'object') {
            try {
                const parsed = JSON.parse(config.roles);
                config.roles = Array.isArray(parsed) ? parsed : [];
            } catch {
                config.roles = [];
            }
        } else if (!config.roles || !Array.isArray(config.roles)) {
            config.roles = [];
        }
        return config;
    }

    static async delete(guildId) {
        await query('DELETE FROM registro_config WHERE guild_id = $1', [guildId]);
    }
}

module.exports = RegistroConfig;

