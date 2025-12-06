const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const UserEconomy = require('../../database/models/UserEconomy');

module.exports = {
    admin: false,
    public: true,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('transfer')
        .setDescription('Transfere moedas para outro membro')
        .addUserOption(option =>
            option.setName('membro')
                .setDescription('Membro para transferir')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('quantidade')
                .setDescription('Quantidade de moedas')
                .setRequired(true)
                .setMinValue(1)),
    async execute(interaction) {
        const member = interaction.options.getUser('membro');
        const amount = interaction.options.getInteger('quantidade');

        if (member.id === interaction.user.id) {
            return await interaction.reply({
                embeds: [await errorEmbed('Você não pode transferir moedas para si mesmo.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        try {
            await UserEconomy.transfer(
                interaction.guild.id,
                interaction.user.id,
                interaction.guild.id,
                member.id,
                amount
            );

            const embed = await successEmbed(
                `✅ Você transferiu ${amount} moedas para ${member.tag}!`,
                interaction.guild.id
            );

            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        } catch (error) {
            const embed = await errorEmbed(
                error.message || 'Erro ao transferir moedas.',
                interaction.guild.id
            );
            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }
    }
};

