const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const Mute = require('../../database/models/Mute');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('mute')
        .setDescription('Silencia um membro do servidor')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption(option =>
            option.setName('membro')
                .setDescription('Membro a ser silenciado')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('tempo')
                .setDescription('Tempo do mute (ex: 10m, 1h, 1d)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('motivo')
                .setDescription('Motivo do mute')
                .setRequired(false)),
    async execute(interaction) {
        const member = interaction.options.getUser('membro');
        const timeStr = interaction.options.getString('tempo');
        const reason = interaction.options.getString('motivo') || 'Sem motivo especificado';
        const guildConfig = await getGuildConfig(interaction.guild.id);

        try {
            const targetMember = await interaction.guild.members.fetch(member.id).catch(() => null);
            if (!targetMember) {
                return await interaction.reply({
                    embeds: [await errorEmbed('Membro não encontrado no servidor.', interaction.guild.id)],
                    flags: MessageFlags.Ephemeral
                });
            }

            let expiresAt = null;
            if (timeStr) {
                const timeMatch = timeStr.match(/(\d+)([mhd])/);
                if (timeMatch) {
                    const amount = parseInt(timeMatch[1]);
                    const unit = timeMatch[2];
                    const now = new Date();
                    if (unit === 'm') {
                        now.setMinutes(now.getMinutes() + amount);
                    } else if (unit === 'h') {
                        now.setHours(now.getHours() + amount);
                    } else if (unit === 'd') {
                        now.setDate(now.getDate() + amount);
                    }
                    expiresAt = now;
                }
            }

            await Mute.create(interaction.guild.id, member.id, interaction.user.id, reason, expiresAt);

            
            const moderationConfig = guildConfig?.moderation || {};
            const muteRoleId = moderationConfig.muteRoleId;
            
            if (muteRoleId) {
                const muteRole = interaction.guild.roles.cache.get(muteRoleId);
                if (muteRole) {
                    await targetMember.roles.add(muteRole, reason);
                }
            }

            const timeText = expiresAt ? ` até ${new Date(expiresAt).toLocaleString('pt-BR')}` : ' permanentemente';
            const embed = await successEmbed(
                `✅ ${member.tag} foi silenciado${timeText}!\n**Motivo:** ${reason}`,
                interaction.guild.id
            );

            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        } catch (error) {
            const embed = await errorEmbed('Erro ao silenciar membro.', interaction.guild.id);
            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }
    }
};

