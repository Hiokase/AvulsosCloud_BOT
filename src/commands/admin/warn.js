const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { createEmbed, successEmbed, errorEmbed } = require('../../utils/embeds');
const Warn = require('../../database/models/Warn');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('warn')
        .setDescription('Adverte um membro do servidor')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption(option =>
            option.setName('membro')
                .setDescription('Membro a ser advertido')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('motivo')
                .setDescription('Motivo da advertência')
                .setRequired(false)),
    async execute(interaction) {
        const member = interaction.options.getUser('membro');
        const reason = interaction.options.getString('motivo') || 'Sem motivo especificado';
        const guildConfig = await getGuildConfig(interaction.guild.id);

        try {
            await Warn.create(interaction.guild.id, member.id, interaction.user.id, reason);
            const warnCount = await Warn.countByUser(interaction.guild.id, member.id);

            const embed = await successEmbed(
                `✅ ${member.tag} foi advertido!\n**Motivo:** ${reason}\n**Total de advertências:** ${warnCount}`,
                interaction.guild.id
            );

            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });

            
            const moderationConfig = guildConfig?.moderation || {};
            const maxWarns = moderationConfig.maxWarns || 0;
            const autoAction = moderationConfig.autoAction || 'none';

            if (maxWarns > 0 && warnCount >= maxWarns && autoAction !== 'none') {
                const targetMember = await interaction.guild.members.fetch(member.id).catch(() => null);
                if (targetMember) {
                    if (autoAction === 'kick') {
                        await targetMember.kick(`Auto-kick: ${warnCount} advertências`);
                    } else if (autoAction === 'ban') {
                        await targetMember.ban({ reason: `Auto-ban: ${warnCount} advertências` });
                    }
                }
            }
        } catch (error) {
            const embed = await errorEmbed('Erro ao advertir membro.', interaction.guild.id);
            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }
    }
};

