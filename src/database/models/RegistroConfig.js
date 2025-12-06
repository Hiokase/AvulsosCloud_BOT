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
                config.roles = JSON.parse(config.roles);
            } catch {
                config.roles = [];
            }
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
                config.roles = JSON.parse(config.roles);
            } catch {
                config.roles = Array.isArray(roles) ? roles : [];
            }
        }
        return config;
    }

    static async update(guildId, data) {
        const updates = [];
        const values = [];
        let paramCount = 1;

        if (data.messageId) {
            updates.push(`message_id = $${paramCount++}`);
            values.push(data.messageId);
        }
        if (data.channelId) {
            updates.push(`channel_id = $${paramCount++}`);
            values.push(data.channelId);
        }
        if (data.roles) {
            updates.push(`roles = $${paramCount++}`);
            values.push(JSON.stringify(data.roles));
        }

        if (updates.length === 0) return null;

        updates.push(`updated_at = NOW()`);
        values.push(guildId);

        const result = await query(
            `UPDATE registro_config SET ${updates.join(', ')} WHERE guild_id = $${paramCount} RETURNING *`,
            values
        );
        if (!result.rows[0]) return null;
        const config = result.rows[0];
        if (config.roles && typeof config.roles !== 'object') {
            try {
                config.roles = JSON.parse(config.roles);
            } catch {
                config.roles = [];
            }
        }
        return config;
    }

    static async delete(guildId) {
        await query('DELETE FROM registro_config WHERE guild_id = $1', [guildId]);
    }
}

module.exports = RegistroConfig;

