const { MessageFlags } = require('discord.js');
const Suggestion = require('../database/models/Suggestion');
const { successEmbed, errorEmbed } = require('../utils/embeds');

async function handleSuggestionButton(interaction, client) {
    const customId = interaction.customId;
    
    if (customId.startsWith('suggestion_approve_') || customId.startsWith('suggestion_deny_')) {
        
        if (!interaction.member.permissions.has('ManageMessages')) {
            return await interaction.reply({
                embeds: [await errorEmbed('Você não tem permissão para aprovar/rejeitar sugestões.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        const messageId = interaction.message.id;
        const suggestion = await Suggestion.getByMessage(interaction.guild.id, messageId);
        
        if (!suggestion) {
            return await interaction.reply({
                embeds: [await errorEmbed('Sugestão não encontrada.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        const status = customId.includes('approve') ? 'approved' : 'denied';
        await Suggestion.updateStatus(interaction.guild.id, messageId, status);

        const { createEmbed } = require('../utils/embeds');
        const { getGuildConfig } = require('../utils/getConfig');
        const guildConfig = await getGuildConfig(interaction.guild.id);

        const embed = await createEmbed({
            title: status === 'approved' ? '✅ Sugestão Aprovada' : '❌ Sugestão Rejeitada',
            description: suggestion.content,
            color: status === 'approved' 
                ? (guildConfig?.colors?.success || '#34eb95')
                : (guildConfig?.colors?.error || '#eb344c'),
            author: { name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL() }
        }, interaction.guild.id);

        await interaction.message.edit({ embeds: [embed], components: [] }).catch(() => {});

        await interaction.reply({
            embeds: [await successEmbed(
                `Sugestão ${status === 'approved' ? 'aprovada' : 'rejeitada'} com sucesso!`,
                interaction.guild.id
            )],
            flags: MessageFlags.Ephemeral
        });
    }
}

module.exports = { handleSuggestionButton };

