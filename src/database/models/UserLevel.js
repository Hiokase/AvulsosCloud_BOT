const { query } = require('../index');

class UserLevel {
    static async getOrCreate(guildId, userId) {
        
        let result = await query(
            'SELECT id, xp, level, total_xp, last_message_at FROM user_levels WHERE guild_id = $1 AND user_id = $2 LIMIT 1',
            [guildId, userId]
        );

        if (result.rows.length === 0) {
            result = await query(
                `INSERT INTO user_levels (guild_id, user_id, xp, level, total_xp)
                 VALUES ($1, $2, 0, 0, 0)
                 RETURNING *`,
                [guildId, userId]
            );
        }

        return result.rows[0];
    }

    static async addXP(guildId, userId, xpAmount) {
        const user = await this.getOrCreate(guildId, userId);
        const newXP = user.xp + xpAmount;
        const newTotalXP = user.total_xp + xpAmount;
        
        
        const newLevel = Math.floor(Math.sqrt(newTotalXP / 100));
        const leveledUp = newLevel > user.level;

        await query(
            `UPDATE user_levels 
             SET xp = $1, level = $2, total_xp = $3, last_message_at = NOW()
             WHERE guild_id = $4 AND user_id = $5`,
            [newXP, newLevel, newTotalXP, guildId, userId]
        );

        return { leveledUp, newLevel, newXP };
    }

    static async getLeaderboard(guildId, limit = 10) {
        
        const result = await query(
            `SELECT user_id, xp, level, total_xp, last_message_at
             FROM user_levels 
             WHERE guild_id = $1 
             ORDER BY total_xp DESC NULLS LAST
             LIMIT $2`,
            [guildId, limit]
        );
        return result.rows;
    }

    static async getRank(guildId, userId) {
        
        const userResult = await query(
            'SELECT total_xp FROM user_levels WHERE guild_id = $1 AND user_id = $2 LIMIT 1',
            [guildId, userId]
        );
        
        if (userResult.rows.length === 0) {
            return 1;
        }
        
        const userXP = userResult.rows[0].total_xp || 0;
        
        const rankResult = await query(
            `SELECT COUNT(*) as rank
             FROM user_levels
             WHERE guild_id = $1 AND total_xp > $2`,
            [guildId, userXP]
        );
        
        return parseInt(rankResult.rows[0]?.rank || 0) + 1;
    }
}

module.exports = UserLevel;


