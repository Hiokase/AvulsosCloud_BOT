const { query } = require('../index');

class Reminder {
    static async create(guildId, userId, channelId, message, remindAt, recurring = null) {
        const result = await query(
            `INSERT INTO reminders (guild_id, user_id, channel_id, message, remind_at, recurring)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING *`,
            [guildId, userId, channelId, message, remindAt, recurring]
        );
        return result.rows[0];
    }

    static async getDue(limit = 100) {
        
        const result = await query(
            `SELECT id, guild_id, user_id, channel_id, message, remind_at, recurring 
             FROM reminders 
             WHERE completed = false AND remind_at <= NOW()
             ORDER BY remind_at ASC
             LIMIT $1`,
            [limit]
        );
        return result.rows;
    }

    static async complete(reminderId) {
        await query(
            'UPDATE reminders SET completed = true WHERE id = $1',
            [reminderId]
        );
    }

    static async updateNextRemind(reminderId, nextRemindAt) {
        await query(
            'UPDATE reminders SET remind_at = $1, completed = false WHERE id = $2',
            [nextRemindAt, reminderId]
        );
    }

    static async getAllByUser(guildId, userId, limit = 50) {
        
        const result = await query(
            `SELECT id, channel_id, message, remind_at, recurring 
             FROM reminders 
             WHERE guild_id = $1 AND user_id = $2 AND completed = false 
             ORDER BY remind_at ASC 
             LIMIT $3`,
            [guildId, userId, limit]
        );
        return result.rows;
    }

    static async delete(reminderId) {
        await query('DELETE FROM reminders WHERE id = $1', [reminderId]);
    }
}

module.exports = Reminder;

