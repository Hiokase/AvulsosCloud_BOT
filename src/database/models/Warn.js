const { query } = require('../index');

class Warn {
    static async create(guildId, userId, moderatorId, reason) {
        const result = await query(
            `INSERT INTO warns (guild_id, user_id, moderator_id, reason)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [guildId, userId, moderatorId, reason || 'Sem motivo especificado']
        );
        return result.rows[0];
    }

    static async getByUser(guildId, userId, limit = 50) {
        
        const result = await query(
            `SELECT id, moderator_id, reason, created_at 
             FROM warns 
             WHERE guild_id = $1 AND user_id = $2 
             ORDER BY created_at DESC 
             LIMIT $3`,
            [guildId, userId, limit]
        );
        return result.rows;
    }

    static async countByUser(guildId, userId) {
        const result = await query(
            'SELECT COUNT(*) as count FROM warns WHERE guild_id = $1 AND user_id = $2',
            [guildId, userId]
        );
        return parseInt(result.rows[0].count);
    }

    static async delete(guildId, userId, warnId) {
        await query(
            'DELETE FROM warns WHERE id = $1 AND guild_id = $2 AND user_id = $3',
            [warnId, guildId, userId]
        );
    }

    static async clearAll(guildId, userId) {
        await query(
            'DELETE FROM warns WHERE guild_id = $1 AND user_id = $2',
            [guildId, userId]
        );
    }
}

module.exports = Warn;

