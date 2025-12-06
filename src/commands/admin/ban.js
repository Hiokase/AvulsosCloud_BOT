const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const AdvancedLog = require('../../database/models/AdvancedLog');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('ban')
        .setDescription('Bane um membro do servidor')
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
        .addUserOption(option =>
            option.setName('membro')
                .setDescription('Membro a ser banido')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('motivo')
                .setDescription('Motivo do banimento')
                .setRequired(false))
        .addIntegerOption(option =>
            option.setName('dias')
                .setDescription('Dias de mensagens para deletar (0-7)')
                .setRequired(false)
                .setMinValue(0)
                .setMaxValue(7)),
    async execute(interaction) {
        const member = interaction.options.getUser('membro');
        const reason = interaction.options.getString('motivo') || 'Sem motivo especificado';
        const deleteDays = interaction.options.getInteger('dias') || 0;

        try {
            const targetMember = await interaction.guild.members.fetch(member.id).catch(() => null);
            
            if (targetMember) {
                await targetMember.ban({ reason, deleteMessageDays: deleteDays });
            } else {
                await interaction.guild.members.ban(member.id, { reason, deleteMessageDays: deleteDays });
            }

            
            await AdvancedLog.create(
                interaction.guild.id,
                'member_ban',
                interaction.user.id,
                member.id,
                null,
                { reason, deleteDays }
            );

            const embed = await successEmbed(
                `✅ ${member.tag} foi banido do servidor!\n**Motivo:** ${reason}`,
                interaction.guild.id
            );

            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        } catch (error) {
            const embed = await errorEmbed('Erro ao banir membro.', interaction.guild.id);
            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }
    }
};

