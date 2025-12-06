const { MessageFlags } = require('discord.js');
const Poll = require('../database/models/Poll');
const { successEmbed, errorEmbed } = require('../utils/embeds');

async function handlePollButton(interaction, client) {
    const customId = interaction.customId;
    
    if (customId.startsWith('poll_vote_')) {
        const parts = customId.split('_');
        const messageId = parts[2];
        const optionIndex = parseInt(parts[3]);
        
        const poll = await Poll.getByMessage(interaction.guild.id, interaction.message.id);
        
        if (!poll) {
            return await interaction.reply({
                embeds: [await errorEmbed('Enquete não encontrada.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        if (poll.ended) {
            return await interaction.reply({
                embeds: [await errorEmbed('Esta enquete já foi finalizada.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        await Poll.addVote(interaction.guild.id, interaction.message.id, interaction.user.id, optionIndex);

        
        const updatedPoll = await Poll.getByMessage(interaction.guild.id, interaction.message.id);
        const votes = updatedPoll.votes || {};
        const options = updatedPoll.options || [];
        const voteCounts = new Array(options.length).fill(0);

        for (const userId in votes) {
            const idx = votes[userId];
            if (idx >= 0 && idx < options.length) {
                voteCounts[idx]++;
            }
        }

        const { createEmbed } = require('../utils/embeds');
        const { getGuildConfig } = require('../utils/getConfig');
        const guildConfig = await getGuildConfig(interaction.guild.id);

        const embed = await createEmbed({
            title: '📊 Enquete',
            description: poll.question,
            color: guildConfig?.colors?.primary || '#3498db',
            fields: options.map((opt, index) => ({
                name: `Opção ${index + 1} - ${voteCounts[index]} voto(s)`,
                value: opt,
                inline: false
            })),
            footer: poll.ends_at ? { text: `Termina em: ${new Date(poll.ends_at).toLocaleString('pt-BR')}` } : undefined
        }, interaction.guild.id);

        await interaction.message.edit({ embeds: [embed] }).catch(() => {});

        await interaction.reply({
            embeds: [await successEmbed('Voto registrado!', interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
    }
}

module.exports = { handlePollButton };

