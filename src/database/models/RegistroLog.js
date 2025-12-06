const { query } = require('../index');

class RegistroLog {
    static async create(data) {
        const result = await query(
            `INSERT INTO registro_logs (
                user_id, guild_id, code, ip_address, user_agent,
                is_vpn, vpn_provider, is_proxy, is_tor,
                country, city, provider_name, roles_assigned,
                status, blocked_reason, ip_info
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
             RETURNING *`,
            [
                data.userId,
                data.guildId,
                data.code || null,
                data.ipAddress || null,
                data.userAgent || null,
                data.isVpn || false,
                data.vpnProvider || null,
                data.isProxy || false,
                data.isTor || false,
                data.country || null,
                data.city || null,
                data.providerName || null,
                JSON.stringify(data.rolesAssigned || []),
                data.status,
                data.blockedReason || null,
                data.ipInfo ? JSON.stringify(data.ipInfo) : null
            ]
        );

        return result.rows[0];
    }

    static async getByUserId(userId, limit = 10) {
        
        const result = await query(
            `SELECT id, guild_id, code, ip_address, country, city, status, roles_assigned, created_at 
             FROM registro_logs
             WHERE user_id = $1
             ORDER BY created_at DESC
             LIMIT $2`,
            [userId, limit]
        );

        return result.rows;
    }

    static async getByGuildId(guildId, page = 1, limit = 10) {
        const offset = (page - 1) * limit;
        
        const result = await query(
            `SELECT id, user_id, code, ip_address, country, city, status, roles_assigned, created_at 
             FROM registro_logs
             WHERE guild_id = $1
             ORDER BY created_at DESC
             LIMIT $2 OFFSET $3`,
            [guildId, limit, offset]
        );

        
        const countResult = await query(
            'SELECT COUNT(*)::int as total FROM registro_logs WHERE guild_id = $1',
            [guildId]
        );

        const total = parseInt(countResult.rows[0].total);

        return {
            logs: result.rows,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit)
        };
    }

    static async getByCode(code) {
        
        const result = await query(
            `SELECT id, user_id, guild_id, ip_address, country, city, status, roles_assigned, created_at 
             FROM registro_logs 
             WHERE code = $1 
             ORDER BY created_at DESC 
             LIMIT 1`,
            [code]
        );

        return result.rows[0] || null;
    }
}

module.exports = RegistroLog;

