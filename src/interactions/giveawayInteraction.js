const { MessageFlags } = require('discord.js');
const Giveaway = require('../database/models/Giveaway');
const { successEmbed, errorEmbed } = require('../utils/embeds');

async function handleGiveawayButton(interaction, client) {
    const customId = interaction.customId;
    
    if (customId.startsWith('giveaway_join_')) {
        const messageId = interaction.message.id;
        const giveaway = await Giveaway.getByMessage(interaction.guild.id, messageId);
        
        if (!giveaway) {
            return await interaction.reply({
                embeds: [await errorEmbed('Sorteio não encontrado.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        if (giveaway.ended) {
            return await interaction.reply({
                embeds: [await errorEmbed('Este sorteio já foi finalizado.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        if (new Date(giveaway.ends_at) <= new Date()) {
            return await interaction.reply({
                embeds: [await errorEmbed('Este sorteio já expirou.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        const participants = giveaway.participants || [];
        
        if (participants.includes(interaction.user.id)) {
            await Giveaway.removeParticipant(interaction.guild.id, messageId, interaction.user.id);
            return await interaction.reply({
                embeds: [await successEmbed('Você saiu do sorteio.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        } else {
            await Giveaway.addParticipant(interaction.guild.id, messageId, interaction.user.id);
            return await interaction.reply({
                embeds: [await successEmbed('Você entrou no sorteio!', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }
    }
}

module.exports = { handleGiveawayButton };

