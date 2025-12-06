const { query } = require('../index');

class ServerCreation {
    static async create(userEmail, serverName, serverId, memory, disk) {
        const result = await query(
            `INSERT INTO server_creations (user_email, server_name, server_id, memory, disk)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING *`,
            [userEmail, serverName, serverId, memory, disk]
        );
        return result.rows[0];
    }

    static async getByServerId(serverId) {
        
        const result = await query(
            `SELECT id, user_email, server_name, memory, disk, created_at 
             FROM server_creations 
             WHERE server_id = $1
             LIMIT 1`,
            [serverId]
        );
        return result.rows[0] || null;
    }

    static async getByUserEmail(userEmail, limit = 50) {
        
        const result = await query(
            `SELECT id, server_name, server_id, memory, disk, created_at 
             FROM server_creations 
             WHERE user_email = $1 
             ORDER BY created_at DESC 
             LIMIT $2`,
            [userEmail, limit]
        );
        return result.rows;
    }

    static async getAll(limit = 50) {
        
        const result = await query(
            `SELECT id, user_email, server_name, server_id, memory, disk, created_at 
             FROM server_creations 
             ORDER BY created_at DESC 
             LIMIT $1`,
            [limit]
        );
        return result.rows;
    }
}

module.exports = ServerCreation;

