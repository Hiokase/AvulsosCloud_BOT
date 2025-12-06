const { Events } = require('discord.js');
const AdvancedLog = require('../database/models/AdvancedLog');
const { getGuildConfig } = require('../utils/getConfig');

module.exports = {
    name: Events.GuildMemberAdd,
    async execute(member) {
        try {
            const guildConfig = await getGuildConfig(member.guild.id);
            const welcomeConfig = guildConfig?.welcome || {};
            const logsConfig = guildConfig?.logs || {};

            
            if (welcomeConfig.enabled) {
                const channelId = welcomeConfig.channelId;
                if (channelId) {
                    const channel = member.guild.channels.cache.get(channelId);
                    if (channel) {
                        let message = welcomeConfig.message || 'Bem-vindo {user} ao {server}!';
                        message = message
                            .replace('{user}', member.toString())
                            .replace('{user.tag}', member.user.tag)
                            .replace('{user.name}', member.user.username)
                            .replace('{server}', member.guild.name)
                            .replace('{memberCount}', member.guild.memberCount.toString());

                        const embedData = welcomeConfig.embed || {};
                        if (embedData.enabled) {
                            const { createEmbed } = require('../utils/embeds');
                            let embed = await createEmbed({
                                title: embedData.title || 'Bem-vindo!',
                                description: embedData.description || message,
                                color: embedData.color || guildConfig?.colors?.success || '#34eb95',
                                thumbnail: embedData.thumbnail ? { url: member.user.displayAvatarURL() } : undefined,
                                image: embedData.image ? { url: embedData.image } : undefined,
                                footer: embedData.footer ? { text: embedData.footer } : undefined
                            }, member.guild.id);

                            await channel.send({ content: message, embeds: [embed] }).catch(() => {});
                        } else {
                            await channel.send(message).catch(() => {});
                        }

                        
                        if (welcomeConfig.dmEnabled) {
                            const dmMessage = welcomeConfig.dmMessage || 'Bem-vindo ao {server}!';
                            await member.send(dmMessage.replace('{server}', member.guild.name)).catch(() => {});
                        }
                    }
                }
            }

            
            if (logsConfig.enabled && logsConfig.memberJoin && logsConfig.channelId) {
                const logChannel = member.guild.channels.cache.get(logsConfig.channelId);
                if (logChannel) {
                    const { createEmbed } = require('../utils/embeds');
                    const embed = await createEmbed({
                        title: '👋 Membro Entrou',
                        description: `**Usuário:** ${member.user.tag} (${member.user.id})\n**Conta criada:** <t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`,
                        color: guildConfig?.colors?.success || '#34eb95',
                        thumbnail: { url: member.user.displayAvatarURL() },
                        timestamp: new Date()
                    }, member.guild.id);

                    await logChannel.send({ embeds: [embed] }).catch(() => {});

                    await AdvancedLog.create(
                        member.guild.id,
                        'member_join',
                        member.user.id,
                        null,
                        null,
                        { accountAge: member.user.createdTimestamp }
                    );
                }
            }
        } catch (error) {
            
        }
    }
};
