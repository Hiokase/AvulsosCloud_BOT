const { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('createserver')
        .setDescription('Inicia o processo de criação de um novo servidor')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
    async execute(interaction) {
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const embed = await createEmbed({
            title: 'Criação de Servidor',
            description: 'Clique no botão abaixo para iniciar a criação de um novo servidor.',
            color: guildConfig.colors.info
        }, interaction.guild.id);

        const button = new ButtonBuilder()
            .setCustomId('start_server_creation')
            .setLabel('Criar Servidor')
            .setStyle(ButtonStyle.Primary);

        const row = new ActionRowBuilder().addComponents(button);

        await interaction.reply({ embeds: [embed], components: [row], flags: MessageFlags.Ephemeral });
    }
};

