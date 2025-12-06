const { query } = require('../index');

class WordFilter {
    static async create(guildId, word, action, whitelistChannels = [], whitelistRoles = []) {
        const result = await query(
            `INSERT INTO word_filters (guild_id, word, action, whitelist_channels, whitelist_roles)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (guild_id, word) DO UPDATE SET action = $3, whitelist_channels = $4, whitelist_roles = $5
             RETURNING *`,
            [guildId, word, action, JSON.stringify(whitelistChannels), JSON.stringify(whitelistRoles)]
        );
        return result.rows[0];
    }

    static async getAll(guildId) {
        
        const result = await query(
            `SELECT id, word, action, whitelist_channels, whitelist_roles 
             FROM word_filters 
             WHERE guild_id = $1
             ORDER BY word ASC`,
            [guildId]
        );
        return result.rows;
    }

    static async delete(guildId, word) {
        await query(
            'DELETE FROM word_filters WHERE guild_id = $1 AND word = $2',
            [guildId, word]
        );
    }

    static async checkMessage(guildId, content, channelId, roleIds) {
        const filters = await this.getAll(guildId);
        const lowerContent = content.toLowerCase();

        for (const filter of filters) {
            const whitelistChannels = filter.whitelist_channels || [];
            const whitelistRoles = filter.whitelist_roles || [];

            
            if (whitelistChannels.includes(channelId)) continue;
            if (roleIds.some(roleId => whitelistRoles.includes(roleId))) continue;

            
            if (lowerContent.includes(filter.word.toLowerCase())) {
                return { matched: true, filter };
            }
        }

        return { matched: false };
    }
}

module.exports = WordFilter;

