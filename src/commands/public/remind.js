const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const Reminder = require('../../database/models/Reminder');

module.exports = {
    admin: false,
    public: true,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('remind')
        .setDescription('Cria um lembrete')
        .addStringOption(option =>
            option.setName('tempo')
                .setDescription('Quando lembrar (ex: 10m, 1h, 1d, 2024-12-25 15:00)')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('mensagem')
                .setDescription('Mensagem do lembrete')
                .setRequired(true)
                .setMaxLength(500)),
    async execute(interaction) {
        const timeStr = interaction.options.getString('tempo');
        const message = interaction.options.getString('mensagem');

        try {
            let remindAt = null;

            
            if (timeStr.includes('-') || timeStr.includes(':')) {
                remindAt = new Date(timeStr);
                if (isNaN(remindAt.getTime())) {
                    throw new Error('Data inválida');
                }
            } else {
                
                const timeMatch = timeStr.match(/(\d+)([mhdw])/);
                if (!timeMatch) {
                    throw new Error('Formato inválido');
                }

                const amount = parseInt(timeMatch[1]);
                const unit = timeMatch[2];
                remindAt = new Date();

                if (unit === 'm') remindAt.setMinutes(remindAt.getMinutes() + amount);
                else if (unit === 'h') remindAt.setHours(remindAt.getHours() + amount);
                else if (unit === 'd') remindAt.setDate(remindAt.getDate() + amount);
                else if (unit === 'w') remindAt.setDate(remindAt.getDate() + (amount * 7));
            }

            if (remindAt <= new Date()) {
                return await interaction.reply({
                    embeds: [await errorEmbed('A data/hora do lembrete deve ser no futuro.', interaction.guild.id)],
                    flags: MessageFlags.Ephemeral
                });
            }

            await Reminder.create(
                interaction.guild.id,
                interaction.user.id,
                interaction.channel.id,
                message,
                remindAt
            );

            const embed = await successEmbed(
                `✅ Lembrete criado! Você será lembrado em <t:${Math.floor(remindAt.getTime() / 1000)}:R>`,
                interaction.guild.id
            );

            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        } catch (error) {
            const embed = await errorEmbed(
                'Formato de tempo inválido. Use: 10m, 1h, 1d, 1w ou uma data/hora.',
                interaction.guild.id
            );
            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }
    }
};

