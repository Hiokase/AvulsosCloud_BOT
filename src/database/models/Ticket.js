const { query } = require('../index');

class Ticket {
    static async create(channelId, userId, staffRoleId, type) {
        const result = await query(
            `INSERT INTO tickets (channel_id, user_id, staff_role_id, type)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (channel_id) DO NOTHING
             RETURNING *`,
            [channelId, userId, staffRoleId, type]
        );
        return result.rows[0];
    }

    static async getByChannel(channelId) {
        
        const result = await query(
            `SELECT id, user_id, staff_role_id, type, created_at, closed_at 
             FROM tickets 
             WHERE channel_id = $1
             LIMIT 1`,
            [channelId]
        );
        return result.rows[0] || null;
    }

    static async getByUser(userId, limit = 10) {
        
        const result = await query(
            `SELECT id, channel_id, staff_role_id, type, created_at 
             FROM tickets 
             WHERE user_id = $1 AND closed_at IS NULL
             ORDER BY created_at DESC
             LIMIT $2`,
            [userId, limit]
        );
        return result.rows;
    }

    static async close(channelId) {
        const result = await query(
            'UPDATE tickets SET closed_at = NOW() WHERE channel_id = $1 RETURNING *',
            [channelId]
        );
        return result.rows[0] || null;
    }

    static async delete(channelId) {
        await query('DELETE FROM tickets WHERE channel_id = $1', [channelId]);
    }

    static async getAllOpen(limit = 100) {
        
        const result = await query(
            `SELECT id, channel_id, user_id, staff_role_id, type, created_at 
             FROM tickets 
             WHERE closed_at IS NULL
             ORDER BY created_at DESC
             LIMIT $1`,
            [limit]
        );
        return result.rows;
    }

    static async updateStaff(channelId, staffId) {
        const result = await query(
            'UPDATE tickets SET staff_role_id = $1 WHERE channel_id = $2 RETURNING *',
            [staffId, channelId]
        );
        return result.rows[0] || null;
    }
}

module.exports = Ticket;

