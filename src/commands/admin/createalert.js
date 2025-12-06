const { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('createalert')
        .setDescription('Cria um anúncio em formato de embed')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
    async execute(interaction, client) {
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const embed = await createEmbed({
            title: 'Criar Anúncio',
            description: 'Clique no botão abaixo para criar um anúncio.',
            color: guildConfig.colors.primary
        }, interaction.guild.id);

        const button = new ButtonBuilder()
            .setLabel('Criar Anúncio')
            .setStyle(ButtonStyle.Primary)
            .setCustomId('criar-anuncio');

        const row = new ActionRowBuilder().addComponents(button);

        await interaction.reply({ embeds: [embed], components: [row] });
    }
};

