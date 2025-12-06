const { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('assessment')
        .setDescription('Cria a mensagem de avaliação')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
    async execute(interaction) {
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const avaliacaoEmbed = await createEmbed({
            title: 'Iniciar Avaliação',
            description: 'Clique no botão abaixo para iniciar o processo de avaliação.',
            color: guildConfig.colors.warning,
            thumbnail: 'https://i.imgur.com/aLpSlgp.png',
            fields: [{
                name: 'Instruções',
                value: 'Por favor, siga as instruções cuidadosamente para completar sua avaliação.'
            }]
        }, interaction.guild.id);

        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('iniciarAvaliacao')
                    .setLabel('Avaliar')
                    .setStyle(ButtonStyle.Secondary)
                    .setEmoji('📝')
            );

        await interaction.reply({ embeds: [avaliacaoEmbed], components: [row] });
    }
};

