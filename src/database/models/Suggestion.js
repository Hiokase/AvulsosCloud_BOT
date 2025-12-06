const { query } = require('../index');

class Suggestion {
    static async create(guildId, userId, messageId, channelId, content) {
        const result = await query(
            `INSERT INTO suggestions (guild_id, user_id, message_id, channel_id, content)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING *`,
            [guildId, userId, messageId, channelId, content]
        );
        return result.rows[0];
    }

    static async getByMessage(guildId, messageId) {
        
        const result = await query(
            `SELECT id, user_id, content, status, upvotes, downvotes, voters, created_at 
             FROM suggestions 
             WHERE guild_id = $1 AND message_id = $2`,
            [guildId, messageId]
        );
        return result.rows[0] || null;
    }

    static async updateVotes(guildId, messageId, upvotes, downvotes, voters) {
        await query(
            'UPDATE suggestions SET upvotes = $1, downvotes = $2, voters = $3 WHERE guild_id = $4 AND message_id = $5',
            [upvotes, downvotes, JSON.stringify(voters), guildId, messageId]
        );
    }

    static async updateStatus(guildId, messageId, status) {
        await query(
            'UPDATE suggestions SET status = $1 WHERE guild_id = $2 AND message_id = $3',
            [status, guildId, messageId]
        );
    }

    static async getAll(guildId, status = null, limit = 50) {
        
        let queryText = `SELECT id, user_id, message_id, content, status, upvotes, downvotes, created_at 
                         FROM suggestions 
                         WHERE guild_id = $1`;
        let params = [guildId];

        if (status) {
            queryText += ' AND status = $2';
            params.push(status);
            queryText += ' ORDER BY created_at DESC LIMIT $3';
            params.push(limit);
        } else {
            queryText += ' ORDER BY created_at DESC LIMIT $2';
            params.push(limit);
        }

        const result = await query(queryText, params);
        return result.rows;
    }
}

module.exports = Suggestion;

