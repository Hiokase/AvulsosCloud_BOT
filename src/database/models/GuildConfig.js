const { query } = require('../index');

class GuildConfig {
    static async get(guildId) {
        
        const result = await query(
            `SELECT guild_id, channels, roles, colors, footer, api, rotation_interval_minutes 
             FROM guild_config 
             WHERE guild_id = $1
             LIMIT 1`,
            [guildId]
        );
        
        if (!result.rows[0]) {
            return null;
        }
        
        const config = result.rows[0];
        
        const parseJsonbField = (field) => {
            if (!field) return {};
            if (typeof field === 'string') {
                try {
                    return JSON.parse(field);
                } catch {
                    return {};
                }
            }
            return field || {};
        };
        
        return {
            guildId: config.guild_id,
            channels: parseJsonbField(config.channels),
            roles: parseJsonbField(config.roles),
            colors: parseJsonbField(config.colors),
            footer: parseJsonbField(config.footer),
            api: parseJsonbField(config.api)
        };
    }

    static async createOrUpdate(guildId, data) {
        const existing = await this.get(guildId);
        
        const channels = existing?.channels || {};
        const roles = existing?.roles || {};
        const colors = existing?.colors || {};
        const footer = existing?.footer || {};
        const api = existing?.api || {};

        if (data.channels) Object.assign(channels, data.channels);
        if (data.roles) Object.assign(roles, data.roles);
        if (data.colors) Object.assign(colors, data.colors);
        if (data.footer) Object.assign(footer, data.footer);
        if (data.api) Object.assign(api, data.api);

        const result = await query(
            `INSERT INTO guild_config (guild_id, channels, roles, colors, footer, api, updated_at)
             VALUES ($1, $2::jsonb, $3::jsonb, $4::jsonb, $5::jsonb, $6::jsonb, NOW())
             ON CONFLICT (guild_id) 
             DO UPDATE SET 
                 channels = $2::jsonb,
                 roles = $3::jsonb,
                 colors = $4::jsonb,
                 footer = $5::jsonb,
                 api = $6::jsonb,
                 updated_at = NOW()
             RETURNING *`,
            [
                guildId,
                JSON.stringify(channels),
                JSON.stringify(roles),
                JSON.stringify(colors),
                JSON.stringify(footer),
                JSON.stringify(api)
            ]
        );

        const config = result.rows[0];
        
        const parseJsonbField = (field) => {
            if (!field) return {};
            if (typeof field === 'string') {
                try {
                    return JSON.parse(field);
                } catch {
                    return {};
                }
            }
            return field || {};
        };
        
        return {
            guildId: config.guild_id,
            channels: parseJsonbField(config.channels),
            roles: parseJsonbField(config.roles),
            colors: parseJsonbField(config.colors),
            footer: parseJsonbField(config.footer),
            api: parseJsonbField(config.api)
        };
    }

    static async updateChannel(guildId, key, value) {
        const existing = await this.get(guildId);
        const channels = existing?.channels || {};
        channels[key] = value;
        
        return await this.createOrUpdate(guildId, { channels });
    }

    static async updateRole(guildId, key, value) {
        const existing = await this.get(guildId);
        const roles = existing?.roles || {};
        roles[key] = value;
        
        return await this.createOrUpdate(guildId, { roles });
    }

    static async updateColor(guildId, key, value) {
        const existing = await this.get(guildId);
        const colors = existing?.colors || {};
        colors[key] = value;
        
        return await this.createOrUpdate(guildId, { colors });
    }

    static async updateFooter(guildId, data) {
        return await this.createOrUpdate(guildId, { footer: data });
    }

    static async updateApi(guildId, data) {
        return await this.createOrUpdate(guildId, { api: data });
    }

    static async updateRotationInterval(guildId, minutes) {
        const exists = await query(
            'SELECT guild_id FROM guild_config WHERE guild_id = $1',
            [guildId]
        );
        
        if (exists.rows.length > 0) {
            await query(
                'UPDATE guild_config SET rotation_interval_minutes = $1 WHERE guild_id = $2',
                [minutes, guildId]
            );
        } else {
            await query(
                'INSERT INTO guild_config (guild_id, rotation_interval_minutes) VALUES ($1, $2)',
                [guildId, minutes]
            );
        }
    }

    static async getRotationInterval(guildId) {
        const result = await query(
            'SELECT rotation_interval_minutes FROM guild_config WHERE guild_id = $1',
            [guildId]
        );
        
        if (result.rows[0] && result.rows[0].rotation_interval_minutes) {
            return result.rows[0].rotation_interval_minutes;
        }
        
        return 5; 
    }
}

module.exports = GuildConfig;

