const { query } = require('../index');
const { v4: uuidv4 } = require('uuid');

class RegistroCode {
    static async create(userId, guildId, codeExpiryMinutes = 15) {
        const code = uuidv4().replace(/-/g, '').substring(0, 16).toUpperCase();
        const expiresAt = new Date();
        expiresAt.setMinutes(expiresAt.getMinutes() + codeExpiryMinutes);

        const result = await query(
            `INSERT INTO registro_codes (user_id, guild_id, code, expires_at)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [userId, guildId, code, expiresAt]
        );

        return result.rows[0];
    }

    static async getByCode(code) {
        
        const result = await query(
            `SELECT id, user_id, guild_id, expires_at 
             FROM registro_codes 
             WHERE code = $1 AND is_used = false AND expires_at > NOW()
             LIMIT 1`,
            [code]
        );

        return result.rows[0] || null;
    }

    static async updateIP(code, ipAddress, userAgent) {
        await query(
            'UPDATE registro_codes SET ip_address = $1, user_agent = $2 WHERE code = $3',
            [ipAddress, userAgent, code]
        );
    }

    static async markAsUsed(code) {
        await query(
            'UPDATE registro_codes SET is_used = true WHERE code = $1',
            [code]
        );
    }

    static async cleanupExpired() {
        await query(
            'DELETE FROM registro_codes WHERE expires_at < NOW() OR is_used = true'
        );
    }
}

module.exports = RegistroCode;

