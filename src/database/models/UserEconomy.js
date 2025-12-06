const { query } = require('../index');

class UserEconomy {
    static async getOrCreate(guildId, userId) {
        
        let result = await query(
            'SELECT id, balance, last_daily FROM user_economy WHERE guild_id = $1 AND user_id = $2 LIMIT 1',
            [guildId, userId]
        );

        if (result.rows.length === 0) {
            result = await query(
                `INSERT INTO user_economy (guild_id, user_id, balance, last_daily)
                 VALUES ($1, $2, 0, NULL)
                 RETURNING *`,
                [guildId, userId]
            );
        }

        return result.rows[0];
    }

    static async addBalance(guildId, userId, amount) {
        const user = await this.getOrCreate(guildId, userId);
        const newBalance = user.balance + amount;

        await query(
            'UPDATE user_economy SET balance = $1 WHERE guild_id = $2 AND user_id = $3',
            [newBalance, guildId, userId]
        );

        return newBalance;
    }

    static async removeBalance(guildId, userId, amount) {
        const user = await this.getOrCreate(guildId, userId);
        const newBalance = Math.max(0, user.balance - amount);

        await query(
            'UPDATE user_economy SET balance = $1 WHERE guild_id = $2 AND user_id = $3',
            [newBalance, guildId, userId]
        );

        return newBalance;
    }

    static async setDaily(guildId, userId) {
        await query(
            `UPDATE user_economy 
             SET last_daily = NOW() 
             WHERE guild_id = $1 AND user_id = $2`,
            [guildId, userId]
        );
    }

    static async canClaimDaily(guildId, userId) {
        const user = await this.getOrCreate(guildId, userId);
        if (!user.last_daily) return true;

        const lastDaily = new Date(user.last_daily);
        const now = new Date();
        const diffHours = (now - lastDaily) / (1000 * 60 * 60);

        return diffHours >= 24;
    }

    static async getLeaderboard(guildId, limit = 10) {
        
        const result = await query(
            `SELECT user_id, balance, last_daily
             FROM user_economy 
             WHERE guild_id = $1 
             ORDER BY balance DESC NULLS LAST
             LIMIT $2`,
            [guildId, limit]
        );
        return result.rows;
    }

    static async transfer(fromGuildId, fromUserId, toGuildId, toUserId, amount) {
        const fromUser = await this.getOrCreate(fromGuildId, fromUserId);
        if (fromUser.balance < amount) {
            throw new Error('Saldo insuficiente');
        }

        await this.removeBalance(fromGuildId, fromUserId, amount);
        await this.addBalance(toGuildId, toUserId, amount);
    }
}

module.exports = UserEconomy;

