const { query } = require('../index');

class Poll {
    static async create(guildId, channelId, messageId, question, options, endsAt, createdBy) {
        const result = await query(
            `INSERT INTO polls (guild_id, channel_id, message_id, question, options, ends_at, created_by)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING *`,
            [guildId, channelId, messageId, question, JSON.stringify(options), endsAt, createdBy]
        );
        return result.rows[0];
    }

    static async getByMessage(guildId, messageId) {
        
        const result = await query(
            `SELECT id, question, options, votes, ends_at, ended, created_by 
             FROM polls 
             WHERE guild_id = $1 AND message_id = $2`,
            [guildId, messageId]
        );
        return result.rows[0] || null;
    }

    static async addVote(guildId, messageId, userId, optionIndex) {
        const poll = await this.getByMessage(guildId, messageId);
        if (!poll) return null;

        const votes = poll.votes || {};
        votes[userId] = optionIndex;

        await query(
            'UPDATE polls SET votes = $1 WHERE guild_id = $2 AND message_id = $3',
            [JSON.stringify(votes), guildId, messageId]
        );

        return { ...poll, votes };
    }

    static async getExpired(limit = 50) {
        
        const result = await query(
            `SELECT id, guild_id, channel_id, message_id, question, options, votes, ends_at
             FROM polls 
             WHERE ended = false AND ends_at IS NOT NULL AND ends_at <= NOW()
             ORDER BY ends_at ASC
             LIMIT $1`,
            [limit]
        );
        
        return result.rows.map(row => ({
            ...row,
            options: typeof row.options === 'string' ? JSON.parse(row.options) : row.options,
            votes: typeof row.votes === 'string' ? JSON.parse(row.votes || '{}') : (row.votes || {})
        }));
    }

    static async end(guildId, messageId) {
        await query(
            'UPDATE polls SET ended = true WHERE guild_id = $1 AND message_id = $2',
            [guildId, messageId]
        );
    }
}

module.exports = Poll;

