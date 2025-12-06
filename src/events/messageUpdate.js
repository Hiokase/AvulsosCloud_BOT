const { Events } = require('discord.js');
const AdvancedLog = require('../database/models/AdvancedLog');
const { getGuildConfig } = require('../utils/getConfig');

module.exports = {
    name: Events.MessageUpdate,
    async execute(oldMessage, newMessage) {
        if (!newMessage.guild || newMessage.author?.bot) return;
        if (oldMessage.content === newMessage.content) return;

        try {
            const guildConfig = await getGuildConfig(newMessage.guild.id);
            const logsConfig = guildConfig?.logs || {};

            if (logsConfig.enabled && logsConfig.messageEdit && logsConfig.channelId) {
                const logChannel = newMessage.guild.channels.cache.get(logsConfig.channelId);
                if (logChannel) {
                    const { createEmbed } = require('../utils/embeds');
                    const embed = await createEmbed({
                        title: '✏️ Mensagem Editada',
                        description: `**Autor:** ${newMessage.author.tag}\n**Canal:** ${newMessage.channel}\n**Antes:** ${oldMessage.content?.substring(0, 500) || '*Sem conteúdo*'}\n**Depois:** ${newMessage.content?.substring(0, 500) || '*Sem conteúdo*'}`,
                        color: guildConfig?.colors?.warning || '#f1c40f',
                        timestamp: new Date()
                    }, newMessage.guild.id);

                    await logChannel.send({ embeds: [embed] }).catch(() => {});

                    await AdvancedLog.create(
                        newMessage.guild.id,
                        'message_edit',
                        newMessage.author.id,
                        null,
                        newMessage.channel.id,
                        { 
                            oldContent: oldMessage.content?.substring(0, 200),
                            newContent: newMessage.content?.substring(0, 200)
                        }
                    );
                }
            }
        } catch (error) {
            
        }
    }
};

