const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const Mute = require('../../database/models/Mute');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('unmute')
        .setDescription('Remove o mute de um membro')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption(option =>
            option.setName('membro')
                .setDescription('Membro para remover mute')
                .setRequired(true)),
    async execute(interaction) {
        const member = interaction.options.getUser('membro');
        const guildConfig = await getGuildConfig(interaction.guild.id);

        try {
            const targetMember = await interaction.guild.members.fetch(member.id).catch(() => null);
            if (!targetMember) {
                return await interaction.reply({
                    embeds: [await errorEmbed('Membro não encontrado no servidor.', interaction.guild.id)],
                    flags: MessageFlags.Ephemeral
                });
            }

            await Mute.remove(interaction.guild.id, member.id);

            
            const moderationConfig = guildConfig?.moderation || {};
            const muteRoleId = moderationConfig.muteRoleId;
            
            if (muteRoleId) {
                const muteRole = interaction.guild.roles.cache.get(muteRoleId);
                if (muteRole && targetMember.roles.cache.has(muteRoleId)) {
                    await targetMember.roles.remove(muteRole, 'Unmute');
                }
            }

            const embed = await successEmbed(
                `✅ O mute de ${member.tag} foi removido.`,
                interaction.guild.id
            );

            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        } catch (error) {
            const embed = await errorEmbed('Erro ao remover mute.', interaction.guild.id);
            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }
    }
};

