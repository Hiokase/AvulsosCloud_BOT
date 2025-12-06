const { query } = require('../index');

class AdvancedLog {
    static async create(guildId, eventType, userId, targetId, channelId, data = {}) {
        const result = await query(
            `INSERT INTO advanced_logs (guild_id, event_type, user_id, target_id, channel_id, data)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING *`,
            [guildId, eventType, userId, targetId, channelId, JSON.stringify(data)]
        );
        return result.rows[0];
    }

    static async getByGuild(guildId, eventType = null, limit = 100) {
        
        let queryText = `SELECT id, event_type, user_id, target_id, channel_id, data, created_at 
                          FROM advanced_logs 
                          WHERE guild_id = $1`;
        let params = [guildId];

        if (eventType) {
            queryText += ' AND event_type = $2';
            params.push(eventType);
            queryText += ' ORDER BY created_at DESC LIMIT $3';
            params.push(limit);
        } else {
            queryText += ' ORDER BY created_at DESC LIMIT $2';
            params.push(limit);
        }

        const result = await query(queryText, params);
        return result.rows;
    }

    static async cleanupOld(days = 30) {
        
        await query(
            `DELETE FROM advanced_logs 
             WHERE created_at < NOW() - INTERVAL '${days} days'`
        );
    }
}

module.exports = AdvancedLog;

