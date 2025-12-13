
const Mute = require('../database/models/Mute');
const Giveaway = require('../database/models/Giveaway');
const Reminder = require('../database/models/Reminder');
const Poll = require('../database/models/Poll');
const { getGuildConfig } = require('../utils/getConfig');
const logger = require('../utils/logger');

async function checkExpiredMutes(client) {
    try {
        const expiredMutes = await Mute.getExpired();
        
        for (const mute of expiredMutes) {
            try {
                const guild = client.guilds.cache.get(mute.guild_id);
                if (!guild) continue;

                const member = await guild.members.fetch(mute.user_id).catch(() => null);
                if (!member) {
                    await Mute.remove(mute.guild_id, mute.user_id);
                    continue;
                }

                const guildConfig = await getGuildConfig(guild.id);
                const moderationConfig = guildConfig?.moderation || {};
                const muteRoleId = moderationConfig.muteRoleId;

                if (muteRoleId) {
                    const muteRole = guild.roles.cache.get(muteRoleId);
                    if (muteRole && member.roles.cache.has(muteRoleId)) {
                        await member.roles.remove(muteRole, 'Mute expirado');
                    }
                }

                await Mute.remove(mute.guild_id, mute.user_id);
            } catch (error) {
                logger.warning(`Erro ao processar mute expirado: ${error.message}`);
            }
        }
    } catch (error) {
        logger.error(`Erro ao verificar mutes expirados: ${error.message}`);
    }
}

async function checkExpiredGiveaways(client) {
    try {
        const expiredGiveaways = await Giveaway.getExpired();
        
        for (const giveaway of expiredGiveaways) {
            try {
                const guild = client.guilds.cache.get(giveaway.guild_id);
                if (!guild) continue;

                const channel = guild.channels.cache.get(giveaway.channel_id);
                if (!channel) continue;

                const message = await channel.messages.fetch(giveaway.message_id).catch(() => null);
                if (!message) {
                    await Giveaway.end(giveaway.guild_id, giveaway.message_id);
                    continue;
                }

                const participants = giveaway.participants || [];
                if (participants.length === 0) {
                    await message.edit({ content: '❌ Ninguém participou do sorteio.' }).catch(() => {});
                    await Giveaway.end(giveaway.guild_id, giveaway.message_id);
                    continue;
                }

                
                const winners = [];
                const winnersCount = Math.min(giveaway.winners, participants.length);
                const shuffled = [...participants].sort(() => 0.5 - Math.random());
                
                for (let i = 0; i < winnersCount; i++) {
                    winners.push(shuffled[i]);
                }

                const winnersMention = winners.map(id => `<@${id}>`).join(', ');
                const { createEmbed } = require('../utils/embeds');
                const guildConfig = await getGuildConfig(guild.id);
                
                const embed = await createEmbed({
                    title: '🎉 Sorteio Finalizado!',
                    description: `**Prêmio:** ${giveaway.prize}\n**Vencedor(es):** ${winnersMention}`,
                    color: guildConfig?.colors?.success || '#34eb95'
                }, guild.id);

                await message.edit({ embeds: [embed], components: [] }).catch(() => {});
                await channel.send(`🎉 Parabéns ${winnersMention}! Vocês ganharam: **${giveaway.prize}**`).catch(() => {});

                await Giveaway.end(giveaway.guild_id, giveaway.message_id);
            } catch (error) {
                logger.warning(`Erro ao processar giveaway expirado: ${error.message}`);
            }
        }
    } catch (error) {
        logger.error(`Erro ao verificar giveaways expirados: ${error.message}`);
    }
}

async function checkReminders(client) {
    try {
        const dueReminders = await Reminder.getDue();
        
        for (const reminder of dueReminders) {
            try {
                const guild = client.guilds.cache.get(reminder.guild_id);
                if (!guild) {
                    await Reminder.complete(reminder.id);
                    continue;
                }

                const user = await client.users.fetch(reminder.user_id).catch(() => null);
                if (!user) {
                    await Reminder.complete(reminder.id);
                    continue;
                }

                let channel = null;
                if (reminder.channel_id) {
                    channel = guild.channels.cache.get(reminder.channel_id);
                }

                const message = `⏰ Lembrete: ${reminder.message}`;
                
                if (channel) {
                    await channel.send(`${user.toString()} ${message}`).catch(() => {});
                } else {
                    await user.send(message).catch(() => {});
                }

                
                if (reminder.recurring) {
                    const nextRemind = new Date(reminder.remind_at);
                    nextRemind.setDate(nextRemind.getDate() + reminder.recurring);
                    await Reminder.updateNextRemind(reminder.id, nextRemind);
                } else {
                    await Reminder.complete(reminder.id);
                }
            } catch (error) {
                logger.warning(`Erro ao processar lembrete: ${error.message}`);
            }
        }
    } catch (error) {
        logger.error(`Erro ao verificar lembretes: ${error.message}`);
    }
}

async function checkExpiredPolls(client) {
    try {
        const expiredPolls = await Poll.getExpired();
        
        for (const poll of expiredPolls) {
            try {
                const guild = client.guilds.cache.get(poll.guild_id);
                if (!guild) {
                    await Poll.end(poll.guild_id, poll.message_id);
                    continue;
                }

                const channel = guild.channels.cache.get(poll.channel_id);
                if (!channel) {
                    await Poll.end(poll.guild_id, poll.message_id);
                    continue;
                }

                const votes = poll.votes || {};
                const options = Array.isArray(poll.options) ? poll.options : JSON.parse(poll.options || '[]');
                const voteCounts = new Array(options.length).fill(0);

                for (const userId in votes) {
                    const optionIndex = votes[userId];
                    if (optionIndex >= 0 && optionIndex < options.length) {
                        voteCounts[optionIndex]++;
                    }
                }

                const maxVotes = Math.max(...voteCounts, 0);
                const winners = voteCounts.map((count, index) => count === maxVotes && maxVotes > 0 ? index : -1).filter(i => i !== -1);

                const { createEmbed } = require('../utils/embeds');
                const guildConfig = await getGuildConfig(guild.id);
                
                const results = options.map((opt, index) => 
                    `**${index + 1}.** ${opt} - ${voteCounts[index]} voto(s)`
                ).join('\n');

                const winnersText = winners.length > 0 
                    ? winners.map(i => options[i]).join(', ')
                    : 'Nenhum voto registrado';

                const embed = await createEmbed({
                    title: '📊 Enquete Finalizada',
                    description: `**${poll.question}**\n\n${results}\n\n**Vencedor(es):** ${winnersText}`,
                    color: guildConfig?.colors?.primary || '#3498db'
                }, guild.id);

                const message = await channel.messages.fetch(poll.message_id).catch(() => null);
                if (message) {
                    await message.edit({ embeds: [embed], components: [] }).catch(() => {});
                } else {
                    await channel.send({ embeds: [embed] }).catch(() => {});
                }

                await Poll.end(poll.guild_id, poll.message_id);
            } catch (error) {
                logger.warning(`Erro ao processar enquete expirada: ${error.message}`);
                try {
                    await Poll.end(poll.guild_id, poll.message_id);
                } catch (endError) {
                    logger.warning(`Erro ao marcar enquete como finalizada: ${endError.message}`);
                }
            }
        }
    } catch (error) {
        logger.error(`Erro ao verificar enquetes expiradas: ${error.message}`);
    }
}

module.exports = {
    checkExpiredMutes,
    checkExpiredGiveaways,
    checkReminders,
    checkExpiredPolls
};

