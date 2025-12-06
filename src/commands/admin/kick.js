const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const AdvancedLog = require('../../database/models/AdvancedLog');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('kick')
        .setDescription('Expulsa um membro do servidor')
        .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
        .addUserOption(option =>
            option.setName('membro')
                .setDescription('Membro a ser expulso')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('motivo')
                .setDescription('Motivo da expulsão')
                .setRequired(false)),
    async execute(interaction) {
        const member = interaction.options.getUser('membro');
        const reason = interaction.options.getString('motivo') || 'Sem motivo especificado';

        try {
            const targetMember = await interaction.guild.members.fetch(member.id);
            await targetMember.kick(reason);

            
            await AdvancedLog.create(
                interaction.guild.id,
                'member_kick',
                interaction.user.id,
                member.id,
                null,
                { reason }
            );

            const embed = await successEmbed(
                `✅ ${member.tag} foi expulso do servidor!\n**Motivo:** ${reason}`,
                interaction.guild.id
            );

            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        } catch (error) {
            const embed = await errorEmbed('Erro ao expulsar membro.', interaction.guild.id);
            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }
    }
};

