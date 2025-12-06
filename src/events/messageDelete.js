const { Events } = require('discord.js');
const AdvancedLog = require('../database/models/AdvancedLog');
const { getGuildConfig } = require('../utils/getConfig');

module.exports = {
    name: Events.MessageDelete,
    async execute(message) {
        if (!message.guild || message.author?.bot) return;

        try {
            const guildConfig = await getGuildConfig(message.guild.id);
            const logsConfig = guildConfig?.logs || {};

            if (logsConfig.enabled && logsConfig.messageDelete && logsConfig.channelId) {
                const logChannel = message.guild.channels.cache.get(logsConfig.channelId);
                if (logChannel) {
                    const { createEmbed } = require('../utils/embeds');
                    const embed = await createEmbed({
                        title: '🗑️ Mensagem Deletada',
                        description: `**Autor:** ${message.author?.tag || 'Desconhecido'}\n**Canal:** ${message.channel}\n**Conteúdo:** ${message.content || '*Sem conteúdo*'}`,
                        color: guildConfig?.colors?.error || '#eb344c',
                        timestamp: new Date()
                    }, message.guild.id);

                    await logChannel.send({ embeds: [embed] }).catch(() => {});

                    await AdvancedLog.create(
                        message.guild.id,
                        'message_delete',
                        message.author?.id,
                        null,
                        message.channel.id,
                        { content: message.content?.substring(0, 200) }
                    );
                }
            }
        } catch (error) {
            
        }
    }
};

