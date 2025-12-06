const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');
const Warn = require('../../database/models/Warn');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('warns')
        .setDescription('Lista as advertências de um membro')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption(option =>
            option.setName('membro')
                .setDescription('Membro para ver advertências')
                .setRequired(true)),
    async execute(interaction) {
        const member = interaction.options.getUser('membro');
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const warns = await Warn.getByUser(interaction.guild.id, member.id);

        if (warns.length === 0) {
            const embed = await createEmbed({
                title: `Advertências de ${member.tag}`,
                description: 'Este membro não possui advertências.',
                color: guildConfig?.colors?.success || '#34eb95'
            }, interaction.guild.id);
            return await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }

        const warnsList = warns.slice(0, 10).map((warn, index) => {
            const date = new Date(warn.created_at).toLocaleDateString('pt-BR');
            return `**${index + 1}.** ${warn.reason} - ${date}`;
        }).join('\n');

        const embed = await createEmbed({
            title: `Advertências de ${member.tag}`,
            description: warnsList,
            color: guildConfig?.colors?.primary || '#3498db',
            footer: { text: `Total: ${warns.length} advertência(s)` }
        }, interaction.guild.id);

        await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }
};

