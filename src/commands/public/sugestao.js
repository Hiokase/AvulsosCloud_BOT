const { SlashCommandBuilder, MessageFlags, ButtonBuilder, ButtonStyle, ActionRowBuilder } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');
const Suggestion = require('../../database/models/Suggestion');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: false,
    public: true,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('sugestao')
        .setDescription('Envia uma sugestão para o servidor')
        .addStringOption(option =>
            option.setName('texto')
                .setDescription('Sua sugestão')
                .setRequired(true)
                .setMaxLength(1000)),
    async execute(interaction) {
        const text = interaction.options.getString('texto');
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const channels = guildConfig?.channels || {};
        const suggestionsChannelId = channels.suggestions;

        if (!suggestionsChannelId) {
            return await interaction.reply({
                embeds: [await createEmbed({
                    title: 'Erro',
                    description: 'Canal de sugestões não configurado. Use `/configurar` para configurar.',
                    color: guildConfig?.colors?.error || '#eb344c'
                }, interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        try {
            const channel = interaction.guild.channels.cache.get(suggestionsChannelId);
            if (!channel) {
                return await interaction.reply({
                    embeds: [await createEmbed({
                        title: 'Erro',
                        description: 'Canal de sugestões não encontrado.',
                        color: guildConfig?.colors?.error || '#eb344c'
                    }, interaction.guild.id)],
                    flags: MessageFlags.Ephemeral
                });
            }

            const embed = await createEmbed({
                title: '💡 Nova Sugestão',
                description: text,
                color: guildConfig?.colors?.primary || '#3498db',
                author: { name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL() },
                footer: { text: 'Use as reações para votar!' }
            }, interaction.guild.id);

            const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId(`suggestion_approve_${interaction.id}`)
                        .setLabel('✅ Aprovar')
                        .setStyle(ButtonStyle.Success),
                    new ButtonBuilder()
                        .setCustomId(`suggestion_deny_${interaction.id}`)
                        .setLabel('❌ Rejeitar')
                        .setStyle(ButtonStyle.Danger)
                );

            const message = await channel.send({ embeds: [embed], components: [row] });
            await message.react('👍');
            await message.react('👎');

            await Suggestion.create(
                interaction.guild.id,
                interaction.user.id,
                message.id,
                channel.id,
                text
            );

            await interaction.reply({
                content: '✅ Sua sugestão foi enviada!',
                flags: MessageFlags.Ephemeral
            });
        } catch (error) {
            await interaction.reply({
                embeds: [await createEmbed({
                    title: 'Erro',
                    description: 'Erro ao enviar sugestão.',
                    color: guildConfig?.colors?.error || '#eb344c'
                }, interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }
    }
};

