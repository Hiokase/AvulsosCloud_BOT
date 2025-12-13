const { ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags, ChannelType, ActivityType, PresenceStatus } = require('discord.js');
const { createEmbed, successEmbed, errorEmbed } = require('../utils/embeds');
const GuildConfig = require('../database/models/GuildConfig');
const RegistroConfig = require('../database/models/RegistroConfig');
const RegistroSettings = require('../database/models/RegistroSettings');
const BannedIP = require('../database/models/BannedIP');
const RichPresence = require('../database/models/RichPresence');
const { clearCache } = require('../utils/getConfig');
const { refreshConfigEmbed, detectConfigTypeFromCustomId } = require('../utils/embedRefresh');

async function applyPresenceLocal(client, presence) {
    try {
        const { ActivityType } = require('discord.js');
        const logger = require('../utils/logger');
        
        const activityTypeMap = {
            'Playing': ActivityType.Playing,
            'Watching': ActivityType.Watching,
            'Listening': ActivityType.Listening,
            'Streaming': ActivityType.Streaming,
            'Competing': ActivityType.Competing
        };
        
        const statusMap = {
            'online': 'online',
            'idle': 'idle',
            'dnd': 'dnd',
            'invisible': 'invisible'
        };
        
        
        let activityName = presence.name || 'Bot Online';
        if (activityName.length > 128) {
            activityName = activityName.substring(0, 128);
        }
        
        const activity = {
            name: activityName,
            type: activityTypeMap[presence.type] || ActivityType.Playing
        };
        
        
        if (presence.url && presence.type === 'Streaming') {
            let activityUrl = presence.url;
            if (activityUrl.length > 200) {
                activityUrl = activityUrl.substring(0, 200);
            }
            activity.url = activityUrl;
        }
        
        client.user.setPresence({
            activities: [activity],
            status: statusMap[presence.status] || 'online'
        });
    } catch (error) {
        const logger = require('../utils/logger');
        logger.error(`Erro ao aplicar presence: ${error.message}`);
    }
}

const configMessageCache = new Map();
const configPageHistory = new Map(); // Cache para histórico de páginas

function cacheConfigMessage(interaction, configType) {
    if (interaction.message) {
        configMessageCache.set(interaction.guild.id, {
            messageId: interaction.message.id,
            channelId: interaction.channel.id,
            configType: configType
        });
        
        // Salva o histórico da página
        if (!configPageHistory.has(interaction.guild.id)) {
            configPageHistory.set(interaction.guild.id, []);
        }
        const history = configPageHistory.get(interaction.guild.id);
        const lastPage = history[history.length - 1];
        if (lastPage !== configType) {
            history.push(configType);
            // Mantém apenas os últimos 10 itens do histórico
            if (history.length > 10) {
                history.shift();
            }
        }
    }
}

async function goBackToPreviousPage(interaction, client) {
    const history = configPageHistory.get(interaction.guild.id);
    if (!history || history.length === 0) {
        await showMainMenu(interaction);
        return;
    }
    
    // Remove a página atual do histórico
    history.pop();
    
    // Pega a página anterior
    const previousPage = history.length > 0 ? history[history.length - 1] : null;
    
    if (previousPage === 'page_1' || previousPage === null) {
        await showMainMenu(interaction);
    } else if (previousPage === 'page_2') {
        await showMainMenuPage2(interaction);
    } else {
        const { getGuildConfig } = require('../utils/getConfig');
        const guildConfig = await getGuildConfig(interaction.guild.id);
        
        switch (previousPage) {
            case 'tickets':
                await showTicketsConfig(interaction, guildConfig);
                break;
            case 'registro':
                await showRegistroConfig(interaction, guildConfig);
                break;
            case 'avaliacoes':
                await showAvaliacoesConfig(interaction, guildConfig);
                break;
            case 'ofertas':
                await showOfertasConfig(interaction, guildConfig);
                break;
            case 'logs':
                await showLogsConfig(interaction, guildConfig);
                break;
            case 'cargos':
                await showCargosConfig(interaction, guildConfig);
                break;
            case 'cores':
                await showCoresConfig(interaction, guildConfig);
                break;
            case 'rodape':
                await showRodapeConfig(interaction, guildConfig);
                break;
            case 'api':
                await showApiConfig(interaction, guildConfig);
                break;
            case 'presence':
                await showPresenceConfig(interaction, guildConfig, client);
                break;
            case 'moderacao':
                await showModeracaoConfig(interaction, guildConfig);
                break;
            case 'automod':
                await showAutomodConfig(interaction, guildConfig);
                break;
            case 'levels':
                await showLevelsConfig(interaction, guildConfig);
                break;
            case 'economy':
                await showEconomyConfig(interaction, guildConfig);
                break;
            case 'giveaway':
                await showGiveawayConfig(interaction, guildConfig);
                break;
            case 'sugestoes':
                await showSugestoesConfig(interaction, guildConfig);
                break;
            case 'lembretes':
                await showLembretesConfig(interaction, guildConfig);
                break;
            case 'enquetes':
                await showEnquetesConfig(interaction, guildConfig);
                break;
            case 'welcome':
                await showWelcomeConfig(interaction, guildConfig);
                break;
            case 'leave':
                await showLeaveConfig(interaction, guildConfig);
                break;
            case 'birthday':
                await showBirthdayConfig(interaction, guildConfig);
                break;
            case 'advanced_logs':
                await showAdvancedLogsConfig(interaction, guildConfig);
                break;
            default:
                await showMainMenu(interaction);
        }
    }
}

async function updateConfigMessage(interaction, configType) {
    try {
        if (interaction.ephemeral) {
            return;
        }

        const cached = configMessageCache.get(interaction.guild.id);
        if (!cached) {
            if (interaction.message) {
                cacheConfigMessage(interaction, configType);
                return;
            }
            return;
        }

        let channel = interaction.guild.channels.cache.get(cached.channelId);
        
        if (!channel) {
            channel = await interaction.guild.channels.fetch(cached.channelId).catch(() => null);
            if (!channel) {
                configMessageCache.delete(interaction.guild.id);
                return;
            }
        }

        const message = await channel.messages.fetch(cached.messageId).catch(() => null);
        if (!message) {
            configMessageCache.delete(interaction.guild.id);
            return;
        }

        const refreshedEmbed = await refreshConfigEmbed(interaction, configType);
        if (!refreshedEmbed) return;

        if (!refreshedEmbed.data?.description) {
            refreshedEmbed.setDescription(' ');
        }

        const components = message.components || [];
        await message.edit({ embeds: [refreshedEmbed], components: components }).catch((err) => {
            if (err.code === 10008 || err.code === 50001) {
                configMessageCache.delete(interaction.guild.id);
                return;
            }
            if (err.code !== 'ChannelNotCached' && err.code !== 'UnknownMessage') {
                console.error('Erro ao editar mensagem de configuração:', err);
            }
            if (err.code === 'UnknownMessage' || err.message?.includes('Unknown Message')) {
                configMessageCache.delete(interaction.guild.id);
            }
        });
    } catch (error) {
        if (error.code === 10008 || error.code === 50001 || error.message?.includes('Unknown Message')) {
            configMessageCache.delete(interaction.guild.id);
            return;
        }
        if (error.code !== 'ChannelNotCached') {
            console.error('Erro ao atualizar mensagem de configuração:', error);
        }
        configMessageCache.delete(interaction.guild.id);
    }
}

const backButton = new ButtonBuilder()
    .setCustomId('config_back')
    .setLabel('◀️ Voltar')
    .setStyle(ButtonStyle.Secondary);

async function handleConfigInteraction(interaction, client) {
    if (!interaction.isButton() && !interaction.isStringSelectMenu() && !interaction.isModalSubmit()) {
        return;
    }

    const customId = interaction.customId;

    if (customId.startsWith('config_')) {
        if (interaction.isButton()) {
            await handleConfigButton(interaction, client);
        } else if (interaction.isStringSelectMenu() && customId === 'config_cores_select') {
            await handleCoresSelect(interaction);
        } else if (interaction.isModalSubmit()) {
            await handleConfigModal(interaction, client);
        }
    }
}

async function handleConfigButton(interaction, client) {
    const customId = interaction.customId;
    const configType = customId.replace('config_', '');

    if (configType === 'back') {
        await goBackToPreviousPage(interaction, client);
        return;
    }

    if (customId === 'config_page_1') {
        await showMainMenu(interaction);
        return;
    }

    if (customId === 'config_page_2') {
        await showMainMenuPage2(interaction);
        return;
    }

    // Handles specific buttons that need special treatment
    if (customId.startsWith('config_moderacao_') || 
        customId.startsWith('config_automod_') || 
        customId.startsWith('config_levels_') || 
        customId.startsWith('config_economy_') || 
        customId.startsWith('config_sugestoes_') || 
        customId.startsWith('config_welcome_') || 
        customId.startsWith('config_leave_') || 
        customId.startsWith('config_birthday_') || 
        customId.startsWith('config_advanced_logs_')) {
        await handleConfigSpecificButton(interaction, customId);
        return;
    }
    
    if (customId.includes('_') && !['tickets', 'registro', 'avaliacoes', 'ofertas', 'logs', 'cargos', 'cores', 'rodape', 'api', 'presence', 'moderacao', 'automod', 'levels', 'economy', 'giveaway', 'sugestoes', 'lembretes', 'enquetes', 'welcome', 'leave', 'birthday', 'advanced_logs'].includes(configType) && !customId.startsWith('config_registro_') && !customId.startsWith('config_presence_')) {
        await handleConfigSpecificButton(interaction, customId);
        return;
    }
    
    if (customId.startsWith('config_presence_')) {
        await handlePresenceSpecificButton(interaction, customId, client);
        return;
    }
    
    if (customId.startsWith('config_registro_')) {
        await handleRegistroSpecificButton(interaction, customId);
        return;
    }

    const { getGuildConfig } = require('../utils/getConfig');
    const guildConfig = await getGuildConfig(interaction.guild.id);

    switch (configType) {
        case 'tickets':
            await showTicketsConfig(interaction, guildConfig);
            break;
        case 'registro':
            await showRegistroConfig(interaction, guildConfig);
            break;
        case 'avaliacoes':
            await showAvaliacoesConfig(interaction, guildConfig);
            break;
        case 'ofertas':
            await showOfertasConfig(interaction, guildConfig);
            break;
        case 'logs':
            await showLogsConfig(interaction, guildConfig);
            break;
        case 'cargos':
            await showCargosConfig(interaction, guildConfig);
            break;
        case 'cores':
            await showCoresConfig(interaction, guildConfig);
            break;
        case 'rodape':
            await showRodapeConfig(interaction, guildConfig);
            break;
        case 'api':
            await showApiConfig(interaction, guildConfig);
            break;
        case 'presence':
            await showPresenceConfig(interaction, guildConfig, client);
            break;
        case 'moderacao':
            await showModeracaoConfig(interaction, guildConfig);
            break;
        case 'automod':
            await showAutomodConfig(interaction, guildConfig);
            break;
        case 'levels':
            await showLevelsConfig(interaction, guildConfig);
            break;
        case 'economy':
            await showEconomyConfig(interaction, guildConfig);
            break;
        case 'giveaway':
            await showGiveawayConfig(interaction, guildConfig);
            break;
        case 'sugestoes':
            await showSugestoesConfig(interaction, guildConfig);
            break;
        case 'lembretes':
            await showLembretesConfig(interaction, guildConfig);
            break;
        case 'enquetes':
            await showEnquetesConfig(interaction, guildConfig);
            break;
        case 'welcome':
            await showWelcomeConfig(interaction, guildConfig);
            break;
        case 'leave':
            await showLeaveConfig(interaction, guildConfig);
            break;
        case 'birthday':
            await showBirthdayConfig(interaction, guildConfig);
            break;
        case 'advanced_logs':
            await showAdvancedLogsConfig(interaction, guildConfig);
            break;
        default:
            await interaction.reply({ content: 'Opção não reconhecida.', flags: MessageFlags.Ephemeral });
    }
}

async function handleConfigSpecificButton(interaction, customId) {
    try {
        if (customId === 'config_tickets_category') {
        const modal = new ModalBuilder()
            .setCustomId('config_tickets_category_modal')
            .setTitle('Configurar Categoria de Tickets')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('channel_id')
                        .setLabel('ID da Categoria')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Cole o ID da categoria aqui')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_tickets_save') {
        const modal = new ModalBuilder()
            .setCustomId('config_tickets_save_modal')
            .setTitle('Configurar Canal de Salvar Tickets')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('channel_id')
                        .setLabel('ID do Canal')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Cole o ID do canal aqui')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_tickets_team_role') {
        const modal = new ModalBuilder()
            .setCustomId('config_tickets_team_role_modal')
            .setTitle('Configurar Cargo da Equipe')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('role_id')
                        .setLabel('ID do Cargo')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Cole o ID do cargo aqui')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_tickets_mention_roles') {
        const modal = new ModalBuilder()
            .setCustomId('config_tickets_mention_roles_modal')
            .setTitle('Configurar Cargos para Mencionar')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('role_ids')
                        .setLabel('IDs dos Cargos (separados por vírgula)')
                        .setStyle(TextInputStyle.Paragraph)
                        .setPlaceholder('123456789, 987654321, 111222333')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_avaliacoes_channel') {
        const modal = new ModalBuilder()
            .setCustomId('config_avaliacoes_modal')
            .setTitle('Configurar Canal de Avaliações')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('channel_id')
                        .setLabel('ID do Canal')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Cole o ID do canal aqui')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_ofertas_channel') {
        const modal = new ModalBuilder()
            .setCustomId('config_ofertas_modal')
            .setTitle('Configurar Canal de Ofertas')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('channel_id')
                        .setLabel('ID do Canal')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Cole o ID do canal aqui')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_logs_autorole') {
        const modal = new ModalBuilder()
            .setCustomId('config_logs_modal')
            .setTitle('Configurar Canal de Log')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('channel_id')
                        .setLabel('ID do Canal')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Cole o ID do canal aqui')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_cargos_staff') {
        const modal = new ModalBuilder()
            .setCustomId('config_cargos_modal')
            .setTitle('Configurar Cargo de Staff')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('role_id')
                        .setLabel('ID do Cargo')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Cole o ID do cargo aqui')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_rodape_edit') {
        const { getGuildConfig } = require('../utils/getConfig');
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const footer = guildConfig?.footer || {};
        const modal = new ModalBuilder()
            .setCustomId('config_rodape_modal')
            .setTitle('Configurar Rodapé')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('text')
                        .setLabel('Texto do Rodapé')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Texto do rodapé')
                        .setValue(footer.text || '')
                        .setRequired(true)
                ),
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('icon_url')
                        .setLabel('URL do Ícone')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('URL da imagem do rodapé')
                        .setValue(footer.iconURL || '')
                        .setRequired(false)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_api_edit') {
        const { getGuildConfig } = require('../utils/getConfig');
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const api = guildConfig?.api?.pterodactyl || {};
        const modal = new ModalBuilder()
            .setCustomId('config_api_modal')
            .setTitle('Configurar API')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('api_key')
                        .setLabel('API Key do Pterodactyl')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Cole a API key aqui')
                        .setValue(api.key || '')
                        .setRequired(true)
                ),
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('api_url')
                        .setLabel('URL da API do Pterodactyl')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('https://cloud.By Hokase.com/api/application')
                        .setValue(api.url || '')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_cores_select') {
        await interaction.deferUpdate();
        return;
    } else if (customId === 'config_levels_toggle') {
        const { getGuildConfig } = require('../utils/getConfig');
        const GuildConfig = require('../database/models/GuildConfig');
        const { successEmbed } = require('../utils/embeds');
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const levelsConfig = guildConfig?.levels || {};
        const newState = !levelsConfig.enabled;
        
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            levels: { ...levelsConfig, enabled: newState }
        });
        
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Sistema de levels ${newState ? 'ativado' : 'desativado'}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'levels').catch(() => {});
        }, 500);
    } else if (customId === 'config_welcome_toggle') {
        const { getGuildConfig } = require('../utils/getConfig');
        const GuildConfig = require('../database/models/GuildConfig');
        const { successEmbed } = require('../utils/embeds');
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const welcomeConfig = guildConfig?.welcome || {};
        const newState = !welcomeConfig.enabled;
        
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            welcome: { ...welcomeConfig, enabled: newState }
        });
        
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Sistema de boas-vindas ${newState ? 'ativado' : 'desativado'}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'welcome').catch(() => {});
        }, 500);
    } else if (customId === 'config_leave_toggle') {
        const { getGuildConfig } = require('../utils/getConfig');
        const GuildConfig = require('../database/models/GuildConfig');
        const { successEmbed } = require('../utils/embeds');
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const leaveConfig = guildConfig?.leave || {};
        const newState = !leaveConfig.enabled;
        
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            leave: { ...leaveConfig, enabled: newState }
        });
        
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Sistema de saída ${newState ? 'ativado' : 'desativado'}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'leave').catch(() => {});
        }, 500);
    } else if (customId === 'config_birthday_toggle') {
        const { getGuildConfig } = require('../utils/getConfig');
        const GuildConfig = require('../database/models/GuildConfig');
        const { successEmbed } = require('../utils/embeds');
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const birthdayConfig = guildConfig?.birthday || {};
        const newState = !birthdayConfig.enabled;
        
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            birthday: { ...birthdayConfig, enabled: newState }
        });
        
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Sistema de aniversário ${newState ? 'ativado' : 'desativado'}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'birthday').catch(() => {});
        }, 500);
    } else if (customId === 'config_advanced_logs_toggle') {
        const { getGuildConfig } = require('../utils/getConfig');
        const GuildConfig = require('../database/models/GuildConfig');
        const { successEmbed } = require('../utils/embeds');
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const logsConfig = guildConfig?.logs || {};
        const newState = !logsConfig.enabled;
        
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            logs: { ...logsConfig, enabled: newState }
        });
        
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Sistema de logs avançados ${newState ? 'ativado' : 'desativado'}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'advanced_logs').catch(() => {});
        }, 500);
    } else if (customId === 'config_moderacao_mute_role') {
        const modal = new ModalBuilder()
            .setCustomId('config_moderacao_mute_role_modal')
            .setTitle('Configurar Cargo de Mute')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('role_id')
                        .setLabel('ID do Cargo')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Cole o ID do cargo aqui')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_moderacao_auto_punish') {
        const modal = new ModalBuilder()
            .setCustomId('config_moderacao_auto_punish_modal')
            .setTitle('Configurar Auto-Punição')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('max_warns')
                        .setLabel('Número de Warns')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Ex: 3')
                        .setRequired(true)
                ),
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('action')
                        .setLabel('Ação (kick/ban/none)')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('kick, ban ou none')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_automod_word_filter') {
        const modal = new ModalBuilder()
            .setCustomId('config_automod_word_filter_add_modal')
            .setTitle('Adicionar Palavra ao Filtro')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('word')
                        .setLabel('Palavra')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Palavra a ser filtrada')
                        .setRequired(true)
                ),
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('action')
                        .setLabel('Ação (delete/warn/mute)')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('delete, warn ou mute')
                        .setRequired(false)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_automod_anti_spam') {
        const { getGuildConfig } = require('../utils/getConfig');
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const automodConfig = guildConfig?.automod || {};
        const antiSpam = automodConfig.antiSpam || {};
        const modal = new ModalBuilder()
            .setCustomId('config_automod_anti_spam_settings_modal')
            .setTitle('Configurar Anti-Spam')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('threshold')
                        .setLabel('Threshold (mensagens)')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Ex: 5')
                        .setValue((antiSpam.threshold || 5).toString())
                        .setRequired(true)
                ),
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('time_window')
                        .setLabel('Janela de Tempo (segundos)')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Ex: 10')
                        .setValue((antiSpam.timeWindow || 10).toString())
                        .setRequired(true)
                ),
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('action')
                        .setLabel('Ação (delete/warn/mute)')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('delete, warn ou mute')
                        .setValue(antiSpam.action || 'delete')
                        .setRequired(false)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_automod_anti_link') {
        const modal = new ModalBuilder()
            .setCustomId('config_automod_anti_link_roles_modal')
            .setTitle('Configurar Anti-Links')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('role_ids')
                        .setLabel('IDs dos Cargos Permitidos')
                        .setStyle(TextInputStyle.Paragraph)
                        .setPlaceholder('123456789, 987654321 (separados por vírgula)')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_levels_channel') {
        const modal = new ModalBuilder()
            .setCustomId('config_levels_channel_modal')
            .setTitle('Configurar Canal de Level Up')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('channel_id')
                        .setLabel('ID do Canal')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Cole o ID do canal aqui')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_levels_settings') {
        const { getGuildConfig } = require('../utils/getConfig');
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const levelsConfig = guildConfig?.levels || {};
        const modal = new ModalBuilder()
            .setCustomId('config_levels_settings_modal')
            .setTitle('Configurar Settings de Levels')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('cooldown')
                        .setLabel('Cooldown (segundos)')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Ex: 60')
                        .setValue((levelsConfig.cooldown || 60).toString())
                        .setRequired(true)
                ),
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('min_xp')
                        .setLabel('XP Mínimo')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Ex: 15')
                        .setValue((levelsConfig.minXP || 15).toString())
                        .setRequired(true)
                ),
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('max_xp')
                        .setLabel('XP Máximo')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Ex: 25')
                        .setValue((levelsConfig.maxXP || 25).toString())
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_economy_daily') {
        const modal = new ModalBuilder()
            .setCustomId('config_economy_daily_modal')
            .setTitle('Configurar Recompensa Diária')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('amount')
                        .setLabel('Quantidade de Moedas')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Ex: 100')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_economy_shop') {
        const { getGuildConfig } = require('../utils/getConfig');
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const economyConfig = guildConfig?.economy || {};
        const modal = new ModalBuilder()
            .setCustomId('config_economy_shop_modal')
            .setTitle('Configurar Loja')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('enabled')
                        .setLabel('Ativar/Desativar (sim/não)')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('sim ou não')
                        .setValue(economyConfig.shopEnabled ? 'sim' : 'não')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_sugestoes_channel') {
        const modal = new ModalBuilder()
            .setCustomId('config_sugestoes_channel_modal')
            .setTitle('Configurar Canal de Sugestões')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('channel_id')
                        .setLabel('ID do Canal')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Cole o ID do canal aqui')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_welcome_channel') {
        const modal = new ModalBuilder()
            .setCustomId('config_welcome_channel_modal')
            .setTitle('Configurar Canal de Boas-Vindas')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('channel_id')
                        .setLabel('ID do Canal')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Cole o ID do canal aqui')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_welcome_message') {
        const { getGuildConfig } = require('../utils/getConfig');
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const welcomeConfig = guildConfig?.welcome || {};
        const modal = new ModalBuilder()
            .setCustomId('config_welcome_message_modal')
            .setTitle('Configurar Mensagem de Boas-Vindas')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('message')
                        .setLabel('Mensagem')
                        .setStyle(TextInputStyle.Paragraph)
                        .setPlaceholder('Use {user} para mencionar o usuário, {server} para o nome do servidor')
                        .setValue(welcomeConfig.message || '')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_leave_channel') {
        const modal = new ModalBuilder()
            .setCustomId('config_leave_channel_modal')
            .setTitle('Configurar Canal de Saída')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('channel_id')
                        .setLabel('ID do Canal')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Cole o ID do canal aqui')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_leave_message') {
        const { getGuildConfig } = require('../utils/getConfig');
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const leaveConfig = guildConfig?.leave || {};
        const modal = new ModalBuilder()
            .setCustomId('config_leave_message_modal')
            .setTitle('Configurar Mensagem de Saída')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('message')
                        .setLabel('Mensagem')
                        .setStyle(TextInputStyle.Paragraph)
                        .setPlaceholder('Use {user} para mencionar o usuário, {server} para o nome do servidor')
                        .setValue(leaveConfig.message || '')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_birthday_channel') {
        const modal = new ModalBuilder()
            .setCustomId('config_birthday_channel_modal')
            .setTitle('Configurar Canal de Aniversário')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('channel_id')
                        .setLabel('ID do Canal')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Cole o ID do canal aqui')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_advanced_logs_channel') {
        const modal = new ModalBuilder()
            .setCustomId('config_advanced_logs_channel_modal')
            .setTitle('Configurar Canal de Logs')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('channel_id')
                        .setLabel('ID do Canal')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Cole o ID do canal aqui')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_advanced_logs_events') {
        const { getGuildConfig } = require('../utils/getConfig');
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const logsConfig = guildConfig?.logs || {};
        const events = logsConfig.events || [];
        const modal = new ModalBuilder()
            .setCustomId('config_advanced_logs_events_modal')
            .setTitle('Configurar Eventos de Log')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('events')
                        .setLabel('Eventos (separados por vírgula)')
                        .setStyle(TextInputStyle.Paragraph)
                        .setPlaceholder('messageDelete, messageUpdate, memberJoin, memberLeave, etc')
                        .setValue(events.join(', '))
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    }
    } catch (error) {
        console.error(`Erro ao processar botão ${customId}:`, error);
        await interaction.reply({
            content: 'Ocorreu um erro ao processar esta ação. Tente novamente.',
            flags: MessageFlags.Ephemeral
        }).catch(() => {});
    }
}

async function handleCoresSelect(interaction) {
    const colorType = interaction.values[0];
    
    const modal = new ModalBuilder()
        .setCustomId(`config_cores_${colorType}_modal`)
        .setTitle(`Configurar Cor ${colorType}`)
        .addComponents(
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('color')
                    .setLabel('Cor (hexadecimal)')
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('#RRGGBB (ex: #3498db)')
                    .setRequired(true)
            )
        );
    await interaction.showModal(modal);
}

async function handleConfigModal(interaction, client) {
    try {
        const customId = interaction.customId;

        if (customId.startsWith('config_tickets_category_modal')) {
        await handleTicketsModal(interaction);
    } else if (customId.startsWith('config_tickets_save_modal')) {
        await handleTicketsModal(interaction);
    } else if (customId.startsWith('config_tickets_team_role_modal')) {
        await handleTicketsTeamRoleModal(interaction);
    } else if (customId.startsWith('config_tickets_mention_roles_modal')) {
        await handleTicketsMentionRolesModal(interaction);
    } else if (customId === 'config_avaliacoes_modal') {
        await handleAvaliacoesModal(interaction);
    } else if (customId === 'config_ofertas_modal') {
        await handleOfertasModal(interaction);
    } else if (customId === 'config_logs_modal') {
        await handleLogsModal(interaction);
    } else if (customId === 'config_cargos_modal') {
        await handleCargosModal(interaction);
    } else if (customId.startsWith('config_cores_') && customId.endsWith('_modal')) {
        await handleCoresModal(interaction);
    } else if (customId === 'config_rodape_modal') {
        await handleRodapeModal(interaction);
    } else if (customId === 'config_api_modal') {
        await handleApiModal(interaction);
    } else if (customId.startsWith('config_registro_') && customId.endsWith('_modal')) {
        await handleRegistroModal(interaction);
    } else if (customId.startsWith('config_presence_') && (customId.endsWith('_modal') || customId.includes('_modal'))) {
        await handlePresenceModal(interaction, client);
    } else if (customId.startsWith('config_moderacao_') && customId.endsWith('_modal')) {
        await handleModeracaoModal(interaction);
    } else if (customId.startsWith('config_levels_') && customId.endsWith('_modal')) {
        await handleLevelsModal(interaction);
    } else if (customId.startsWith('config_economy_') && customId.endsWith('_modal')) {
        await handleEconomyModal(interaction);
    } else if (customId.startsWith('config_sugestoes_') && customId.endsWith('_modal')) {
        await handleSugestoesModal(interaction);
    } else if (customId.startsWith('config_welcome_') && customId.endsWith('_modal')) {
        await handleWelcomeModal(interaction);
    } else if (customId.startsWith('config_leave_') && customId.endsWith('_modal')) {
        await handleLeaveModal(interaction);
    } else if (customId.startsWith('config_birthday_') && customId.endsWith('_modal')) {
        await handleBirthdayModal(interaction);
    } else if (customId === 'config_advanced_logs_channel_modal' || customId === 'config_advanced_logs_events_modal') {
        await handleAdvancedLogsModal(interaction);
    } else if (customId.startsWith('config_automod_') && customId.endsWith('_modal')) {
        await handleAutomodModal(interaction);
    }
    } catch (error) {
        console.error(`Erro ao processar modal ${interaction.customId}:`, error);
        await interaction.reply({
            content: 'Ocorreu um erro ao processar esta ação. Tente novamente.',
            flags: MessageFlags.Ephemeral
        }).catch(() => {});
    }
}

async function showMainMenu(interaction) {
    const { getGuildConfig } = require('../utils/getConfig');
    const guildConfig = await getGuildConfig(interaction.guild.id);
    
    const embed = await createEmbed({
        title: '⚙️ Painel de Configuração',
        description: 'Selecione o sistema que deseja configurar:',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '📋 Sistemas Disponíveis',
                value: 'Use os botões abaixo para configurar cada sistema.',
                inline: false
            }
        ]
    }, interaction.guild.id);

    const row1 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_tickets')
                .setLabel('🎫 Tickets')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_registro')
                .setLabel('🔒 Registro')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_avaliacoes')
                .setLabel('⭐ Avaliações')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_ofertas')
                .setLabel('🎁 Ofertas')
                .setStyle(ButtonStyle.Primary)
        );

    const row2 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_logs')
                .setLabel('📝 Logs')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_cargos')
                .setLabel('👥 Cargos')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_cores')
                .setLabel('🎨 Cores')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_rodape')
                .setLabel('📄 Rodapé')
                .setStyle(ButtonStyle.Primary)
        );

    const row3 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_api')
                .setLabel('🔧 API')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_presence')
                .setLabel('🎮 Rich Presence')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_page_2')
                .setLabel('➡️ Próxima Página')
                .setStyle(ButtonStyle.Secondary)
        );

    await interaction.update({ embeds: [embed], components: [row1, row2, row3] });
    cacheConfigMessage(interaction, 'page_1');
}

async function showMainMenuPage2(interaction) {
    const { getGuildConfig } = require('../utils/getConfig');
    const guildConfig = await getGuildConfig(interaction.guild.id);
    
    const embed = await createEmbed({
        title: '⚙️ Painel de Configuração - Página 2',
        description: 'Selecione o sistema que deseja configurar:',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '📋 Sistemas Disponíveis',
                value: 'Use os botões abaixo para configurar cada sistema.',
                inline: false
            }
        ]
    }, interaction.guild.id);

    const row1 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_moderacao')
                .setLabel('🛡️ Moderação')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_automod')
                .setLabel('🤖 Auto-Mod')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_levels')
                .setLabel('📊 Levels/XP')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_economy')
                .setLabel('💰 Economia')
                .setStyle(ButtonStyle.Primary)
        );

    const row2 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_giveaway')
                .setLabel('🎉 Giveaway')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_sugestoes')
                .setLabel('💡 Sugestões')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_lembretes')
                .setLabel('⏰ Lembretes')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_enquetes')
                .setLabel('📊 Enquetes')
                .setStyle(ButtonStyle.Primary)
        );

    const row3 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_welcome')
                .setLabel('👋 Boas-Vindas')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_leave')
                .setLabel('👋 Saída')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_birthday')
                .setLabel('🎂 Aniversário')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_advanced_logs')
                .setLabel('📋 Logs Avançados')
                .setStyle(ButtonStyle.Primary)
        );

    const row4 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_page_1')
                .setLabel('⬅️ Página Anterior')
                .setStyle(ButtonStyle.Secondary)
        );

    await interaction.update({ embeds: [embed], components: [row1, row2, row3, row4] });
    cacheConfigMessage(interaction, 'page_2');
}

async function showTicketsConfig(interaction, guildConfig) {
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
                inline: false
            }
        ]
    }, interaction.guild.id);

    const row1 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_tickets_category')
                .setLabel('📁 Categoria')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_tickets_save')
                .setLabel('💾 Canal Salvar')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_tickets_team_role')
                .setLabel('👥 Cargo Equipe')
                .setStyle(ButtonStyle.Primary)
        );

    const row2 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_tickets_mention_roles')
                .setLabel('🔔 Cargos Mencionar')
                .setStyle(ButtonStyle.Secondary),
            backButton
        );

    await interaction.update({ embeds: [embed], components: [row1, row2] });
    cacheConfigMessage(interaction, 'tickets');
}

async function showRegistroConfig(interaction, guildConfig) {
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

    const row1 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_registro_roles')
                .setLabel('Cargos')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_registro_log')
                .setLabel('Canal Log')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_registro_autorole')
                .setLabel('Auto-Role')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_registro_url')
                .setLabel('URL Site')
                .setStyle(ButtonStyle.Primary)
        );

    const row2 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_registro_antivpn')
                .setLabel(`Anti-VPN: ${registroSettings.anti_vpn_enabled ? 'ON' : 'OFF'}`)
                .setStyle(registroSettings.anti_vpn_enabled ? ButtonStyle.Success : ButtonStyle.Danger),
            new ButtonBuilder()
                .setCustomId('config_registro_bloqueador')
                .setLabel(`Bloqueador: ${registroSettings.provider_blocker_enabled ? 'ON' : 'OFF'}`)
                .setStyle(registroSettings.provider_blocker_enabled ? ButtonStyle.Success : ButtonStyle.Danger),
            new ButtonBuilder()
                .setCustomId('config_registro_expiry')
                .setLabel('Expiração')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId('config_registro_provedores')
                .setLabel('Provedores')
                .setStyle(ButtonStyle.Secondary)
        );

    const row3 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_registro_ips')
                .setLabel('IPs Banidos')
                .setStyle(ButtonStyle.Danger),
            backButton
        );

    await interaction.update({ embeds: [embed], components: [row1, row2, row3] });
    cacheConfigMessage(interaction, 'registro');
}

async function showAvaliacoesConfig(interaction, guildConfig) {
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

    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_avaliacoes_channel')
                .setLabel('Configurar Canal')
                .setStyle(ButtonStyle.Primary),
            backButton
        );

    await interaction.update({ embeds: [embed], components: [row] });
    cacheConfigMessage(interaction, 'avaliacoes');
}

async function showOfertasConfig(interaction, guildConfig) {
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

    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_ofertas_channel')
                .setLabel('Configurar Canal')
                .setStyle(ButtonStyle.Primary),
            backButton
        );

    await interaction.update({ embeds: [embed], components: [row] });
    cacheConfigMessage(interaction, 'ofertas');
}

async function showLogsConfig(interaction, guildConfig) {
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

    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_logs_autorole')
                .setLabel('Configurar Auto-Role Log')
                .setStyle(ButtonStyle.Primary),
            backButton
        );

    await interaction.update({ embeds: [embed], components: [row] });
    cacheConfigMessage(interaction, 'logs');
}

async function showCargosConfig(interaction, guildConfig) {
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

    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_cargos_staff')
                .setLabel('Configurar Staff')
                .setStyle(ButtonStyle.Primary),
            backButton
        );

    await interaction.update({ embeds: [embed], components: [row] });
    cacheConfigMessage(interaction, 'cargos');
}

async function showCoresConfig(interaction, guildConfig) {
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

    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('config_cores_select')
        .setPlaceholder('Selecione uma cor para configurar...')
        .addOptions([
            { label: 'Cor Primária', value: 'primary' },
            { label: 'Cor de Sucesso', value: 'success' },
            { label: 'Cor de Erro', value: 'error' },
            { label: 'Cor de Aviso', value: 'warning' },
            { label: 'Cor de Informação', value: 'info' }
        ]);

    const row = new ActionRowBuilder()
        .addComponents(selectMenu);

    const row2 = new ActionRowBuilder()
        .addComponents(backButton);

    await interaction.update({ embeds: [embed], components: [row, row2] });
    cacheConfigMessage(interaction, 'cores');
}

async function showRodapeConfig(interaction, guildConfig) {
    const footer = guildConfig?.footer || {};

    const embed = await createEmbed({
        title: '📄 Configuração de Rodapé',
        description: 'Configure o rodapé das mensagens do bot:',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '📝 Texto do Rodapé',
                value: footer.text || '❌ Não configurado',
                inline: false
            },
            {
                name: '🖼️ URL do Ícone',
                value: footer.iconURL || '❌ Não configurado',
                inline: false
            }
        ]
    }, interaction.guild.id);

    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_rodape_edit')
                .setLabel('Editar Rodapé')
                .setStyle(ButtonStyle.Primary),
            backButton
        );

    await interaction.update({ embeds: [embed], components: [row] });
    cacheConfigMessage(interaction, 'rodape');
}

async function showApiConfig(interaction, guildConfig) {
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

    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_api_edit')
                .setLabel('Editar API')
                .setStyle(ButtonStyle.Primary),
            backButton
        );

    await interaction.update({ embeds: [embed], components: [row] });
    cacheConfigMessage(interaction, 'api');
}

async function handleTicketsModal(interaction) {
    const customId = interaction.customId;
    const channelId = interaction.fields.getTextInputValue('channel_id');

    if (customId === 'config_tickets_category_modal') {
        const channel = interaction.guild.channels.cache.get(channelId);

        if (!channel || channel.type !== ChannelType.GuildCategory) {
            return await interaction.reply({
                embeds: [await errorEmbed('Canal não encontrado ou não é uma categoria.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        await GuildConfig.updateChannel(interaction.guild.id, 'ticketCategory', channelId);
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Categoria de tickets configurada para ${channel}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'tickets').catch(() => {});
        }, 500);
    } else if (customId === 'config_tickets_save_modal') {
        const channel = interaction.guild.channels.cache.get(channelId);

        if (!channel || channel.type !== ChannelType.GuildText) {
            return await interaction.reply({
                embeds: [await errorEmbed('Canal não encontrado ou não é um canal de texto.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        await GuildConfig.updateChannel(interaction.guild.id, 'ticketSave', channelId);
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Canal de salvar tickets configurado para ${channel}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'tickets').catch(() => {});
        }, 500);
    }
}

async function handleTicketsTeamRoleModal(interaction) {
    const roleId = interaction.fields.getTextInputValue('role_id');
    const role = interaction.guild.roles.cache.get(roleId);

    if (!role) {
        return await interaction.reply({
            embeds: [await errorEmbed('Cargo não encontrado.', interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
    }

    await GuildConfig.updateRole(interaction.guild.id, 'ticketTeamRole', roleId);
    
    clearCache(interaction.guild.id);
    
    await interaction.reply({
        embeds: [await successEmbed(`Cargo da equipe configurado para ${role}.`, interaction.guild.id)],
        flags: MessageFlags.Ephemeral
    });
    
    setTimeout(() => {
        updateConfigMessage(interaction, 'tickets').catch(() => {});
    }, 500);
}

async function handleTicketsMentionRolesModal(interaction) {
    const roleIdsStr = interaction.fields.getTextInputValue('role_ids');
    const roleIds = roleIdsStr.split(',').map(id => id.trim()).filter(id => id);

    const validRoles = [];
    for (const roleId of roleIds) {
        const role = interaction.guild.roles.cache.get(roleId);
        if (role) validRoles.push(roleId);
    }

    if (validRoles.length === 0) {
        return await interaction.reply({
            embeds: [await errorEmbed('Nenhum cargo válido encontrado.', interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
    }

    await GuildConfig.updateRole(interaction.guild.id, 'ticketMentionRoles', validRoles);
    
    clearCache(interaction.guild.id);
    
    await interaction.reply({
        embeds: [await successEmbed(`${validRoles.length} cargo(s) configurado(s) para mencionar ao criar tickets.`, interaction.guild.id)],
        flags: MessageFlags.Ephemeral
    });
    
    setTimeout(() => {
        updateConfigMessage(interaction, 'tickets').catch(() => {});
    }, 500);
}

async function handleAvaliacoesModal(interaction) {
    const channelId = interaction.fields.getTextInputValue('channel_id');
    const channel = interaction.guild.channels.cache.get(channelId);

    if (!channel || channel.type !== ChannelType.GuildText) {
        return await interaction.reply({
            embeds: [await errorEmbed('Canal não encontrado ou não é um canal de texto.', interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
    }

        await GuildConfig.updateChannel(interaction.guild.id, 'avaliacoes', channelId);
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Canal de avaliações configurado para ${channel}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'avaliacoes').catch(() => {});
        }, 500);
}

async function handleOfertasModal(interaction) {
    const channelId = interaction.fields.getTextInputValue('channel_id');
    const channel = interaction.guild.channels.cache.get(channelId);

    if (!channel || channel.type !== ChannelType.GuildText) {
        return await interaction.reply({
            embeds: [await errorEmbed('Canal não encontrado ou não é um canal de texto.', interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
    }

        await GuildConfig.updateChannel(interaction.guild.id, 'ofertas', channelId);
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Canal de ofertas configurado para ${channel}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'ofertas').catch(() => {});
        }, 500);
}

async function handleLogsModal(interaction) {
    const channelId = interaction.fields.getTextInputValue('channel_id');
    const channel = interaction.guild.channels.cache.get(channelId);

    if (!channel || channel.type !== ChannelType.GuildText) {
        return await interaction.reply({
            embeds: [await errorEmbed('Canal não encontrado ou não é um canal de texto.', interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
    }

        await GuildConfig.updateChannel(interaction.guild.id, 'autoRoleLog', channelId);
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Canal de log de auto-role configurado para ${channel}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'logs').catch(() => {});
        }, 500);
}

async function handleCargosModal(interaction) {
    const roleId = interaction.fields.getTextInputValue('role_id');
    const role = interaction.guild.roles.cache.get(roleId);

    if (!role) {
        return await interaction.reply({
            embeds: [await errorEmbed('Cargo não encontrado.', interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
    }

        await GuildConfig.updateRole(interaction.guild.id, 'staff', roleId);
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Cargo de staff configurado para ${role}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'cargos').catch(() => {});
        }, 500);
}

async function handleCoresModal(interaction) {
    const customId = interaction.customId;
    const colorType = customId.replace('config_cores_', '').replace('_modal', '');
    const colorValue = interaction.fields.getTextInputValue('color');

    if (!/^#[0-9A-F]{6}$/i.test(colorValue)) {
        return await interaction.reply({
            embeds: [await errorEmbed('Formato de cor inválido. Use o formato hexadecimal (#RRGGBB).', interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
    }

        await GuildConfig.updateColor(interaction.guild.id, colorType, colorValue);
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Cor ${colorType} configurada para ${colorValue}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'cores').catch(() => {});
        }, 500);
}

async function handleRodapeModal(interaction) {
    try {
        const text = interaction.fields.getTextInputValue('text') || '';
        const iconURL = interaction.fields.getTextInputValue('icon_url') || null;

        if (!text.trim()) {
            return await interaction.reply({
                embeds: [await errorEmbed('O texto do rodapé não pode estar vazio.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        await GuildConfig.updateFooter(interaction.guild.id, { 
            text: text.trim(), 
            iconURL: iconURL && iconURL.trim() ? iconURL.trim() : null 
        });
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed('Rodapé configurado com sucesso!', interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'rodape').catch(() => {});
        }, 500);
    } catch (error) {
        console.error('Erro ao processar modal de rodapé:', error);
        if (!interaction.replied && !interaction.deferred) {
            await interaction.reply({
                embeds: [await errorEmbed('Erro ao configurar o rodapé. Tente novamente.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            }).catch(() => {});
        }
    }
}

async function handleApiModal(interaction) {
    const apiKey = interaction.fields.getTextInputValue('api_key');
    const apiUrl = interaction.fields.getTextInputValue('api_url');

        await GuildConfig.updateApi(interaction.guild.id, {
            pterodactyl: { key: apiKey, url: apiUrl }
        });
        clearCache(interaction.guild.id);

        await interaction.reply({
            embeds: [await successEmbed('Configuração da API atualizada com sucesso!', interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'api').catch(() => {});
        }, 500);
}

async function handleRegistroSpecificButton(interaction, customId) {
    const { getGuildConfig } = require('../utils/getConfig');
    const guildConfig = await getGuildConfig(interaction.guild.id);
    
    if (customId === 'config_registro_roles') {
        const modal = new ModalBuilder()
            .setCustomId('config_registro_roles_modal')
            .setTitle('Configurar Cargos de Registro')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('role_ids')
                        .setLabel('IDs dos Cargos (separados por vírgula)')
                        .setStyle(TextInputStyle.Paragraph)
                        .setPlaceholder('123456789, 987654321')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_registro_log') {
        const { getGuildConfig } = require('../utils/getConfig');
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const channels = guildConfig?.channels || {};
        const modal = new ModalBuilder()
            .setCustomId('config_registro_log_modal')
            .setTitle('Configurar Canal de Log de Registro')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('channel_id')
                        .setLabel('ID do Canal')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Cole o ID do canal aqui')
                        .setValue(channels.registroLog || '')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_registro_autorole') {
        const { getGuildConfig } = require('../utils/getConfig');
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const roles = guildConfig?.roles || {};
        const modal = new ModalBuilder()
            .setCustomId('config_registro_autorole_modal')
            .setTitle('Configurar Cargo Automático')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('role_id')
                        .setLabel('ID do Cargo')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Cole o ID do cargo aqui')
                        .setValue(roles.autoRole || '')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_registro_url') {
        const settings = await RegistroSettings.get(interaction.guild.id);
        const modal = new ModalBuilder()
            .setCustomId('config_registro_url_modal')
            .setTitle('Configurar URL do Site')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('url')
                        .setLabel('URL Completa do Site')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('https://seudominio.com')
                        .setValue(settings.web_url || '')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_registro_expiry') {
        const settings = await RegistroSettings.get(interaction.guild.id);
        const modal = new ModalBuilder()
            .setCustomId('config_registro_expiry_modal')
            .setTitle('Configurar Tempo de Expiração')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('minutes')
                        .setLabel('Minutos (15-60)')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('15')
                        .setValue(String(settings.code_expiry_minutes || 15))
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_registro_provedores') {
        const settings = await RegistroSettings.get(interaction.guild.id);
        const blockedProviders = settings.blocked_providers || [];
        
        if (blockedProviders.length === 0) {
            const modal = new ModalBuilder()
                .setCustomId('config_registro_provedores_add_modal')
                .setTitle('Adicionar Provedor Bloqueado')
                .addComponents(
                    new ActionRowBuilder().addComponents(
                        new TextInputBuilder()
                            .setCustomId('provedor')
                            .setLabel('Nome do Provedor')
                            .setStyle(TextInputStyle.Short)
                            .setPlaceholder('Cloudflare')
                            .setRequired(true)
                    )
                );
            await interaction.showModal(modal);
        } else {
            const embed = await createEmbed({
                title: 'Provedores Bloqueados',
                description: blockedProviders.map((p, i) => `${i + 1}. ${p}`).join('\n'),
                color: guildConfig?.colors?.primary || '#3498db'
            }, interaction.guild.id);
            
            const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId('config_registro_provedores_add')
                        .setLabel('➕ Adicionar')
                        .setStyle(ButtonStyle.Success),
                    new ButtonBuilder()
                        .setCustomId('config_registro_provedores_remove')
                        .setLabel('➖ Remover')
                        .setStyle(ButtonStyle.Danger),
                    backButton
                );
            
            await interaction.update({ embeds: [embed], components: [row] });
        }
    } else if (customId === 'config_registro_provedores_add') {
        const modal = new ModalBuilder()
            .setCustomId('config_registro_provedores_add_modal')
            .setTitle('Adicionar Provedor Bloqueado')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('provedor')
                        .setLabel('Nome do Provedor')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Cloudflare')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_registro_provedores_remove') {
        const settings = await RegistroSettings.get(interaction.guild.id);
        const blockedProviders = settings.blocked_providers || [];
        
        const modal = new ModalBuilder()
            .setCustomId('config_registro_provedores_remove_modal')
            .setTitle('Remover Provedor Bloqueado')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('provedor')
                        .setLabel('Nome do Provedor')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Cloudflare')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_registro_ips') {
        const result = await BannedIP.getAll(1, 10);
        
        if (result.bannedIPs.length === 0) {
            const embed = await createEmbed({
                title: 'IPs Banidos',
                description: 'Nenhum IP banido encontrado.',
                color: guildConfig?.colors?.primary || '#3498db'
            }, interaction.guild.id);
            
            const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId('config_registro_ips_banir')
                        .setLabel('🚫 Banir IP')
                        .setStyle(ButtonStyle.Danger),
                    backButton
                );
            
            await interaction.update({ embeds: [embed], components: [row] });
        } else {
            const fields = result.bannedIPs.slice(0, 10).map((banned, index) => ({
                name: `${index + 1}. ${banned.ip_address}`,
                value: `Motivo: ${banned.reason || 'Sem motivo'}`,
                inline: false
            }));
            
            const embed = await createEmbed({
                title: `IPs Banidos (${result.total} total)`,
                description: `Página 1/${result.totalPages}`,
                fields: fields,
                color: '#e74c3c'
            }, interaction.guild.id);
            
            const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId('config_registro_ips_banir')
                        .setLabel('🚫 Banir IP')
                        .setStyle(ButtonStyle.Danger),
                    new ButtonBuilder()
                        .setCustomId('config_registro_ips_desbanir')
                        .setLabel('✅ Desbanir IP')
                        .setStyle(ButtonStyle.Success),
                    backButton
                );
            
            await interaction.update({ embeds: [embed], components: [row] });
        }
    } else if (customId === 'config_registro_ips_banir') {
        const modal = new ModalBuilder()
            .setCustomId('config_registro_ips_banir_modal')
            .setTitle('Banir IP')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('ip')
                        .setLabel('Endereço IP')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('192.168.1.1')
                        .setRequired(true)
                ),
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('motivo')
                        .setLabel('Motivo (opcional)')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Spam')
                        .setRequired(false)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_registro_ips_desbanir') {
        const modal = new ModalBuilder()
            .setCustomId('config_registro_ips_desbanir_modal')
            .setTitle('Desbanir IP')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('ip')
                        .setLabel('Endereço IP')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('192.168.1.1')
                        .setRequired(true)
                )
            );
        await interaction.showModal(modal);
    } else if (customId === 'config_registro_antivpn') {
        const settings = await RegistroSettings.get(interaction.guild.id);
        await RegistroSettings.update(interaction.guild.id, { antiVpnEnabled: !settings.anti_vpn_enabled });
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Anti-VPN ${!settings.anti_vpn_enabled ? 'ativado' : 'desativado'} com sucesso.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'registro').catch(() => {});
        }, 500);
    } else if (customId === 'config_registro_bloqueador') {
        const settings = await RegistroSettings.get(interaction.guild.id);
        await RegistroSettings.update(interaction.guild.id, { providerBlockerEnabled: !settings.provider_blocker_enabled });
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Bloqueador de provedor ${!settings.provider_blocker_enabled ? 'ativado' : 'desativado'} com sucesso.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'registro').catch(() => {});
        }, 500);
    }
}

async function handleRegistroModal(interaction) {
    const customId = interaction.customId;
    
    if (customId === 'config_registro_roles_modal') {
        const roleIds = interaction.fields.getTextInputValue('role_ids').split(',').map(id => id.trim()).filter(id => id);
        const validRoles = [];
        
        for (const roleId of roleIds) {
            const role = interaction.guild.roles.cache.get(roleId);
            if (role) validRoles.push(roleId);
        }
        
        if (validRoles.length === 0) {
            return await interaction.reply({
                embeds: [await errorEmbed('Nenhum cargo válido encontrado.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }
        
        const updated = await RegistroConfig.update(interaction.guild.id, { roles: validRoles });
        if (!updated) {
            return await interaction.reply({
                embeds: [await errorEmbed('Erro ao salvar configuração. Tente novamente.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }
        await interaction.reply({
            embeds: [await successEmbed(`${validRoles.length} cargo(s) configurado(s) com sucesso.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'registro').catch(() => {});
        }, 500);
    } else if (customId === 'config_registro_log_modal') {
        const channelId = interaction.fields.getTextInputValue('channel_id');
        const channel = interaction.guild.channels.cache.get(channelId);
        
        if (!channel || channel.type !== ChannelType.GuildText) {
            return await interaction.reply({
                embeds: [await errorEmbed('Canal não encontrado ou não é um canal de texto.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }
        
        await GuildConfig.updateChannel(interaction.guild.id, 'registroLog', channelId);
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Canal de log de registro configurado para ${channel}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'registro').catch(() => {});
        }, 500);
    } else if (customId === 'config_registro_autorole_modal') {
        const roleId = interaction.fields.getTextInputValue('role_id');
        const role = interaction.guild.roles.cache.get(roleId);
        
        if (!role) {
            return await interaction.reply({
                embeds: [await errorEmbed('Cargo não encontrado.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }
        
        await GuildConfig.updateRole(interaction.guild.id, 'autoRole', roleId);
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Cargo automático configurado para ${role}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'registro').catch(() => {});
        }, 500);
    } else if (customId === 'config_registro_url_modal') {
        const url = interaction.fields.getTextInputValue('url');
        await RegistroSettings.update(interaction.guild.id, { webUrl: url });
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`URL do site configurada para: ${url}`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'registro').catch(() => {});
        }, 500);
    } else if (customId === 'config_registro_expiry_modal') {
        const minutes = parseInt(interaction.fields.getTextInputValue('minutes'));
        if (isNaN(minutes) || minutes < 5 || minutes > 60) {
            return await interaction.reply({
                embeds: [await errorEmbed('Tempo de expiração deve estar entre 5 e 60 minutos.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }
        await RegistroSettings.update(interaction.guild.id, { codeExpiryMinutes: minutes });
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Tempo de expiração configurado para ${minutes} minutos.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'registro').catch(() => {});
        }, 500);
    } else if (customId === 'config_registro_provedores_add_modal') {
        const provedor = interaction.fields.getTextInputValue('provedor');
        const settings = await RegistroSettings.get(interaction.guild.id);
        const blockedProviders = settings.blocked_providers || [];
        
        if (blockedProviders.includes(provedor)) {
            return await interaction.reply({
                embeds: [await errorEmbed('Este provedor já está bloqueado.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }
        
        blockedProviders.push(provedor);
        await RegistroSettings.update(interaction.guild.id, { blockedProviders });
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Provedor "${provedor}" adicionado à lista de bloqueados.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'registro').catch(() => {});
        }, 500);
    } else if (customId === 'config_registro_provedores_remove_modal') {
        const provedor = interaction.fields.getTextInputValue('provedor');
        const settings = await RegistroSettings.get(interaction.guild.id);
        const blockedProviders = settings.blocked_providers || [];
        
        if (!blockedProviders.includes(provedor)) {
            return await interaction.reply({
                embeds: [await errorEmbed('Este provedor não está bloqueado.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }
        
        const updated = blockedProviders.filter(p => p !== provedor);
        await RegistroSettings.update(interaction.guild.id, { blockedProviders: updated });
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Provedor "${provedor}" removido da lista de bloqueados.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'registro').catch(() => {});
        }, 500);
    } else if (customId === 'config_registro_ips_banir_modal') {
        const ip = interaction.fields.getTextInputValue('ip');
        const motivo = interaction.fields.getTextInputValue('motivo') || 'Sem motivo especificado';
        
        await BannedIP.create(ip, motivo, interaction.user.id);
        await interaction.reply({
            embeds: [await successEmbed(`IP ${ip} foi banido com sucesso.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'registro').catch(() => {});
        }, 500);
    } else if (customId === 'config_registro_ips_desbanir_modal') {
        const ip = interaction.fields.getTextInputValue('ip');
        await BannedIP.delete(ip);
        await interaction.reply({
            embeds: [await successEmbed(`IP ${ip} foi desbanido com sucesso.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'registro').catch(() => {});
        }, 500);
    }
}



async function showPresenceConfig(interaction, guildConfig, client) {
    const presences = await RichPresence.getAll(interaction.guild.id);
    const activePresences = presences.filter(p => p.isActive);
    const rotationInterval = await GuildConfig.getRotationInterval(interaction.guild.id);
    
    const embed = await createEmbed({
        title: '🎮 Configuração de Rich Presence',
        description: 'Gerencie as presences do bot (status que aparece no perfil)',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '📊 Estatísticas',
                value: `**Total:** ${presences.length} presence(s)\n**Ativas:** ${activePresences.length} presence(s)`,
                inline: true
            },
            {
                name: '🔄 Rotação',
                value: activePresences.length > 1 ? '✅ Ativada' : '❌ Desativada',
                inline: true
            },
            {
                name: '⏱️ Intervalo',
                value: `${rotationInterval} minuto(s)`,
                inline: true
            },
            {
                name: '📋 Presences',
                value: presences.length > 0 
                    ? presences.slice(0, 5).map((p, i) => {
                        const name = p.name.length > 50 ? p.name.substring(0, 47) + '...' : p.name;
                        return `${p.isActive ? '✅' : '❌'} ${i + 1}. **${name}** (${p.type})`;
                    }).join('\n')
                    : 'Nenhuma presence configurada',
                inline: false
            }
        ]
    }, interaction.guild.id);
    
    const row1 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_presence_create')
                .setLabel('➕ Criar Presence')
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId('config_presence_list')
                .setLabel('📋 Listar Todas')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_presence_preview')
                .setLabel('👁️ Preview')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId('config_presence_rotation')
                .setLabel('🔄 Rotação')
                .setStyle(ButtonStyle.Secondary)
        );
    
    const row2 = new ActionRowBuilder()
        .addComponents(backButton);
    
    await interaction.update({ embeds: [embed], components: [row1, row2] });
    cacheConfigMessage(interaction, 'presence');
}

async function handlePresenceSpecificButton(interaction, customId, client) {
    const action = customId.replace('config_presence_', '');
    
    if (action === 'create') {
        const modal = new ModalBuilder()
            .setCustomId('config_presence_create_modal')
            .setTitle('Criar Presence')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('name')
                        .setLabel('Nome da Presence')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Ex: Jogando Minecraft')
                        .setRequired(true)
                        .setMinLength(1)
                        .setMaxLength(128)
                ),
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('type')
                        .setLabel('Tipo')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Playing, Watching, Listening, Streaming, Competing')
                        .setRequired(true)
                        .setMaxLength(20)
                ),
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('status')
                        .setLabel('Status')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('online, idle, dnd, invisible')
                        .setRequired(false)
                        .setMaxLength(20)
                ),
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('url')
                        .setLabel('URL Streaming')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('https://twitch.tv/...')
                        .setRequired(false)
                        .setMaxLength(200)
                )
            );
        await interaction.showModal(modal);
    } else if (action === 'list') {
        await showPresenceList(interaction, client);
    } else if (action === 'preview') {
        await previewPresence(interaction, client);
    } else if (action === 'rotation') {
        await showRotationConfig(interaction, client);
    } else if (action === 'rotation_interval') {
        const modal = new ModalBuilder()
            .setCustomId('config_presence_rotation_interval_modal')
            .setTitle('Configurar Intervalo')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('minutes')
                        .setLabel('Minutos')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('Ex: 5 (mínimo 1, máximo 60)')
                        .setRequired(true)
                        .setMinLength(1)
                        .setMaxLength(2)
                )
            );
        await interaction.showModal(modal);
    } else if (action.startsWith('edit_')) {
        const presenceId = parseInt(action.replace('edit_', ''));
        await showEditPresenceModal(interaction, presenceId);
    } else if (action.startsWith('delete_')) {
        const presenceId = parseInt(action.replace('delete_', ''));
        await deletePresence(interaction, presenceId, client);
    } else if (action.startsWith('toggle_')) {
        const presenceId = parseInt(action.replace('toggle_', ''));
        await togglePresence(interaction, presenceId, client);
    } else if (action === 'back') {
        const { getGuildConfig } = require('../utils/getConfig');
        const guildConfig = await getGuildConfig(interaction.guild.id);
        await showPresenceConfig(interaction, guildConfig, client);
    }
}

async function handlePresenceModal(interaction, client) {
    const customId = interaction.customId;
    const logger = require('../utils/logger');
    
    logger.info(`[PRESENCE MODAL] Processando modal: ${customId}`);
    
    try {
        if (customId === 'config_presence_create_modal') {
            logger.info('[PRESENCE MODAL] Criando nova presence...');
            
            const rawName = interaction.fields.getTextInputValue('name');
            const rawType = interaction.fields.getTextInputValue('type');
            const rawStatus = interaction.fields.getTextInputValue('status');
            const rawUrl = interaction.fields.getTextInputValue('url');
            
            logger.info(`[PRESENCE MODAL] Valores brutos recebidos:`);
            logger.info(`  - name (raw): "${rawName}" (tamanho: ${rawName?.length || 0})`);
            logger.info(`  - type (raw): "${rawType}" (tamanho: ${rawType?.length || 0})`);
            logger.info(`  - status (raw): "${rawStatus}" (tamanho: ${rawStatus?.length || 0})`);
            logger.info(`  - url (raw): "${rawUrl}" (tamanho: ${rawUrl?.length || 0})`);
            
            let name = rawName?.trim();
            const type = rawType?.trim() || 'Playing';
            const status = rawStatus?.trim() || 'online';
            let url = rawUrl?.trim() || null;
            
            logger.info(`[PRESENCE MODAL] Valores após trim:`);
            logger.info(`  - name: "${name}" (tamanho: ${name?.length || 0})`);
            logger.info(`  - type: "${type}" (tamanho: ${type?.length || 0})`);
            logger.info(`  - status: "${status}" (tamanho: ${status?.length || 0})`);
            logger.info(`  - url: "${url}" (tamanho: ${url?.length || 0})`);
            
            
            if (!name || name.length === 0) {
                return await interaction.reply({
                    content: 'O nome da presence e obrigatorio!',
                    flags: MessageFlags.Ephemeral
                }).catch(() => {});
            }
            
            if (name.length > 128) {
                name = name.substring(0, 128);
            }
            
            if (url && url.length > 200) {
                url = url.substring(0, 200);
            }
            
            
            logger.info(`[PRESENCE MODAL] Validando tipo e status...`);
            const validTypes = ['Playing', 'Watching', 'Listening', 'Streaming', 'Competing'];
            const validStatus = ['online', 'idle', 'dnd', 'invisible'];
            
            if (!validTypes.includes(type)) {
                logger.warning(`[PRESENCE MODAL] Tipo inválido: "${type}"`);
                return await interaction.reply({
                    content: 'Tipo invalido! Use: Playing, Watching, Listening, Streaming ou Competing',
                    flags: MessageFlags.Ephemeral
                }).catch((err) => {
                    logger.error(`[PRESENCE MODAL] Erro ao responder tipo inválido: ${err.message}`);
                });
            }
            logger.info(`[PRESENCE MODAL] Tipo válido: "${type}"`);
            
            if (!validStatus.includes(status)) {
                logger.warning(`[PRESENCE MODAL] Status inválido: "${status}"`);
                return await interaction.reply({
                    content: 'Status invalido! Use: online, idle, dnd ou invisible',
                    flags: MessageFlags.Ephemeral
                }).catch((err) => {
                    logger.error(`[PRESENCE MODAL] Erro ao responder status inválido: ${err.message}`);
                });
            }
            logger.info(`[PRESENCE MODAL] Status válido: "${status}"`);
            
            try {
                logger.info(`[PRESENCE MODAL] Preparando dados para inserção no banco:`);
                logger.info(`  - guildId: ${interaction.guild.id}`);
                logger.info(`  - name: "${name}" (${name.length} chars)`);
                logger.info(`  - type: "${type}" (${type.length} chars)`);
                logger.info(`  - status: "${status}" (${status.length} chars)`);
                logger.info(`  - url: ${url ? `"${url}" (${url.length} chars)` : 'null'}`);
                
                
                logger.info(`[PRESENCE MODAL] Chamando RichPresence.create...`);
                const presence = await RichPresence.create(interaction.guild.id, { name, type, status, url });
                
                logger.info(`[PRESENCE MODAL] Presence criada com sucesso! ID: ${presence.id}`);
                
                
                logger.info(`[PRESENCE MODAL] Verificando estado da interação antes de responder...`);
                logger.info(`  - interaction.replied: ${interaction.replied}`);
                logger.info(`  - interaction.deferred: ${interaction.deferred}`);
                
                if (!interaction.replied && !interaction.deferred) {
                    const replyContent = 'Presence criada com sucesso!';
                    logger.info(`[PRESENCE MODAL] Tentando responder com mensagem: "${replyContent}" (${replyContent.length} chars)`);
                    
                    try {
                        await interaction.reply({
                            content: replyContent,
                            flags: MessageFlags.Ephemeral
                        });
                        logger.info(`[PRESENCE MODAL] Resposta enviada com sucesso!`);
                    } catch (replyError) {
                        logger.error(`[PRESENCE MODAL] ERRO ao responder: ${replyError.message}`);
                        logger.error(`[PRESENCE MODAL] Código do erro: ${replyError.code}`);
                        logger.error(`[PRESENCE MODAL] Stack trace: ${replyError.stack}`);
                        
                        if (replyError.code === 50035) {
                            logger.error(`[PRESENCE MODAL] Erro 50035 - Invalid Form Body`);
                            logger.error(`[PRESENCE MODAL] Detalhes do erro: ${JSON.stringify(replyError.rawError || {}, null, 2)}`);
                            logger.error(`[PRESENCE MODAL] Request data: ${JSON.stringify({
                                content: replyContent,
                                contentLength: replyContent.length,
                                flags: MessageFlags.Ephemeral
                            }, null, 2)}`);
                        }
                        
                        
                        logger.info(`[PRESENCE MODAL] Tentando resposta fallback...`);
                        try {
                            await interaction.reply({
                                content: 'OK',
                                flags: MessageFlags.Ephemeral
                            });
                            logger.info(`[PRESENCE MODAL] Resposta fallback enviada com sucesso!`);
                        } catch (err2) {
                            logger.error(`[PRESENCE MODAL] Erro ao responder fallback: ${err2.message}`);
                            logger.error(`[PRESENCE MODAL] Stack trace fallback: ${err2.stack}`);
                        }
                    }
                } else {
                    logger.warning(`[PRESENCE MODAL] Interação já foi respondida ou deferida, pulando resposta`);
                }
                
                
                logger.info(`[PRESENCE MODAL] Agendando aplicação da presence em background...`);
                setImmediate(async () => {
                    try {
                        logger.info(`[PRESENCE MODAL] Aplicando presence em background...`);
                        const activePresences = await RichPresence.getActive(interaction.guild.id);
                        logger.info(`[PRESENCE MODAL] Presences ativas encontradas: ${activePresences.length}`);
                        if (activePresences.length === 1) {
                            logger.info(`[PRESENCE MODAL] Aplicando presence única...`);
                            await applyPresenceLocal(client, presence);
                            logger.info(`[PRESENCE MODAL] Presence aplicada com sucesso!`);
                        }
                    } catch (presenceError) {
                        logger.error(`[PRESENCE MODAL] Erro ao aplicar presence inicial: ${presenceError.message}`);
                        logger.error(`[PRESENCE MODAL] Stack: ${presenceError.stack}`);
                    }
                });
                
                clearCache(interaction.guild.id);
                setTimeout(() => {
                    updateConfigMessage(interaction, 'presence').catch(() => {});
                }, 500);
            } catch (dbError) {
                logger.error(`[PRESENCE MODAL] ERRO ao criar presence no banco:`);
                logger.error(`  - Mensagem: ${dbError.message}`);
                logger.error(`  - Código: ${dbError.code || 'N/A'}`);
                if (dbError.stack) {
                    logger.error(`  - Stack: ${dbError.stack}`);
                }
                if (dbError.detail) {
                    logger.error(`  - Detalhes: ${dbError.detail}`);
                }
                if (dbError.hint) {
                    logger.error(`  - Hint: ${dbError.hint}`);
                }
                
                
                if (!interaction.replied && !interaction.deferred) {
                    await interaction.reply({
                        content: 'Erro ao criar presence no banco de dados.',
                        flags: MessageFlags.Ephemeral
                    }).catch(() => {});
                }
            }
        } else if (customId.startsWith('config_presence_edit_modal_')) {
            const presenceId = parseInt(customId.replace('config_presence_edit_modal_', ''));
            let name = interaction.fields.getTextInputValue('name')?.trim();
            const type = interaction.fields.getTextInputValue('type')?.trim() || 'Playing';
            const status = interaction.fields.getTextInputValue('status')?.trim() || 'online';
            let url = interaction.fields.getTextInputValue('url')?.trim() || null;
            
            
            if (!name || name.length === 0) {
                return await interaction.reply({
                    content: 'O nome da presence e obrigatorio!',
                    flags: MessageFlags.Ephemeral
                }).catch(() => {});
            }
            
            if (name.length > 128) {
                name = name.substring(0, 128);
            }
            
            if (url && url.length > 200) {
                url = url.substring(0, 200);
            }
            
            const validTypes = ['Playing', 'Watching', 'Listening', 'Streaming', 'Competing'];
            const validStatus = ['online', 'idle', 'dnd', 'invisible'];
            
            if (!validTypes.includes(type)) {
                return await interaction.reply({
                    content: 'Tipo invalido! Use: Playing, Watching, Listening, Streaming ou Competing',
                    flags: MessageFlags.Ephemeral
                }).catch(() => {});
            }
            
            if (!validStatus.includes(status)) {
                return await interaction.reply({
                    content: 'Status invalido! Use: online, idle, dnd ou invisible',
                    flags: MessageFlags.Ephemeral
                }).catch(() => {});
            }
            
            try {
                const presence = await RichPresence.update(presenceId, interaction.guild.id, { name, type, status, url });
                
                
                if (presence && presence.isActive) {
                    try {
                        await applyPresenceLocal(client, presence);
                    } catch (presenceError) {
                        logger.warning(`Erro ao aplicar presence: ${presenceError.message}`);
                    }
                }
                
                await interaction.reply({
                    content: 'Presence atualizada com sucesso!',
                    flags: MessageFlags.Ephemeral
                }).catch(err => {
                    logger.error(`Erro ao responder: ${err.message}`);
                });
                
                clearCache(interaction.guild.id);
                setTimeout(() => {
                    updateConfigMessage(interaction, 'presence').catch(() => {});
                }, 500);
            } catch (error) {
                logger.error(`Erro ao atualizar presence: ${error.message}`);
                if (error.stack) {
                    logger.error(`Stack: ${error.stack}`);
                }
                await interaction.reply({
                    content: `Erro ao atualizar presence: ${error.message.substring(0, 100)}`,
                    flags: MessageFlags.Ephemeral
                }).catch(() => {});
            }
        }
    } catch (error) {
        logger.error(`Erro geral em handlePresenceModal: ${error.message}`);
        if (error.stack) {
            logger.error(`Stack: ${error.stack}`);
        }
        
        if (!interaction.replied && !interaction.deferred) {
            await interaction.reply({
                content: 'Ocorreu um erro ao processar o formulario. Tente novamente.',
                flags: MessageFlags.Ephemeral
            }).catch(() => {});
        }
    }
}

async function showPresenceList(interaction, client) {
    const presences = await RichPresence.getAll(interaction.guild.id);
    const { getGuildConfig } = require('../utils/getConfig');
    const guildConfig = await getGuildConfig(interaction.guild.id);
    
    if (presences.length === 0) {
        return await interaction.reply({
            embeds: [await errorEmbed('Nenhuma presence configurada ainda.', interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
    }
    
    const embed = await createEmbed({
        title: '📋 Lista de Presences',
        description: `Total: ${presences.length} presence(s)`,
        color: guildConfig?.colors?.primary || '#3498db',
        fields: presences.map((p, i) => {
            
            const nameField = `${p.isActive ? '✅' : '❌'} ${i + 1}. ${p.name.substring(0, 200)}`;
            let valueField = `**Tipo:** ${p.type}\n**Status:** ${p.status}`;
            if (p.url) {
                const urlDisplay = p.url.length > 50 ? p.url.substring(0, 47) + '...' : p.url;
                valueField += `\n**URL:** ${urlDisplay}`;
            }
            valueField += `\n**Ordem:** ${p.rotationOrder}`;
            
            return {
                name: nameField,
                value: valueField,
                inline: true
            };
        })
    }, interaction.guild.id);
    
    const rows = [];
    for (let i = 0; i < presences.length; i += 4) {
        const row = new ActionRowBuilder();
        const batch = presences.slice(i, i + 4);
        batch.forEach(p => {
            
            const buttonLabel = `✏️ ${p.name.substring(0, 75)}`;
            row.addComponents(
                new ButtonBuilder()
                    .setCustomId(`config_presence_edit_${p.id}`)
                    .setLabel(buttonLabel)
                    .setStyle(ButtonStyle.Primary)
            );
        });
        rows.push(row);
    }
    
    const actionRow = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_presence_back')
                .setLabel('◀️ Voltar')
                .setStyle(ButtonStyle.Secondary)
        );
    
    rows.push(actionRow);
    
    await interaction.update({ embeds: [embed], components: rows });
}

async function showEditPresenceModal(interaction, presenceId) {
    const presence = await RichPresence.getById(presenceId, interaction.guild.id);
    
    if (!presence) {
        return await interaction.reply({
            embeds: [await errorEmbed('Presence não encontrada.', interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
    }
    
    const modal = new ModalBuilder()
        .setCustomId(`config_presence_edit_modal_${presenceId}`)
        .setTitle('Editar Presence')
        .addComponents(
            new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('name')
                        .setLabel('Nome da Presence')
                        .setStyle(TextInputStyle.Short)
                        .setValue(presence.name.substring(0, 128))
                        .setRequired(true)
                        .setMinLength(1)
                        .setMaxLength(128)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('type')
                    .setLabel('Tipo')
                    .setStyle(TextInputStyle.Short)
                    .setValue(presence.type)
                    .setPlaceholder('Playing, Watching, Listening, Streaming, Competing')
                    .setRequired(true)
                    .setMaxLength(20)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('status')
                    .setLabel('Status')
                    .setStyle(TextInputStyle.Short)
                    .setValue(presence.status)
                    .setPlaceholder('online, idle, dnd, invisible')
                    .setRequired(false)
                    .setMaxLength(20)
            ),
            new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('url')
                        .setLabel('URL Streaming')
                        .setStyle(TextInputStyle.Short)
                        .setValue((presence.url || '').substring(0, 200))
                        .setRequired(false)
                        .setMaxLength(200)
            )
        );
    
    await interaction.showModal(modal);
}

async function deletePresence(interaction, presenceId, client) {
    try {
        const presence = await RichPresence.getById(presenceId, interaction.guild.id);
        if (!presence) {
            return await interaction.reply({
                embeds: [await errorEmbed('Presence não encontrada.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }
        
        await RichPresence.delete(presenceId, interaction.guild.id);
        
        
        if (presence.isActive) {
            const activePresences = await RichPresence.getActive(interaction.guild.id);
            if (activePresences.length > 0) {
                await applyPresenceLocal(client, activePresences[0]);
            }
        }
        
        
        const displayName = presence.name.length > 50 ? presence.name.substring(0, 47) + '...' : presence.name;
        await interaction.reply({
            embeds: [await successEmbed(`Presence "${displayName}" deletada com sucesso!`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        
        clearCache(interaction.guild.id);
        setTimeout(() => {
            updateConfigMessage(interaction, 'presence').catch(() => {});
        }, 500);
    } catch (error) {
        await interaction.reply({
            embeds: [await errorEmbed(`Erro ao deletar presence: ${error.message}`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
    }
}

async function togglePresence(interaction, presenceId, client) {
    try {
        const presence = await RichPresence.getById(presenceId, interaction.guild.id);
        if (!presence) {
            return await interaction.reply({
                embeds: [await errorEmbed('Presence não encontrada.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }
        
        const newState = !presence.isActive;
        await RichPresence.update(presenceId, interaction.guild.id, { is_active: newState });
        
        
        if (newState) {
            await applyPresenceLocal(client, { ...presence, isActive: true });
        } else {
            
            const activePresences = await RichPresence.getActive(interaction.guild.id);
            if (activePresences.length > 0) {
                await applyPresenceLocal(client, activePresences[0]);
            }
        }
        
        await interaction.reply({
            embeds: [await successEmbed(`Presence ${newState ? 'ativada' : 'desativada'} com sucesso!`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        
        clearCache(interaction.guild.id);
        setTimeout(() => {
            updateConfigMessage(interaction, 'presence').catch(() => {});
        }, 500);
        
        clearCache(interaction.guild.id);
        setTimeout(() => {
            updateConfigMessage(interaction, 'presence').catch(() => {});
        }, 500);
    } catch (error) {
        await interaction.reply({
            embeds: [await errorEmbed(`Erro ao alterar presence: ${error.message}`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
    }
}

async function previewPresence(interaction, client) {
    const activePresences = await RichPresence.getActive(interaction.guild.id);
    const { getGuildConfig } = require('../utils/getConfig');
    const guildConfig = await getGuildConfig(interaction.guild.id);
    
    if (activePresences.length === 0) {
        return await interaction.reply({
            embeds: [await errorEmbed('Nenhuma presence ativa para visualizar.', interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
    }
    
    
    const previewPresence = activePresences[0];
    await applyPresenceLocal(client, previewPresence);
    
    
    const nameDisplay = previewPresence.name.length > 100 ? previewPresence.name.substring(0, 97) + '...' : previewPresence.name;
    let urlDisplay = '';
    if (previewPresence.url) {
        urlDisplay = previewPresence.url.length > 50 ? previewPresence.url.substring(0, 47) + '...' : previewPresence.url;
    }
    
    const embed = await createEmbed({
        title: '👁️ Preview de Presence',
        description: 'A presence foi aplicada em tempo real! Verifique o status do bot.',
        color: guildConfig?.colors?.success || '#34eb95',
        fields: [
            {
                name: '📋 Presence Aplicada',
                value: `**Nome:** ${nameDisplay}\n**Tipo:** ${previewPresence.type}\n**Status:** ${previewPresence.status}${urlDisplay ? `\n**URL:** ${urlDisplay}` : ''}`,
                inline: false
            }
        ]
    }, interaction.guild.id);
    
    await interaction.reply({
        embeds: [embed],
        flags: MessageFlags.Ephemeral
    });
}

async function showRotationConfig(interaction, client) {
    const presences = await RichPresence.getAll(interaction.guild.id);
    const activePresences = presences.filter(p => p.isActive);
    const { getGuildConfig } = require('../utils/getConfig');
    const guildConfig = await getGuildConfig(interaction.guild.id);
    const rotationInterval = await GuildConfig.getRotationInterval(interaction.guild.id);
    
    const embed = await createEmbed({
        title: '🔄 Configuração de Rotação',
        description: activePresences.length > 1 
            ? `Rotação ativa com ${activePresences.length} presences. Elas serão alternadas automaticamente.`
            : 'Configure pelo menos 2 presences ativas para usar a rotação.',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '⏱️ Intervalo de Rotação',
                value: `${rotationInterval} minuto(s)`,
                inline: true
            },
            {
                name: '📋 Presences Ativas',
                value: activePresences.length > 0
                    ? activePresences.map((p, i) => `${i + 1}. **${p.name}** (${p.type})`).join('\n')
                    : 'Nenhuma',
                inline: false
            }
        ]
    }, interaction.guild.id);
    
    const row1 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_presence_rotation_interval')
                .setLabel('⏱️ Configurar Intervalo')
                .setStyle(ButtonStyle.Primary),
            backButton
        );
    
    await interaction.update({ embeds: [embed], components: [row1] });
}



async function showModeracaoConfig(interaction, guildConfig) {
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

    const row1 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_moderacao_mute_role')
                .setLabel('🔇 Cargo de Mute')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_moderacao_auto_punish')
                .setLabel('⚠️ Auto-Punição')
                .setStyle(ButtonStyle.Primary),
            backButton
        );

    await interaction.update({ embeds: [embed], components: [row1] });
    cacheConfigMessage(interaction, 'moderacao');
}



async function showAutomodConfig(interaction, guildConfig) {
    const automodConfig = guildConfig?.automod || {};
    const WordFilter = require('../database/models/WordFilter');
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

    const row1 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_automod_word_filter')
                .setLabel('🔤 Filtro de Palavras')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_automod_anti_spam')
                .setLabel('🚫 Anti-Spam')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_automod_anti_link')
                .setLabel('🔗 Anti-Links')
                .setStyle(ButtonStyle.Primary),
            backButton
        );

    await interaction.update({ embeds: [embed], components: [row1] });
    cacheConfigMessage(interaction, 'automod');
}



async function showLevelsConfig(interaction, guildConfig) {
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

    const row1 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_levels_toggle')
                .setLabel(levelsConfig.enabled ? '❌ Desativar' : '✅ Ativar')
                .setStyle(levelsConfig.enabled ? ButtonStyle.Danger : ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId('config_levels_channel')
                .setLabel('📢 Canal Level Up')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_levels_settings')
                .setLabel('⚙️ Configurações')
                .setStyle(ButtonStyle.Secondary),
            backButton
        );

    await interaction.update({ embeds: [embed], components: [row1] });
    cacheConfigMessage(interaction, 'levels');
}



async function showEconomyConfig(interaction, guildConfig) {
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
            },
            {
                name: '🏪 Loja',
                value: economyConfig.shopEnabled ? '✅ Ativada' : '❌ Desativada',
                inline: true
            }
        ]
    }, interaction.guild.id);

    const row1 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_economy_daily')
                .setLabel('💵 Recompensa Diária')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_economy_shop')
                .setLabel('🏪 Loja')
                .setStyle(ButtonStyle.Primary),
            backButton
        );

    await interaction.update({ embeds: [embed], components: [row1] });
    cacheConfigMessage(interaction, 'economy');
}



async function showGiveawayConfig(interaction, guildConfig) {
    const embed = await createEmbed({
        title: '🎉 Configuração de Giveaways',
        description: 'Use o comando `/giveaway` para criar sorteios',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: 'ℹ️ Informação',
                value: 'Os sorteios são criados através do comando `/giveaway` e gerenciados automaticamente.',
                inline: false
            }
        ]
    }, interaction.guild.id);

    const row = new ActionRowBuilder().addComponents(backButton);
    await interaction.update({ embeds: [embed], components: [row] });
    cacheConfigMessage(interaction, 'giveaway');
}



async function showSugestoesConfig(interaction, guildConfig) {
    const channels = guildConfig?.channels || {};
    const suggestionsChannel = interaction.guild.channels.cache.get(channels.suggestions || '');

    const embed = await createEmbed({
        title: '💡 Configuração de Sugestões',
        description: 'Configure o canal de sugestões',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: '📝 Canal de Sugestões',
                value: suggestionsChannel ? `${suggestionsChannel} (${suggestionsChannel.id})` : '❌ Não configurado',
                inline: false
            }
        ]
    }, interaction.guild.id);

    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_sugestoes_channel')
                .setLabel('📝 Canal')
                .setStyle(ButtonStyle.Primary),
            backButton
        );

    await interaction.update({ embeds: [embed], components: [row] });
    cacheConfigMessage(interaction, 'sugestoes');
}



async function showLembretesConfig(interaction, guildConfig) {
    const embed = await createEmbed({
        title: '⏰ Configuração de Lembretes',
        description: 'Os lembretes são criados através do comando `/remind`',
        color: guildConfig?.colors?.primary || '#3498db',
        fields: [
            {
                name: 'ℹ️ Informação',
                value: 'Use o comando `/remind` para criar lembretes pessoais.',
                inline: false
            }
        ]
    }, interaction.guild.id);

    const row = new ActionRowBuilder().addComponents(backButton);
    await interaction.update({ embeds: [embed], components: [row] });
    cacheConfigMessage(interaction, 'lembretes');
}



async function showEnquetesConfig(interaction, guildConfig) {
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

    const row = new ActionRowBuilder().addComponents(backButton);
    await interaction.update({ embeds: [embed], components: [row] });
    cacheConfigMessage(interaction, 'enquetes');
}



async function showWelcomeConfig(interaction, guildConfig) {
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
                name: '💬 DM',
                value: welcomeConfig.dmEnabled ? '✅ Ativado' : '❌ Desativado',
                inline: true
            }
        ]
    }, interaction.guild.id);

    const row1 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_welcome_toggle')
                .setLabel(welcomeConfig.enabled ? '❌ Desativar' : '✅ Ativar')
                .setStyle(welcomeConfig.enabled ? ButtonStyle.Danger : ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId('config_welcome_channel')
                .setLabel('📝 Canal')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_welcome_message')
                .setLabel('💬 Mensagem')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_welcome_preview')
                .setLabel('👁️ Preview')
                .setStyle(ButtonStyle.Secondary)
        );

    const row2 = new ActionRowBuilder().addComponents(backButton);

    await interaction.update({ embeds: [embed], components: [row1, row2] });
    cacheConfigMessage(interaction, 'welcome');
}



async function showLeaveConfig(interaction, guildConfig) {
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
            }
        ]
    }, interaction.guild.id);

    const row1 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_leave_toggle')
                .setLabel(leaveConfig.enabled ? '❌ Desativar' : '✅ Ativar')
                .setStyle(leaveConfig.enabled ? ButtonStyle.Danger : ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId('config_leave_channel')
                .setLabel('📝 Canal')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_leave_message')
                .setLabel('💬 Mensagem')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_leave_preview')
                .setLabel('👁️ Preview')
                .setStyle(ButtonStyle.Secondary)
        );

    const row2 = new ActionRowBuilder().addComponents(backButton);

    await interaction.update({ embeds: [embed], components: [row1, row2] });
    cacheConfigMessage(interaction, 'leave');
}



async function showBirthdayConfig(interaction, guildConfig) {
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

    const row1 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_birthday_toggle')
                .setLabel(birthdayConfig.enabled ? '❌ Desativar' : '✅ Ativar')
                .setStyle(birthdayConfig.enabled ? ButtonStyle.Danger : ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId('config_birthday_channel')
                .setLabel('📝 Canal')
                .setStyle(ButtonStyle.Primary),
            backButton
        );

    await interaction.update({ embeds: [embed], components: [row1] });
    cacheConfigMessage(interaction, 'birthday');
}



async function showAdvancedLogsConfig(interaction, guildConfig) {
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

    const row1 = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('config_advanced_logs_toggle')
                .setLabel(logsConfig.enabled ? '❌ Desativar' : '✅ Ativar')
                .setStyle(logsConfig.enabled ? ButtonStyle.Danger : ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId('config_advanced_logs_channel')
                .setLabel('📝 Canal')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('config_advanced_logs_events')
                .setLabel('📨 Eventos')
                .setStyle(ButtonStyle.Secondary),
            backButton
        );

    await interaction.update({ embeds: [embed], components: [row1] });
    cacheConfigMessage(interaction, 'advanced_logs');
}



async function handleModeracaoModal(interaction) {
    const customId = interaction.customId;
    const GuildConfig = require('../database/models/GuildConfig');
    const { getGuildConfig } = require('../utils/getConfig');
    const { successEmbed, errorEmbed } = require('../utils/embeds');

    if (customId === 'config_moderacao_mute_role_modal') {
        const roleId = interaction.fields.getTextInputValue('role_id');
        const role = interaction.guild.roles.cache.get(roleId);

        if (!role) {
            return await interaction.reply({
                embeds: [await errorEmbed('Cargo não encontrado.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        const guildConfig = await getGuildConfig(interaction.guild.id);
        const moderationConfig = guildConfig?.moderation || {};
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            moderation: { ...moderationConfig, muteRoleId: roleId }
        });

        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Cargo de mute configurado para ${role}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'moderacao').catch(() => {});
        }, 500);
    } else if (customId === 'config_moderacao_auto_punish_modal') {
        const maxWarns = parseInt(interaction.fields.getTextInputValue('max_warns'));
        const action = interaction.fields.getTextInputValue('action').toLowerCase();

        if (isNaN(maxWarns) || maxWarns < 1) {
            return await interaction.reply({
                embeds: [await errorEmbed('Número de warns inválido.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        if (!['kick', 'ban', 'none'].includes(action)) {
            return await interaction.reply({
                embeds: [await errorEmbed('Ação inválida. Use: kick, ban ou none.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        const guildConfig = await getGuildConfig(interaction.guild.id);
        const moderationConfig = guildConfig?.moderation || {};
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            moderation: { ...moderationConfig, maxWarns, autoAction: action }
        });

        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Auto-punição configurada: ${action} após ${maxWarns} warns.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'moderacao').catch(() => {});
        }, 500);
    }
}

async function handleLevelsModal(interaction) {
    const customId = interaction.customId;
    const GuildConfig = require('../database/models/GuildConfig');
    const { getGuildConfig } = require('../utils/getConfig');
    const { successEmbed, errorEmbed } = require('../utils/embeds');

    if (customId === 'config_levels_channel_modal') {
        const channelId = interaction.fields.getTextInputValue('channel_id');
        const channel = interaction.guild.channels.cache.get(channelId);

        if (!channel) {
            return await interaction.reply({
                embeds: [await errorEmbed('Canal não encontrado.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        const guildConfig = await getGuildConfig(interaction.guild.id);
        const levelsConfig = guildConfig?.levels || {};
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            levels: { ...levelsConfig, levelUpChannel: channelId }
        });

        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Canal de level up configurado para ${channel}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'levels').catch(() => {});
        }, 500);
    } else if (customId === 'config_levels_settings_modal') {
        const cooldown = parseInt(interaction.fields.getTextInputValue('cooldown'));
        const minXP = parseInt(interaction.fields.getTextInputValue('min_xp'));
        const maxXP = parseInt(interaction.fields.getTextInputValue('max_xp'));

        if (isNaN(cooldown) || cooldown < 1) {
            return await interaction.reply({
                embeds: [await errorEmbed('Cooldown inválido.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        if (isNaN(minXP) || minXP < 1 || isNaN(maxXP) || maxXP < 1 || minXP > maxXP) {
            return await interaction.reply({
                embeds: [await errorEmbed('Valores de XP inválidos.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        const guildConfig = await getGuildConfig(interaction.guild.id);
        const levelsConfig = guildConfig?.levels || {};
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            levels: { ...levelsConfig, cooldown, minXP, maxXP }
        });

        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed('Configurações de levels atualizadas!', interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'levels').catch(() => {});
        }, 500);
    }
}

async function handleEconomyModal(interaction) {
    const customId = interaction.customId;
    const GuildConfig = require('../database/models/GuildConfig');
    const { getGuildConfig } = require('../utils/getConfig');
    const { successEmbed, errorEmbed } = require('../utils/embeds');

    if (customId === 'config_economy_daily_modal') {
        const amount = parseInt(interaction.fields.getTextInputValue('amount'));

        if (isNaN(amount) || amount < 1) {
            return await interaction.reply({
                embeds: [await errorEmbed('Quantidade inválida.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        const guildConfig = await getGuildConfig(interaction.guild.id);
        const economyConfig = guildConfig?.economy || {};
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            economy: { ...economyConfig, dailyAmount: amount }
        });

        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Recompensa diária configurada para ${amount} moedas.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'economy').catch(() => {});
        }, 500);
    } else if (customId === 'config_economy_shop_modal') {
        const enabled = interaction.fields.getTextInputValue('enabled')?.toLowerCase() === 'true' || interaction.fields.getTextInputValue('enabled')?.toLowerCase() === 'sim';
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const economyConfig = guildConfig?.economy || {};
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            economy: { ...economyConfig, shopEnabled: enabled }
        });
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Loja ${enabled ? 'ativada' : 'desativada'}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'economy').catch(() => {});
        }, 500);
    }
}

async function handleSugestoesModal(interaction) {
    const customId = interaction.customId;
    const GuildConfig = require('../database/models/GuildConfig');
    const { getGuildConfig } = require('../utils/getConfig');
    const { successEmbed, errorEmbed } = require('../utils/embeds');

    if (customId === 'config_sugestoes_channel_modal') {
        const channelId = interaction.fields.getTextInputValue('channel_id');
        const channel = interaction.guild.channels.cache.get(channelId);

        if (!channel) {
            return await interaction.reply({
                embeds: [await errorEmbed('Canal não encontrado.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        const guildConfig = await getGuildConfig(interaction.guild.id);
        const channels = guildConfig?.channels || {};
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            channels: { ...channels, suggestions: channelId }
        });

        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Canal de sugestões configurado para ${channel}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'sugestoes').catch(() => {});
        }, 500);
    }
}

async function handleWelcomeModal(interaction) {
    const customId = interaction.customId;
    const GuildConfig = require('../database/models/GuildConfig');
    const { getGuildConfig } = require('../utils/getConfig');
    const { successEmbed, errorEmbed } = require('../utils/embeds');

    if (customId === 'config_welcome_channel_modal') {
        const channelId = interaction.fields.getTextInputValue('channel_id');
        const channel = interaction.guild.channels.cache.get(channelId);

        if (!channel) {
            return await interaction.reply({
                embeds: [await errorEmbed('Canal não encontrado.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        const guildConfig = await getGuildConfig(interaction.guild.id);
        const welcomeConfig = guildConfig?.welcome || {};
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            welcome: { ...welcomeConfig, channelId }
        });

        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Canal de boas-vindas configurado para ${channel}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'welcome').catch(() => {});
        }, 500);
    } else if (customId === 'config_welcome_message_modal') {
        const message = interaction.fields.getTextInputValue('message') || '';
        const dmMessage = interaction.fields.getTextInputValue('dm_message') || '';

        const guildConfig = await getGuildConfig(interaction.guild.id);
        const welcomeConfig = guildConfig?.welcome || {};
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            welcome: { 
                ...welcomeConfig, 
                message: message || welcomeConfig.message,
                dmMessage: dmMessage || welcomeConfig.dmMessage,
                dmEnabled: dmMessage.length > 0
            }
        });

        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed('Mensagem de boas-vindas configurada!', interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'welcome').catch(() => {});
        }, 500);
    }
}

async function handleLeaveModal(interaction) {
    const customId = interaction.customId;
    const GuildConfig = require('../database/models/GuildConfig');
    const { getGuildConfig } = require('../utils/getConfig');
    const { successEmbed, errorEmbed } = require('../utils/embeds');

    if (customId === 'config_leave_channel_modal') {
        const channelId = interaction.fields.getTextInputValue('channel_id');
        const channel = interaction.guild.channels.cache.get(channelId);

        if (!channel) {
            return await interaction.reply({
                embeds: [await errorEmbed('Canal não encontrado.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        const guildConfig = await getGuildConfig(interaction.guild.id);
        const leaveConfig = guildConfig?.leave || {};
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            leave: { ...leaveConfig, channelId }
        });

        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Canal de saída configurado para ${channel}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'leave').catch(() => {});
        }, 500);
    } else if (customId === 'config_leave_message_modal') {
        const message = interaction.fields.getTextInputValue('message') || '';

        const guildConfig = await getGuildConfig(interaction.guild.id);
        const leaveConfig = guildConfig?.leave || {};
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            leave: { ...leaveConfig, message }
        });

        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed('Mensagem de saída configurada!', interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'leave').catch(() => {});
        }, 500);
    }
}

async function handleBirthdayModal(interaction) {
    const customId = interaction.customId;
    const GuildConfig = require('../database/models/GuildConfig');
    const { getGuildConfig } = require('../utils/getConfig');
    const { successEmbed, errorEmbed } = require('../utils/embeds');

    if (customId === 'config_birthday_channel_modal') {
        const channelId = interaction.fields.getTextInputValue('channel_id');
        const channel = interaction.guild.channels.cache.get(channelId);

        if (!channel) {
            return await interaction.reply({
                embeds: [await errorEmbed('Canal não encontrado.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        const guildConfig = await getGuildConfig(interaction.guild.id);
        const birthdayConfig = guildConfig?.birthday || {};
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            birthday: { ...birthdayConfig, channelId }
        });

        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Canal de aniversário configurado para ${channel}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'birthday').catch(() => {});
        }, 500);
    }
}

async function handleAdvancedLogsModal(interaction) {
    const customId = interaction.customId;
    const GuildConfig = require('../database/models/GuildConfig');
    const { getGuildConfig } = require('../utils/getConfig');
    const { successEmbed, errorEmbed } = require('../utils/embeds');

    if (customId === 'config_advanced_logs_channel_modal') {
        const channelId = interaction.fields.getTextInputValue('channel_id');
        const channel = interaction.guild.channels.cache.get(channelId);

        if (!channel) {
            return await interaction.reply({
                embeds: [await errorEmbed('Canal não encontrado.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        const guildConfig = await getGuildConfig(interaction.guild.id);
        const logsConfig = guildConfig?.logs || {};
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            logs: { ...logsConfig, channelId }
        });

        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Canal de logs configurado para ${channel}.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'advanced_logs').catch(() => {});
        }, 500);
    } else if (customId === 'config_advanced_logs_events_modal') {
        const eventsStr = interaction.fields.getTextInputValue('events');
        const events = eventsStr.split(',').map(e => e.trim()).filter(e => e);
        const validEvents = ['messageDelete', 'messageUpdate', 'memberJoin', 'memberLeave', 'memberUpdate', 'roleCreate', 'roleDelete', 'roleUpdate', 'channelCreate', 'channelDelete', 'channelUpdate', 'guildUpdate'];
        const filteredEvents = events.filter(e => validEvents.includes(e));
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const logsConfig = guildConfig?.logs || {};
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            logs: { ...logsConfig, events: filteredEvents }
        });
        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Eventos de log configurados: ${filteredEvents.length} evento(s).`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'advanced_logs').catch(() => {});
        }, 500);
    }
}

async function handleAutomodModal(interaction) {
    const customId = interaction.customId;
    const GuildConfig = require('../database/models/GuildConfig');
    const { getGuildConfig } = require('../utils/getConfig');
    const { successEmbed, errorEmbed } = require('../utils/embeds');
    const WordFilter = require('../database/models/WordFilter');

    if (customId === 'config_automod_word_filter_add_modal') {
        const word = interaction.fields.getTextInputValue('word')?.toLowerCase();
        const action = interaction.fields.getTextInputValue('action')?.toLowerCase() || 'delete';

        if (!word) {
            return await interaction.reply({
                embeds: [await errorEmbed('Palavra não pode estar vazia.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        if (!['delete', 'warn', 'ban'].includes(action)) {
            return await interaction.reply({
                embeds: [await errorEmbed('Ação inválida. Use: delete, warn ou ban.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        await WordFilter.create(interaction.guild.id, word, action);

        const guildConfig = await getGuildConfig(interaction.guild.id);
        const automodConfig = guildConfig?.automod || {};
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            automod: { ...automodConfig, wordFilterEnabled: true }
        });

        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Palavra "${word}" adicionada ao filtro.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'automod').catch(() => {});
        }, 500);
    } else if (customId === 'config_automod_word_filter_remove_modal') {
        const word = interaction.fields.getTextInputValue('word')?.toLowerCase();

        if (!word) {
            return await interaction.reply({
                embeds: [await errorEmbed('Palavra não pode estar vazia.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        await WordFilter.delete(interaction.guild.id, word);

        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Palavra "${word}" removida do filtro.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'automod').catch(() => {});
        }, 500);
    } else if (customId === 'config_automod_anti_spam_settings_modal') {
        const threshold = parseInt(interaction.fields.getTextInputValue('threshold'));
        const timeWindow = parseInt(interaction.fields.getTextInputValue('time_window'));
        const action = interaction.fields.getTextInputValue('action')?.toLowerCase() || 'delete';

        if (isNaN(threshold) || threshold < 1) {
            return await interaction.reply({
                embeds: [await errorEmbed('Threshold inválido.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        if (isNaN(timeWindow) || timeWindow < 1000) {
            return await interaction.reply({
                embeds: [await errorEmbed('Janela de tempo inválida (mínimo 1000ms).', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        const guildConfig = await getGuildConfig(interaction.guild.id);
        const automodConfig = guildConfig?.automod || {};
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            automod: { 
                ...automodConfig, 
                antiSpamEnabled: true,
                spamThreshold: threshold,
                spamTimeWindow: timeWindow,
                spamAction: action
            }
        });

        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed('Configurações de anti-spam atualizadas!', interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'automod').catch(() => {});
        }, 500);
    } else if (customId === 'config_automod_anti_link_roles_modal') {
        const roleIdsStr = interaction.fields.getTextInputValue('role_ids');
        const roleIds = roleIdsStr.split(',').map(id => id.trim()).filter(id => id);

        const validRoles = [];
        for (const roleId of roleIds) {
            const role = interaction.guild.roles.cache.get(roleId);
            if (role) validRoles.push(roleId);
        }

        const guildConfig = await getGuildConfig(interaction.guild.id);
        const automodConfig = guildConfig?.automod || {};
        await GuildConfig.createOrUpdate(interaction.guild.id, {
            automod: { 
                ...automodConfig, 
                antiLinkEnabled: true,
                allowedLinkRoles: validRoles
            }
        });

        clearCache(interaction.guild.id);
        await interaction.reply({
            embeds: [await successEmbed(`Anti-links configurado. ${validRoles.length} cargo(s) permitido(s).`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
        setTimeout(() => {
            updateConfigMessage(interaction, 'automod').catch(() => {});
        }, 500);
    }
}

module.exports = { handleConfigInteraction };

