const { query } = require('../index');

class BannedIP {
    static async create(ipAddress, reason = null, bannedBy = null, expiresAt = null) {
        const result = await query(
            `INSERT INTO banned_ips (ip_address, reason, banned_by, expires_at)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (ip_address) DO UPDATE
             SET reason = $2, banned_by = $3, expires_at = $4, banned_at = NOW()
             RETURNING *`,
            [ipAddress, reason, bannedBy, expiresAt]
        );

        return result.rows[0];
    }

    static async get(ipAddress) {
        
        const result = await query(
            `SELECT id, reason, banned_by, expires_at, banned_at 
             FROM banned_ips
             WHERE ip_address = $1
             AND (expires_at IS NULL OR expires_at > NOW())
             LIMIT 1`,
            [ipAddress]
        );

        return result.rows[0] || null;
    }

    static async getAll(page = 1, limit = 20) {
        const offset = (page - 1) * limit;
        
        const result = await query(
            `SELECT ip_address, reason, banned_by, expires_at, banned_at 
             FROM banned_ips
             ORDER BY banned_at DESC
             LIMIT $1 OFFSET $2`,
            [limit, offset]
        );

        
        const countResult = await query('SELECT COUNT(*)::int as total FROM banned_ips');
        const total = parseInt(countResult.rows[0].total);

        return {
            bannedIPs: result.rows,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit)
        };
    }

    static async delete(ipAddress) {
        await query(
            'DELETE FROM banned_ips WHERE ip_address = $1',
            [ipAddress]
        );
    }

    static async cleanupExpired() {
        await query(
            'DELETE FROM banned_ips WHERE expires_at IS NOT NULL AND expires_at < NOW()'
        );
    }
}

module.exports = BannedIP;

