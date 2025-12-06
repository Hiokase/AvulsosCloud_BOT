const { query } = require('../index');

class Avaliacao {
    static async create(userId) {
        const result = await query(
            'INSERT INTO avaliacoes (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING RETURNING *',
            [userId]
        );
        return result.rows[0];
    }

    static async exists(userId) {
        const result = await query(
            'SELECT EXISTS(SELECT 1 FROM avaliacoes WHERE user_id = $1)',
            [userId]
        );
        return result.rows[0].exists;
    }

    static async getAll() {
        const result = await query('SELECT user_id FROM avaliacoes');
        return result.rows.map(row => row.user_id);
    }

    static async delete(userId) {
        await query('DELETE FROM avaliacoes WHERE user_id = $1', [userId]);
    }
}

module.exports = Avaliacao;

