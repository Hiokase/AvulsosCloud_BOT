const { Events } = require('discord.js');
const AdvancedLog = require('../database/models/AdvancedLog');
const { getGuildConfig } = require('../utils/getConfig');

module.exports = {
    name: Events.GuildMemberRemove,
    async execute(member) {
        try {
            const guildConfig = await getGuildConfig(member.guild.id);
            const leaveConfig = guildConfig?.leave || {};
            const logsConfig = guildConfig?.logs || {};

            
            if (leaveConfig.enabled) {
                const channelId = leaveConfig.channelId;
                if (channelId) {
                    const channel = member.guild.channels.cache.get(channelId);
                    if (channel) {
                        let message = leaveConfig.message || '{user} saiu do servidor.';
                        message = message
                            .replace('{user}', member.user.tag)
                            .replace('{user.name}', member.user.username)
                            .replace('{server}', member.guild.name)
                            .replace('{memberCount}', member.guild.memberCount.toString());

                        const embedData = leaveConfig.embed || {};
                        if (embedData.enabled) {
                            const { createEmbed } = require('../utils/embeds');
                            let embed = await createEmbed({
                                title: embedData.title || 'Membro Saiu',
                                description: embedData.description || message,
                                color: embedData.color || guildConfig?.colors?.error || '#eb344c',
                                thumbnail: embedData.thumbnail ? { url: member.user.displayAvatarURL() } : undefined,
                                footer: embedData.footer ? { text: embedData.footer } : undefined
                            }, member.guild.id);

                            await channel.send({ content: message, embeds: [embed] }).catch(() => {});
                        } else {
                            await channel.send(message).catch(() => {});
                        }
                    }
                }
            }

            
            if (logsConfig.enabled && logsConfig.memberLeave && logsConfig.channelId) {
                const logChannel = member.guild.channels.cache.get(logsConfig.channelId);
                if (logChannel) {
                    const { createEmbed } = require('../utils/embeds');
                    const embed = await createEmbed({
                        title: '👋 Membro Saiu',
                        description: `**Usuário:** ${member.user.tag} (${member.user.id})`,
                        color: guildConfig?.colors?.error || '#eb344c',
                        thumbnail: { url: member.user.displayAvatarURL() },
                        timestamp: new Date()
                    }, member.guild.id);

                    await logChannel.send({ embeds: [embed] }).catch(() => {});

                    await AdvancedLog.create(
                        member.guild.id,
                        'member_leave',
                        member.user.id,
                        null,
                        null,
                        {}
                    );
                }
            }
        } catch (error) {
            
        }
    }
};

