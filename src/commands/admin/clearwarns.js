const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const Warn = require('../../database/models/Warn');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('clearwarns')
        .setDescription('Limpa todas as advertências de um membro')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption(option =>
            option.setName('membro')
                .setDescription('Membro para limpar advertências')
                .setRequired(true)),
    async execute(interaction) {
        const member = interaction.options.getUser('membro');

        try {
            await Warn.clearAll(interaction.guild.id, member.id);
            const embed = await successEmbed(
                `✅ Todas as advertências de ${member.tag} foram removidas.`,
                interaction.guild.id
            );
            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        } catch (error) {
            const embed = await errorEmbed('Erro ao limpar advertências.', interaction.guild.id);
            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }
    }
};

