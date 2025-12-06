const { query } = require('../index');

class Mute {
    static async create(guildId, userId, moderatorId, reason, expiresAt) {
        const result = await query(
            `INSERT INTO mutes (guild_id, user_id, moderator_id, reason, expires_at)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING *`,
            [guildId, userId, moderatorId, reason || 'Sem motivo especificado', expiresAt]
        );
        return result.rows[0];
    }

    static async getActive(guildId, userId) {
        
        const result = await query(
            `SELECT id, moderator_id, reason, expires_at, created_at 
             FROM mutes 
             WHERE guild_id = $1 AND user_id = $2 
             AND (expires_at IS NULL OR expires_at > NOW())
             ORDER BY created_at DESC
             LIMIT 1`,
            [guildId, userId]
        );
        return result.rows[0] || null;
    }

    static async getExpired(limit = 100) {
        
        const result = await query(
            `SELECT id, guild_id, user_id, expires_at 
             FROM mutes 
             WHERE expires_at IS NOT NULL AND expires_at <= NOW()
             ORDER BY expires_at ASC
             LIMIT $1`,
            [limit]
        );
        return result.rows;
    }

    static async remove(guildId, userId) {
        await query(
            'DELETE FROM mutes WHERE guild_id = $1 AND user_id = $2',
            [guildId, userId]
        );
    }

    static async getAllByUser(guildId, userId, limit = 50) {
        
        const result = await query(
            `SELECT id, moderator_id, reason, expires_at, created_at 
             FROM mutes 
             WHERE guild_id = $1 AND user_id = $2 
             ORDER BY created_at DESC 
             LIMIT $3`,
            [guildId, userId, limit]
        );
        return result.rows;
    }
}

module.exports = Mute;

