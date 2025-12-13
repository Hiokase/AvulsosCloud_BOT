const { createEmbed } = require('./embeds');
const { getGuildConfig } = require('./getConfig');
const GuildConfig = require('../database/models/GuildConfig');
const RegistroConfig = require('../database/models/RegistroConfig');
const RegistroSettings = require('../database/models/RegistroSettings');
const BannedIP = require('../database/models/BannedIP');
const RichPresence = require('../database/models/RichPresence');
const WordFilter = require('../database/models/WordFilter');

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
            case 'moderacao':
                return await refreshModeracaoEmbed(interaction, guildConfig);
            case 'automod':
                return await refreshAutomodEmbed(interaction, guildConfig);
            case 'levels':
                return await refreshLevelsEmbed(interaction, guildConfig);
            case 'economy':
                return await refreshEconomyEmbed(interaction, guildConfig);
            case 'giveaway':
                return await refreshGiveawayEmbed(interaction, guildConfig);
            case 'sugestoes':
                return await refreshSugestoesEmbed(interaction, guildConfig);
            case 'lembretes':
                return await refreshLembretesEmbed(interaction, guildConfig);
            case 'enquetes':
                return await refreshEnquetesEmbed(interaction, guildConfig);
            case 'welcome':
                return await refreshWelcomeEmbed(interaction, guildConfig);
            case 'leave':
                return await refreshLeaveEmbed(interaction, guildConfig);
            case 'birthday':
                return await refreshBirthdayEmbed(interaction, guildConfig);
            case 'advanced_logs':
                return await refreshAdvancedLogsEmbed(interaction, guildConfig);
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
    const roles = guildConfig?.roles || {};
    const ticketCategory = interaction.guild.channels.cache.get(channels.ticketCategory || '');
    const ticketSave = interaction.guild.channels.cache.get(channels.ticketSave || '');
    const ticketTeamRole = interaction.guild.roles.cache.get(roles.ticketTeamRole || '');
    const ticketMentionRoles = roles.ticketMentionRoles || [];

    const mentionRolesText = ticketMentionRoles.length > 0
        ? ticketMentionRoles.map(roleId => {
            const role = interaction.guild.roles.cache.get(roleId);
            return role ? `<@&${roleId}>` : null;
        }).filter(Boolean).join(', ') || 'Nenhum cargo válido'
        : '❌ Não configurado';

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
            },
            {
                name: '👥 Cargo da Equipe',
                value: ticketTeamRole ? `${ticketTeamRole} (${ticketTeamRole.id})` : '❌ Não configurado',
                inline: true
            },
            {
                name: '🔔 Cargos para Mencionar',
                value: mentionRolesText,
                inline: true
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

async function refreshModeracaoEmbed(interaction, guildConfig) {
    const moderationConfig = guildConfig?.moderation || {};
    const muteRole = interaction.guild.roles.cache.get(moderationConfig.muteRoleId || '');
    const maxWarns = moderationConfig.maxWarns || 0;
    const autoAction = moderationConfig.autoAction || 'none';

    const embed = await createEmbed({
        title: '🛡️ Configuração de Moderação',
        description: 'Configure o sistema de moderação do servidor',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '🔇 Cargo de Mute',
                value: muteRole ? `${muteRole} (${muteRole.id})` : '❌ Não configurado',
                inline: true
            },
            {
                name: '⚠️ Auto-Punição por Warns',
                value: maxWarns > 0 ? `Após ${maxWarns} warns: ${autoAction === 'kick' ? 'Kick' : autoAction === 'ban' ? 'Ban' : 'Nenhuma'}` : '❌ Desativado',
                inline: true
            }
        ]
    }, interaction.guild.id);

    return embed;
}

async function refreshAutomodEmbed(interaction, guildConfig) {
    const automodConfig = guildConfig?.automod || {};
    const wordFilters = await WordFilter.getAll(interaction.guild.id);

    const embed = await createEmbed({
        title: '🤖 Configuração de Auto-Moderação',
        description: 'Configure a moderação automática',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '🔤 Filtro de Palavras',
                value: automodConfig.wordFilterEnabled ? `✅ Ativado (${wordFilters.length} palavra(s))` : '❌ Desativado',
                inline: true
            },
            {
                name: '🚫 Anti-Spam',
                value: automodConfig.antiSpamEnabled ? `✅ Ativado` : '❌ Desativado',
                inline: true
            },
            {
                name: '🔗 Anti-Links',
                value: automodConfig.antiLinkEnabled ? `✅ Ativado` : '❌ Desativado',
                inline: true
            }
        ]
    }, interaction.guild.id);

    return embed;
}

async function refreshLevelsEmbed(interaction, guildConfig) {
    const levelsConfig = guildConfig?.levels || {};
    const levelUpChannel = interaction.guild.channels.cache.get(levelsConfig.levelUpChannel || '');

    const embed = await createEmbed({
        title: '📊 Configuração de Levels/XP',
        description: 'Configure o sistema de níveis do servidor',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '📈 Status',
                value: levelsConfig.enabled ? '✅ Ativado' : '❌ Desativado',
                inline: true
            },
            {
                name: '📢 Canal de Level Up',
                value: levelUpChannel ? `${levelUpChannel} (${levelUpChannel.id})` : '❌ Não configurado',
                inline: true
            },
            {
                name: '⏱️ Cooldown',
                value: `${levelsConfig.cooldown || 60} segundos`,
                inline: true
            },
            {
                name: '💰 XP por Mensagem',
                value: `${levelsConfig.minXP || 15}-${levelsConfig.maxXP || 25} XP`,
                inline: true
            }
        ]
    }, interaction.guild.id);

    return embed;
}

async function refreshEconomyEmbed(interaction, guildConfig) {
    const economyConfig = guildConfig?.economy || {};

    const embed = await createEmbed({
        title: '💰 Configuração de Economia',
        description: 'Configure o sistema de economia do servidor',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '💵 Recompensa Diária',
                value: `${economyConfig.dailyAmount || 100} moedas`,
                inline: true
            }
        ]
    }, interaction.guild.id);

    return embed;
}

async function refreshGiveawayEmbed(interaction, guildConfig) {
    const embed = await createEmbed({
        title: '🎉 Configuração de Giveaways',
        description: 'Use o comando `/giveaway` para criar sorteios',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: 'ℹ️ Informação',
                value: 'As enquetes são criadas através do comando `/giveaway` e gerenciadas automaticamente.',
                inline: false
            }
        ]
    }, interaction.guild.id);

    return embed;
}

async function refreshSugestoesEmbed(interaction, guildConfig) {
    const channels = guildConfig?.channels || {};
    const suggestionsChannel = interaction.guild.channels.cache.get(channels.suggestions || '');

    const embed = await createEmbed({
        title: '💡 Configuração de Sugestões',
        description: 'Configure o sistema de sugestões',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '📝 Canal de Sugestões',
                value: suggestionsChannel ? `${suggestionsChannel} (${suggestionsChannel.id})` : '❌ Não configurado',
                inline: false
            }
        ]
    }, interaction.guild.id);

    return embed;
}

async function refreshLembretesEmbed(interaction, guildConfig) {
    const embed = await createEmbed({
        title: '⏰ Configuração de Lembretes',
        description: 'Os lembretes são criados através do comando `/remind`',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: 'ℹ️ Informação',
                value: 'Use o comando `/remind` para criar lembretes personalizados.',
                inline: false
            }
        ]
    }, interaction.guild.id);

    return embed;
}

async function refreshEnquetesEmbed(interaction, guildConfig) {
    const embed = await createEmbed({
        title: '📊 Configuração de Enquetes',
        description: 'Use o comando `/poll` para criar enquetes',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: 'ℹ️ Informação',
                value: 'As enquetes são criadas através do comando `/poll` e gerenciadas automaticamente.',
                inline: false
            }
        ]
    }, interaction.guild.id);

    return embed;
}

async function refreshWelcomeEmbed(interaction, guildConfig) {
    const welcomeConfig = guildConfig?.welcome || {};
    const welcomeChannel = interaction.guild.channels.cache.get(welcomeConfig.channelId || '');

    const embed = await createEmbed({
        title: '👋 Configuração de Boas-Vindas',
        description: 'Configure as mensagens de boas-vindas',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '📢 Status',
                value: welcomeConfig.enabled ? '✅ Ativado' : '❌ Desativado',
                inline: true
            },
            {
                name: '📝 Canal',
                value: welcomeChannel ? `${welcomeChannel} (${welcomeChannel.id})` : '❌ Não configurado',
                inline: true
            },
            {
                name: '💬 Mensagem',
                value: welcomeConfig.message ? (welcomeConfig.message.length > 100 ? welcomeConfig.message.substring(0, 100) + '...' : welcomeConfig.message) : '❌ Não configurado',
                inline: false
            },
            {
                name: '📨 DM',
                value: welcomeConfig.dmEnabled ? (welcomeConfig.dmMessage ? '✅ Ativado' : '⚠️ Ativado mas sem mensagem') : '❌ Desativado',
                inline: true
            }
        ]
    }, interaction.guild.id);

    return embed;
}

async function refreshLeaveEmbed(interaction, guildConfig) {
    const leaveConfig = guildConfig?.leave || {};
    const leaveChannel = interaction.guild.channels.cache.get(leaveConfig.channelId || '');

    const embed = await createEmbed({
        title: '👋 Configuração de Saída',
        description: 'Configure as mensagens de saída',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '📢 Status',
                value: leaveConfig.enabled ? '✅ Ativado' : '❌ Desativado',
                inline: true
            },
            {
                name: '📝 Canal',
                value: leaveChannel ? `${leaveChannel} (${leaveChannel.id})` : '❌ Não configurado',
                inline: true
            },
            {
                name: '💬 Mensagem',
                value: leaveConfig.message ? (leaveConfig.message.length > 100 ? leaveConfig.message.substring(0, 100) + '...' : leaveConfig.message) : '❌ Não configurado',
                inline: false
            }
        ]
    }, interaction.guild.id);

    return embed;
}

async function refreshBirthdayEmbed(interaction, guildConfig) {
    const birthdayConfig = guildConfig?.birthday || {};
    const birthdayChannel = interaction.guild.channels.cache.get(birthdayConfig.channelId || '');

    const embed = await createEmbed({
        title: '🎂 Configuração de Aniversário',
        description: 'Configure o sistema de aniversários',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '📢 Status',
                value: birthdayConfig.enabled ? '✅ Ativado' : '❌ Desativado',
                inline: true
            },
            {
                name: '📝 Canal',
                value: birthdayChannel ? `${birthdayChannel} (${birthdayChannel.id})` : '❌ Não configurado',
                inline: true
            }
        ]
    }, interaction.guild.id);

    return embed;
}

async function refreshAdvancedLogsEmbed(interaction, guildConfig) {
    const logsConfig = guildConfig?.logs || {};
    const logChannel = interaction.guild.channels.cache.get(logsConfig.channelId || '');

    const embed = await createEmbed({
        title: '📋 Configuração de Logs Avançados',
        description: 'Configure os logs do servidor',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '📢 Status',
                value: logsConfig.enabled ? '✅ Ativado' : '❌ Desativado',
                inline: true
            },
            {
                name: '📝 Canal de Logs',
                value: logChannel ? `${logChannel} (${logChannel.id})` : '❌ Não configurado',
                inline: true
            },
            {
                name: '📨 Eventos',
                value: `Mensagens: ${logsConfig.messageCreate ? '✅' : '❌'} ${logsConfig.messageDelete ? '✅' : '❌'} ${logsConfig.messageEdit ? '✅' : '❌'}\nMembros: ${logsConfig.memberJoin ? '✅' : '❌'} ${logsConfig.memberLeave ? '✅' : '❌'}`,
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
    if (customId.includes('logs') && !customId.includes('advanced')) return 'logs';
    if (customId.includes('cargos')) return 'cargos';
    if (customId.includes('cores')) return 'cores';
    if (customId.includes('rodape')) return 'rodape';
    if (customId.includes('api')) return 'api';
    if (customId.includes('presence')) return 'presence';
    if (customId.includes('moderacao')) return 'moderacao';
    if (customId.includes('automod')) return 'automod';
    if (customId.includes('levels')) return 'levels';
    if (customId.includes('economy')) return 'economy';
    if (customId.includes('giveaway')) return 'giveaway';
    if (customId.includes('sugestoes')) return 'sugestoes';
    if (customId.includes('lembretes')) return 'lembretes';
    if (customId.includes('enquetes')) return 'enquetes';
    if (customId.includes('welcome')) return 'welcome';
    if (customId.includes('leave')) return 'leave';
    if (customId.includes('birthday')) return 'birthday';
    if (customId.includes('advanced_logs')) return 'advanced_logs';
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
    refreshModeracaoEmbed,
    refreshAutomodEmbed,
    refreshLevelsEmbed,
    refreshEconomyEmbed,
    refreshGiveawayEmbed,
    refreshSugestoesEmbed,
    refreshLembretesEmbed,
    refreshEnquetesEmbed,
    refreshWelcomeEmbed,
    refreshLeaveEmbed,
    refreshBirthdayEmbed,
    refreshAdvancedLogsEmbed,
    detectConfigTypeFromCustomId
};

