const { query } = require('../index');

class RegistroSettings {
    static async get(guildId) {
        const result = await query(
            'SELECT * FROM registro_settings WHERE guild_id = $1',
            [guildId]
        );

        if (!result.rows[0]) {
            return await this.createDefault(guildId);
        }

        const config = result.rows[0];
        if (config.blocked_providers && typeof config.blocked_providers !== 'object') {
            try {
                config.blocked_providers = JSON.parse(config.blocked_providers);
            } catch {
                config.blocked_providers = [];
            }
        }

        return config;
    }

    static async createDefault(guildId) {
        const result = await query(
            `INSERT INTO registro_settings (guild_id, anti_vpn_enabled, provider_blocker_enabled, blocked_providers, code_expiry_minutes)
             VALUES ($1, true, false, '[]'::jsonb, 15)
             RETURNING *`,
            [guildId]
        );

        return result.rows[0];
    }

    static async update(guildId, data) {
        const updates = [];
        const values = [];
        let paramCount = 1;

        if (data.antiVpnEnabled !== undefined) {
            updates.push(`anti_vpn_enabled = $${paramCount++}`);
            values.push(data.antiVpnEnabled);
        }

        if (data.providerBlockerEnabled !== undefined) {
            updates.push(`provider_blocker_enabled = $${paramCount++}`);
            values.push(data.providerBlockerEnabled);
        }

        if (data.blockedProviders !== undefined) {
            updates.push(`blocked_providers = $${paramCount++}::jsonb`);
            values.push(JSON.stringify(data.blockedProviders));
        }

        if (data.codeExpiryMinutes !== undefined) {
            updates.push(`code_expiry_minutes = $${paramCount++}`);
            values.push(data.codeExpiryMinutes);
        }

        if (data.webUrl !== undefined) {
            updates.push(`web_url = $${paramCount++}`);
            values.push(data.webUrl);
        }

        if (updates.length === 0) {
            return await this.get(guildId);
        }

        updates.push(`updated_at = NOW()`);
        values.push(guildId);

        const result = await query(
            `UPDATE registro_settings SET ${updates.join(', ')} WHERE guild_id = $${paramCount} RETURNING *`,
            values
        );

        if (!result.rows[0]) {
            return await this.createDefault(guildId);
        }

        const config = result.rows[0];
        if (config.blocked_providers && typeof config.blocked_providers !== 'object') {
            try {
                config.blocked_providers = JSON.parse(config.blocked_providers);
            } catch {
                config.blocked_providers = [];
            }
        }

        return config;
    }
}

module.exports = RegistroSettings;

