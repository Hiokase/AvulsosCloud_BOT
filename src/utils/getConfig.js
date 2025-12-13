const GuildConfig = require('../database/models/GuildConfig');

let configCache = new Map();

async function getGuildConfig(guildId) {
    if (!guildId) return getDefaultConfig();

    if (configCache.has(guildId)) {
        return configCache.get(guildId);
    }

    try {
        const dbConfig = await GuildConfig.get(guildId);
        const config = mergeWithDefaults(dbConfig);
        configCache.set(guildId, config);
        return config;
    } catch (error) {
        console.error(`Erro ao buscar configuração para guild ${guildId}:`, error);
        return getDefaultConfig();
    }
}

function getDefaultConfig() {
    return {
        channels: {
            ticketCategory: process.env.CHANNEL_TICKET_CATEGORY || null,
            avaliacoes: process.env.CHANNEL_AVALIACOES || null,
            ofertas: process.env.CHANNEL_OFERTAS || null,
            registroLog: process.env.CHANNEL_REGISTRO_LOG || null,
            ticketSave: process.env.CHANNEL_TICKET_SAVE || null,
            autoRoleLog: process.env.CHANNEL_AUTOROLE_LOG || null
        },
        roles: {
            staff: process.env.ROLE_STAFF || null,
            autoRole: process.env.ROLE_AUTOROLE || null,
            registro: getRegistroRolesFromEnv()
        },
        colors: {
            primary: process.env.COLOR_PRIMARY || '#a503fc',
            success: process.env.COLOR_SUCCESS || '#34eb95',
            error: process.env.COLOR_ERROR || '#eb344c',
            warning: process.env.COLOR_WARNING || '#f1c40f',
            info: process.env.COLOR_INFO || '#3498db'
        },
        footer: {
            text: process.env.FOOTER_TEXT || 'By Hokase - Todos os direitos reservados',
            iconURL: process.env.FOOTER_ICON_URL || 'https://i.imgur.com/8KeJN65.png'
        },
        api: {
            pterodactyl: {
                key: process.env.PTERODACTYL_API_KEY || null,
                url: process.env.PTERODACTYL_API_URL || null
            }
        }
    };
}

function getRegistroRolesFromEnv() {
    const roles = [];
    for (let i = 1; i <= 10; i++) {
        const role = process.env[`ROLE_REGISTRO_${i}`];
        if (role) roles.push(role);
    }
    return roles.length > 0 ? roles : [];
}

function mergeWithDefaults(dbConfig) {
    const defaults = getDefaultConfig();

    if (!dbConfig) {
        return defaults;
    }

    const dbChannels = dbConfig.channels || {};
    const dbRoles = dbConfig.roles || {};
    const dbColors = dbConfig.colors || {};
    const dbFooter = dbConfig.footer || {};
    const dbApi = dbConfig.api?.pterodactyl || {};

    return {
        channels: {
            ticketCategory: dbChannels.ticketCategory ?? defaults.channels.ticketCategory,
            avaliacoes: dbChannels.avaliacoes ?? defaults.channels.avaliacoes,
            ofertas: dbChannels.ofertas ?? defaults.channels.ofertas,
            registroLog: dbChannels.registroLog ?? defaults.channels.registroLog,
            ticketSave: dbChannels.ticketSave ?? defaults.channels.ticketSave,
            autoRoleLog: dbChannels.autoRoleLog ?? defaults.channels.autoRoleLog
        },
        roles: {
            staff: dbRoles.staff ?? defaults.roles.staff,
            autoRole: dbRoles.autoRole ?? defaults.roles.autoRole,
            registro: dbRoles.registro ?? defaults.roles.registro,
            ticketTeamRole: dbRoles.ticketTeamRole ?? null,
            ticketMentionRoles: dbRoles.ticketMentionRoles ?? []
        },
        colors: {
            primary: dbColors.primary ?? defaults.colors.primary,
            success: dbColors.success ?? defaults.colors.success,
            error: dbColors.error ?? defaults.colors.error,
            warning: dbColors.warning ?? defaults.colors.warning,
            info: dbColors.info ?? defaults.colors.info
        },
        footer: {
            text: dbFooter.text ?? defaults.footer.text,
            iconURL: dbFooter.iconURL ?? defaults.footer.iconURL
        },
        api: {
            pterodactyl: {
                key: dbApi.key ?? defaults.api.pterodactyl.key,
                url: dbApi.url ?? defaults.api.pterodactyl.url
            }
        }
    };
}

function clearCache(guildId) {
    if (guildId) {
        configCache.delete(guildId);
    } else {
        configCache.clear();
    }
}

module.exports = {
    getGuildConfig,
    clearCache,
    getDefaultConfig
};

