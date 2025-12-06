const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const config = require('../../config/config');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('clear')
        .setDescription('Limpa uma quantidade específica de mensagens')
        .addIntegerOption(option =>
            option.setName('quantidade')
                .setDescription('Número de mensagens para apagar (1-100)')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(100)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
    async execute(interaction) {
        const amount = interaction.options.getInteger('quantidade');

        try {
            const messages = await interaction.channel.messages.fetch({ limit: amount });
            const now = Date.now();
            const fourteenDaysAgo = now - (14 * 24 * 60 * 60 * 1000);

            const messagesToDelete = Array.from(messages.values()).filter(msg => {
                if (msg.pinned) return false;
                const messageAge = msg.createdTimestamp;
                return messageAge > fourteenDaysAgo;
            });

            const oldMessagesCount = Array.from(messages.values()).filter(msg => {
                if (msg.pinned) return false;
                const messageAge = msg.createdTimestamp;
                return messageAge <= fourteenDaysAgo;
            }).length;

            if (messagesToDelete.length === 0) {
                return interaction.reply({ 
                    embeds: [await errorEmbed('Não há mensagens recentes para apagar. O Discord só permite apagar mensagens com menos de 14 dias.', interaction.guild.id)], 
                    flags: MessageFlags.Ephemeral 
                });
            }

            await interaction.channel.bulkDelete(messagesToDelete);

            let successText = `Foram apagadas \`${messagesToDelete.length}\` mensagens`;
            if (oldMessagesCount > 0) {
                successText += `\n⚠️ \`${oldMessagesCount}\` mensagens antigas (mais de 14 dias) não puderam ser apagadas.`;
            }

            await interaction.reply({ embeds: [await successEmbed(successText, interaction.guild.id)], flags: MessageFlags.Ephemeral });
        } catch (error) {
            console.error(`Erro ao excluir mensagens: ${error}`);
            await interaction.reply({ 
                embeds: [await errorEmbed('Erro ao excluir mensagens. Tente novamente mais tarde.', interaction.guild.id)], 
                flags: MessageFlags.Ephemeral 
            });
        }
    }
};
