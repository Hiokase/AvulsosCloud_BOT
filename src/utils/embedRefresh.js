const { createEmbed } = require('./embeds');
const { getGuildConfig } = require('./getConfig');
const GuildConfig = require('../database/models/GuildConfig');
const RegistroConfig = require('../database/models/RegistroConfig');
const RegistroSettings = require('../database/models/RegistroSettings');
const BannedIP = require('../database/models/BannedIP');
const RichPresence = require('../database/models/RichPresence');

async function refreshConfigEmbed(interaction, configType) {
    try {
        const guildConfig = await getGuildConfig(interaction.guild.id);
        
        switch (configType) {
            case 'tickets':
                return await refreshTicketsEmbed(interaction, guildConfig);
            case 'registro':
                return await refreshRegistroEmbed(interaction, guildConfig);
            case 'avaliacoes':
                return await refreshAvaliacoesEmbed(interaction, guildConfig);
            case 'ofertas':
                return await refreshOfertasEmbed(interaction, guildConfig);
            case 'logs':
                return await refreshLogsEmbed(interaction, guildConfig);
            case 'cargos':
                return await refreshCargosEmbed(interaction, guildConfig);
            case 'cores':
                return await refreshCoresEmbed(interaction, guildConfig);
            case 'rodape':
                return await refreshRodapeEmbed(interaction, guildConfig);
            case 'api':
                return await refreshApiEmbed(interaction, guildConfig);
            case 'presence':
                return await refreshPresenceEmbed(interaction, guildConfig);
            default:
                return null;
        }
    } catch (error) {
        console.error(`Erro ao atualizar embed de ${configType}:`, error);
        return null;
    }
}

async function refreshTicketsEmbed(interaction, guildConfig) {
    const channels = guildConfig?.channels || {};
    const ticketCategory = interaction.guild.channels.cache.get(channels.ticketCategory || '');
    const ticketSave = interaction.guild.channels.cache.get(channels.ticketSave || '');

    const embed = await createEmbed({
        title: '🎫 Configuração de Tickets',
        description: 'Configure o sistema de tickets do servidor:',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '📁 Categoria de Tickets',
                value: ticketCategory ? `${ticketCategory} (${ticketCategory.id})` : '❌ Não configurado',
                inline: false
            },
            {
                name: '💾 Canal de Salvar Tickets',
                value: ticketSave ? `${ticketSave} (${ticketSave.id})` : '❌ Não configurado',
                inline: false
            }
        ]
    }, interaction.guild.id);

    return embed;
}

async function refreshRegistroEmbed(interaction, guildConfig) {
    const registroConfig = await RegistroConfig.get(interaction.guild.id);
    const registroSettings = await RegistroSettings.get(interaction.guild.id);
    const roles = guildConfig?.roles || {};
    const channels = guildConfig?.channels || {};

    const registroChannel = interaction.guild.channels.cache.get(channels.registroLog || '');
    const registroRoles = registroConfig?.roles || [];
    const autoRole = interaction.guild.roles.cache.get(roles.autoRole || '');
    const webUrl = registroSettings.web_url || process.env.WEB_URL || 'Não configurado';
    const bannedIPsCount = await BannedIP.getAll(1, 1).then(result => result.total).catch(() => 0);

    const embed = await createEmbed({
        title: '🔒 Configuração de Registro Web',
        description: 'Configure todo o sistema de registro via site:',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '👥 Cargos de Registro',
                value: registroRoles.length ? registroRoles.map(r => `<@&${r}>`).join(', ') : '❌ Não configurado',
                inline: false
            },
            {
                name: '📋 Canal de Log',
                value: registroChannel ? `${registroChannel} (${registroChannel.id})` : '❌ Não configurado',
                inline: true
            },
            {
                name: '🔄 Cargo Automático',
                value: autoRole ? `${autoRole} (${autoRole.id})` : '❌ Não configurado',
                inline: true
            },
            {
                name: '🌐 URL do Site',
                value: webUrl !== 'Não configurado' ? webUrl : '❌ Não configurado',
                inline: false
            },
            {
                name: '🛡️ Anti-VPN',
                value: registroSettings.anti_vpn_enabled ? '✅ Ativado' : '❌ Desativado',
                inline: true
            },
            {
                name: '🚫 Bloqueador de Provedor',
                value: registroSettings.provider_blocker_enabled ? '✅ Ativado' : '❌ Desativado',
                inline: true
            },
            {
                name: '⏱️ Expiração do Código',
                value: `${registroSettings.code_expiry_minutes || 15} minutos`,
                inline: true
            },
            {
                name: '🔒 IPs Banidos',
                value: `${bannedIPsCount} IP(s) banido(s)`,
                inline: true
            },
            {
                name: '📝 Provedores Bloqueados',
                value: registroSettings.blocked_providers?.length ? `${registroSettings.blocked_providers.length} provedor(es)` : 'Nenhum',
                inline: true
            }
        ]
    }, interaction.guild.id);

    return embed;
}

async function refreshAvaliacoesEmbed(interaction, guildConfig) {
    const channels = guildConfig?.channels || {};
    const avaliacoesChannel = interaction.guild.channels.cache.get(channels.avaliacoes || '');

    const embed = await createEmbed({
        title: '⭐ Configuração de Avaliações',
        description: 'Configure o canal de avaliações:',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '📝 Canal de Avaliações',
                value: avaliacoesChannel ? `${avaliacoesChannel} (${avaliacoesChannel.id})` : '❌ Não configurado',
                inline: false
            }
        ]
    }, interaction.guild.id);

    return embed;
}

async function refreshOfertasEmbed(interaction, guildConfig) {
    const channels = guildConfig?.channels || {};
    const ofertasChannel = interaction.guild.channels.cache.get(channels.ofertas || '');

    const embed = await createEmbed({
        title: '🎁 Configuração de Ofertas',
        description: 'Configure o canal de ofertas:',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '📝 Canal de Ofertas',
                value: ofertasChannel ? `${ofertasChannel} (${ofertasChannel.id})` : '❌ Não configurado',
                inline: false
            }
        ]
    }, interaction.guild.id);

    return embed;
}

async function refreshLogsEmbed(interaction, guildConfig) {
    const channels = guildConfig?.channels || {};
    const autoRoleLog = interaction.guild.channels.cache.get(channels.autoRoleLog || '');

    const embed = await createEmbed({
        title: '📝 Configuração de Logs',
        description: 'Configure os canais de log:',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '🔄 Log de Auto-Role',
                value: autoRoleLog ? `${autoRoleLog} (${autoRoleLog.id})` : '❌ Não configurado',
                inline: false
            }
        ]
    }, interaction.guild.id);

    return embed;
}

async function refreshCargosEmbed(interaction, guildConfig) {
    const roles = guildConfig?.roles || {};
    const staffRole = interaction.guild.roles.cache.get(roles.staff || '');

    const embed = await createEmbed({
        title: '👥 Configuração de Cargos',
        description: 'Configure os cargos do servidor:',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '👨‍💼 Cargo de Staff',
                value: staffRole ? `${staffRole} (${staffRole.id})` : '❌ Não configurado',
                inline: false
            }
        ]
    }, interaction.guild.id);

    return embed;
}

async function refreshCoresEmbed(interaction, guildConfig) {
    const colors = guildConfig?.colors || {};

    const embed = await createEmbed({
        title: '🎨 Configuração de Cores',
        description: 'Configure as cores do bot:',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '🎨 Cor Primária',
                value: colors.primary || '❌ Não configurado',
                inline: true
            },
            {
                name: '✅ Cor de Sucesso',
                value: colors.success || '❌ Não configurado',
                inline: true
            },
            {
                name: '❌ Cor de Erro',
                value: colors.error || '❌ Não configurado',
                inline: true
            },
            {
                name: '⚠️ Cor de Aviso',
                value: colors.warning || '❌ Não configurado',
                inline: true
            },
            {
                name: 'ℹ️ Cor de Informação',
                value: colors.info || '❌ Não configurado',
                inline: true
            }
        ]
    }, interaction.guild.id);

    return embed;
}

async function refreshRodapeEmbed(interaction, guildConfig) {
    const footer = guildConfig?.footer || {};

    const embed = await createEmbed({
        title: '📄 Configuração de Rodapé',
        description: 'Configure o rodapé das mensagens do bot:',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '📝 Texto do Rodapé',
                value: footer.text && footer.text.trim() ? footer.text.trim() : '❌ Não configurado',
                inline: false
            },
            {
                name: '🖼️ URL do Ícone',
                value: footer.iconURL && footer.iconURL.trim() ? footer.iconURL.trim() : '❌ Não configurado',
                inline: false
            }
        ]
    }, interaction.guild.id);

    return embed;
}

async function refreshApiEmbed(interaction, guildConfig) {
    const api = guildConfig?.api || {};

    const embed = await createEmbed({
        title: '🔧 Configuração de API',
        description: 'Configure as APIs do bot:',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '🔑 API Key do Pterodactyl',
                value: api.pterodactyl?.key ? '✅ Configurado (oculto)' : '❌ Não configurado',
                inline: false
            },
            {
                name: '🌐 URL da API do Pterodactyl',
                value: api.pterodactyl?.url || '❌ Não configurado',
                inline: false
            }
        ]
    }, interaction.guild.id);

    return embed;
}

async function refreshPresenceEmbed(interaction, guildConfig) {
    const RichPresence = require('../database/models/RichPresence');
    const GuildConfig = require('../database/models/GuildConfig');
    const presences = await RichPresence.getAll(interaction.guild.id);
    const activePresences = presences.filter(p => p.isActive);
    const rotationInterval = await GuildConfig.getRotationInterval(interaction.guild.id);
    
    const activityTypeMap = {
        'Playing': 'Jogando',
        'Watching': 'Assistindo',
        'Listening': 'Ouvindo',
        'Streaming': 'Transmitindo',
        'Competing': 'Competindo'
    };
    
    const statusMap = {
        'online': '🟢 Online',
        'idle': '🟡 Ausente',
        'dnd': '🔴 Ocupado',
        'invisible': '⚫ Invisível'
    };
    
    let presencesList = 'Nenhuma presence configurada.';
    if (presences.length > 0) {
        presencesList = presences.map((p, index) => {
            const type = activityTypeMap[p.type] || p.type;
            const status = statusMap[p.status] || p.status;
            const active = p.isActive ? '✅' : '❌';
            const urlInfo = p.url ? `\n   URL: ${p.url.substring(0, 50)}${p.url.length > 50 ? '...' : ''}` : '';
            return `${active} **${index + 1}.** ${p.name}\n   Tipo: ${type} | Status: ${status}${urlInfo}`;
        }).join('\n\n');
    }
    
    const embed = await createEmbed({
        title: '🎮 Configuração de Rich Presence',
        description: 'Gerencie as presences do bot:',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '📊 Estatísticas',
                value: `Total: ${presences.length} | Ativas: ${activePresences.length}`,
                inline: true
            },
            {
                name: '⏱️ Intervalo de Rotação',
                value: `${rotationInterval} minuto(s)`,
                inline: true
            },
            {
                name: '📋 Presences',
                value: presencesList.length > 1024 ? presencesList.substring(0, 1020) + '...' : presencesList,
                inline: false
            }
        ]
    }, interaction.guild.id);
    
    return embed;
}

function detectConfigTypeFromCustomId(customId) {
    if (customId.includes('tickets')) return 'tickets';
    if (customId.includes('registro')) return 'registro';
    if (customId.includes('avaliacoes')) return 'avaliacoes';
    if (customId.includes('ofertas')) return 'ofertas';
    if (customId.includes('logs')) return 'logs';
    if (customId.includes('cargos')) return 'cargos';
    if (customId.includes('cores')) return 'cores';
    if (customId.includes('rodape')) return 'rodape';
    if (customId.includes('api')) return 'api';
    if (customId.includes('presence')) return 'presence';
    return null;
}

module.exports = {
    refreshConfigEmbed,
    refreshTicketsEmbed,
    refreshRegistroEmbed,
    refreshAvaliacoesEmbed,
    refreshOfertasEmbed,
    refreshLogsEmbed,
    refreshCargosEmbed,
    refreshCoresEmbed,
    refreshRodapeEmbed,
    refreshApiEmbed,
    refreshPresenceEmbed,
    detectConfigTypeFromCustomId
};

