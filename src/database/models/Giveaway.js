const { query } = require('../index');

class Giveaway {
    static async create(guildId, channelId, messageId, prize, winners, endsAt, requirements, createdBy) {
        const result = await query(
            `INSERT INTO giveaways (guild_id, channel_id, message_id, prize, winners, ends_at, requirements, created_by)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING *`,
            [guildId, channelId, messageId, prize, winners, endsAt, JSON.stringify(requirements || {}), createdBy]
        );
        return result.rows[0];
    }

    static async getByMessage(guildId, messageId) {
        
        const result = await query(
            `SELECT id, prize, winners, ends_at, requirements, participants, ended, created_by, created_at 
             FROM giveaways 
             WHERE guild_id = $1 AND message_id = $2`,
            [guildId, messageId]
        );
        return result.rows[0] || null;
    }

    static async addParticipant(guildId, messageId, userId) {
        const giveaway = await this.getByMessage(guildId, messageId);
        if (!giveaway) return null;

        const participants = giveaway.participants || [];
        if (participants.includes(userId)) return giveaway;

        participants.push(userId);

        await query(
            'UPDATE giveaways SET participants = $1 WHERE guild_id = $2 AND message_id = $3',
            [JSON.stringify(participants), guildId, messageId]
        );

        return { ...giveaway, participants };
    }

    static async removeParticipant(guildId, messageId, userId) {
        const giveaway = await this.getByMessage(guildId, messageId);
        if (!giveaway) return null;

        const participants = (giveaway.participants || []).filter(id => id !== userId);

        await query(
            'UPDATE giveaways SET participants = $1 WHERE guild_id = $2 AND message_id = $3',
            [JSON.stringify(participants), guildId, messageId]
        );

        return { ...giveaway, participants };
    }

    static async getExpired(limit = 50) {
        
        const result = await query(
            `SELECT id, guild_id, channel_id, message_id, prize, winners, participants, created_by 
             FROM giveaways 
             WHERE ended = false AND ends_at <= NOW()
             ORDER BY ends_at ASC
             LIMIT $1`,
            [limit]
        );
        return result.rows;
    }

    static async end(guildId, messageId) {
        await query(
            'UPDATE giveaways SET ended = true WHERE guild_id = $1 AND message_id = $2',
            [guildId, messageId]
        );
    }

    static async getAllActive(guildId, limit = 50) {
        
        const result = await query(
            `SELECT id, channel_id, message_id, prize, winners, ends_at, participants 
             FROM giveaways 
             WHERE guild_id = $1 AND ended = false 
             ORDER BY ends_at ASC 
             LIMIT $2`,
            [guildId, limit]
        );
        return result.rows;
    }
}

module.exports = Giveaway;

