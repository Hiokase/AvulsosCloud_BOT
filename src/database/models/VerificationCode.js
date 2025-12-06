const { query } = require('../index');

class VerificationCode {
    static async create(userId, code, expirationMinutes = 5) {
        const expiresAt = new Date();
        expiresAt.setMinutes(expiresAt.getMinutes() + expirationMinutes);

        await this.cleanupExpired();

        const result = await query(
            `INSERT INTO verification_codes (user_id, code, expires_at)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [userId, code, expiresAt]
        );
        return result.rows[0];
    }

    static async get(userId) {
        await this.cleanupExpired();
        const result = await query(
            'SELECT * FROM verification_codes WHERE user_id = $1 AND expires_at > NOW() ORDER BY created_at DESC LIMIT 1',
            [userId]
        );
        return result.rows[0] || null;
    }

    static async verify(userId, code) {
        const verification = await this.get(userId);
        if (!verification) return false;
        
        if (verification.code === code) {
            await this.delete(userId);
            return true;
        }
        return false;
    }

    static async delete(userId) {
        await query('DELETE FROM verification_codes WHERE user_id = $1', [userId]);
    }

    static async cleanupExpired() {
        await query('DELETE FROM verification_codes WHERE expires_at < NOW()');
    }

    static async cleanupAll() {
        await query('DELETE FROM verification_codes');
    }
}

module.exports = VerificationCode;

