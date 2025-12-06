const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags, ButtonBuilder, ButtonStyle, ActionRowBuilder } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');
const Giveaway = require('../../database/models/Giveaway');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('giveaway')
        .setDescription('Cria um sorteio')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addStringOption(option =>
            option.setName('premio')
                .setDescription('Prêmio do sorteio')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('duracao')
                .setDescription('Duração (ex: 1h, 1d, 1w)')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('vencedores')
                .setDescription('Número de vencedores')
                .setRequired(false)
                .setMinValue(1)
                .setMaxValue(10)),
    async execute(interaction) {
        const prize = interaction.options.getString('premio');
        const winners = interaction.options.getInteger('vencedores') || 1;
        const duration = interaction.options.getString('duracao');
        const guildConfig = await getGuildConfig(interaction.guild.id);

        try {
            
            const durationMatch = duration.match(/(\d+)([mhdw])/);
            if (!durationMatch) {
                return await interaction.reply({
                    embeds: [await createEmbed({
                        title: 'Erro',
                        description: 'Formato de duração inválido. Use: 10m, 1h, 1d, 1w',
                        color: guildConfig?.colors?.error || '#eb344c'
                    }, interaction.guild.id)],
                    flags: MessageFlags.Ephemeral
                });
            }

            const amount = parseInt(durationMatch[1]);
            const unit = durationMatch[2];
            const endsAt = new Date();
            
            if (unit === 'm') endsAt.setMinutes(endsAt.getMinutes() + amount);
            else if (unit === 'h') endsAt.setHours(endsAt.getHours() + amount);
            else if (unit === 'd') endsAt.setDate(endsAt.getDate() + amount);
            else if (unit === 'w') endsAt.setDate(endsAt.getDate() + (amount * 7));

            const embed = await createEmbed({
                title: '🎉 Sorteio!',
                description: `**Prêmio:** ${prize}\n**Vencedores:** ${winners}\n**Termina em:** <t:${Math.floor(endsAt.getTime() / 1000)}:R>`,
                color: guildConfig?.colors?.success || '#34eb95',
                footer: { text: 'Clique no botão abaixo para participar!' }
            }, interaction.guild.id);

            const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId(`giveaway_join_${interaction.id}`)
                        .setLabel('🎉 Participar')
                        .setStyle(ButtonStyle.Success)
                );

            const message = await interaction.channel.send({ embeds: [embed], components: [row] });

            await Giveaway.create(
                interaction.guild.id,
                interaction.channel.id,
                message.id,
                prize,
                winners,
                endsAt,
                {},
                interaction.user.id
            );

            await interaction.reply({
                content: '✅ Sorteio criado com sucesso!',
                flags: MessageFlags.Ephemeral
            });
        } catch (error) {
            await interaction.reply({
                embeds: [await createEmbed({
                    title: 'Erro',
                    description: 'Erro ao criar sorteio.',
                    color: guildConfig?.colors?.error || '#eb344c'
                }, interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }
    }
};

