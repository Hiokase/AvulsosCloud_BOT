const { Events } = require('discord.js');
const UserLevel = require('../database/models/UserLevel');
const WordFilter = require('../database/models/WordFilter');
const AdvancedLog = require('../database/models/AdvancedLog');
const { getGuildConfig } = require('../utils/getConfig');
const logger = require('../utils/logger');

module.exports = {
    name: Events.MessageCreate,
    async execute(message, client) {
        
        if (message.author.bot || !message.guild) return;

        try {
            const guildConfig = await getGuildConfig(message.guild.id);
            const levelsConfig = guildConfig?.levels || {};
            const automodConfig = guildConfig?.automod || {};
            const logsConfig = guildConfig?.logs || {};

            
            if (levelsConfig.enabled) {
                const cooldown = levelsConfig.cooldown || 60; 
                const userLevel = await UserLevel.getOrCreate(message.guild.id, message.author.id);
                
                const lastMessage = new Date(userLevel.last_message_at);
                const now = new Date();
                const diffSeconds = (now - lastMessage) / 1000;

                if (diffSeconds >= cooldown) {
                    const xpAmount = Math.floor(Math.random() * (levelsConfig.maxXP || 25 - levelsConfig.minXP || 15 + 1)) + (levelsConfig.minXP || 15);
                    const result = await UserLevel.addXP(message.guild.id, message.author.id, xpAmount);

                    
                    if (result.leveledUp) {
                        const levelUpChannelId = levelsConfig.levelUpChannel;
                        if (levelUpChannelId) {
                            const channel = message.guild.channels.cache.get(levelUpChannelId);
                            if (channel) {
                                const levelUpMessage = (levelsConfig.levelUpMessage || '🎉 {user} subiu para o nível {level}!')
                                    .replace('{user}', message.author.toString())
                                    .replace('{level}', result.newLevel);
                                
                                await channel.send(levelUpMessage).catch(() => {});
                            }
                        }

                        
                        const levelRoles = levelsConfig.levelRoles || {};
                        const roleId = levelRoles[result.newLevel];
                        if (roleId) {
                            const role = message.guild.roles.cache.get(roleId);
                            if (role) {
                                const member = await message.guild.members.fetch(message.author.id).catch(() => null);
                                if (member && !member.roles.cache.has(roleId)) {
                                    await member.roles.add(role, 'Level up').catch(() => {});
                                }
                            }
                        }
                    }
                }
            }

            
            if (automodConfig.wordFilterEnabled) {
                const member = message.member;
                const roleIds = member?.roles.cache.map(r => r.id) || [];
                
                const check = await WordFilter.checkMessage(
                    message.guild.id,
                    message.content,
                    message.channel.id,
                    roleIds
                );

                if (check.matched) {
                    const action = check.filter.action || 'delete';
                    
                    if (action === 'delete') {
                        await message.delete().catch(() => {});
                        await message.author.send(`Sua mensagem foi deletada por conter palavra proibida: ${check.filter.word}`).catch(() => {});
                    } else if (action === 'warn') {
                        const Warn = require('../database/models/Warn');
                        await Warn.create(message.guild.id, message.author.id, client.user.id, `Palavra proibida: ${check.filter.word}`);
                        await message.delete().catch(() => {});
                    } else if (action === 'ban') {
                        await message.member.ban({ reason: `Palavra proibida: ${check.filter.word}` }).catch(() => {});
                    }

                    
                    if (logsConfig.enabled && logsConfig.channelId) {
                        await AdvancedLog.create(
                            message.guild.id,
                            'automod_word_filter',
                            message.author.id,
                            null,
                            message.channel.id,
                            { word: check.filter.word, action, content: message.content.substring(0, 100) }
                        );
                    }
                }
            }

            
            if (automodConfig.antiSpamEnabled) {
                const spamThreshold = automodConfig.spamThreshold || 5;
                const spamTimeWindow = automodConfig.spamTimeWindow || 5000; 

                if (!client.spamTracker) {
                    client.spamTracker = new Map();
                }

                const key = `${message.guild.id}-${message.author.id}`;
                const now = Date.now();
                const userMessages = client.spamTracker.get(key) || [];

                
                const recentMessages = userMessages.filter(time => now - time < spamTimeWindow);
                recentMessages.push(now);
                client.spamTracker.set(key, recentMessages);

                if (recentMessages.length >= spamThreshold) {
                    const action = automodConfig.spamAction || 'delete';
                    
                    if (action === 'delete') {
                        await message.delete().catch(() => {});
                    } else if (action === 'mute') {
                        const Mute = require('../database/models/Mute');
                        const muteDuration = new Date();
                        muteDuration.setMinutes(muteDuration.getMinutes() + (automodConfig.spamMuteDuration || 10));
                        await Mute.create(message.guild.id, message.author.id, client.user.id, 'Anti-spam', muteDuration);
                        
                        const moderationConfig = guildConfig?.moderation || {};
                        const muteRoleId = moderationConfig.muteRoleId;
                        if (muteRoleId) {
                            const muteRole = message.guild.roles.cache.get(muteRoleId);
                            if (muteRole) {
                                await message.member.roles.add(muteRole, 'Anti-spam').catch(() => {});
                            }
                        }
                    }

                    
                    client.spamTracker.delete(key);
                }
            }

            
            if (automodConfig.antiLinkEnabled) {
                const urlRegex = /(https?:\/\/[^\s]+)/g;
                const hasLink = urlRegex.test(message.content);

                if (hasLink) {
                    const allowedRoles = automodConfig.allowedLinkRoles || [];
                    const member = message.member;
                    const hasAllowedRole = member?.roles.cache.some(r => allowedRoles.includes(r.id));

                    if (!hasAllowedRole) {
                        await message.delete().catch(() => {});
                        await message.author.send('Links não são permitidos neste servidor.').catch(() => {});
                        
                        
                        if (logsConfig.enabled && logsConfig.channelId) {
                            await AdvancedLog.create(
                                message.guild.id,
                                'automod_anti_link',
                                message.author.id,
                                null,
                                message.channel.id,
                                { content: message.content.substring(0, 100) }
                            );
                        }
                    }
                }
            }

            
            if (logsConfig.enabled && logsConfig.messageCreate && logsConfig.channelId) {
                await AdvancedLog.create(
                    message.guild.id,
                    'message_create',
                    message.author.id,
                    null,
                    message.channel.id,
                    { content: message.content.substring(0, 200), attachments: message.attachments.size }
                );
            }
        } catch (error) {
            logger.error(`Erro em messageCreate: ${error.message}`);
        }
    }
};

