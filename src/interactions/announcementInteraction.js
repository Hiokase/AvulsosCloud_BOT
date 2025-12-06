const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, MessageFlags } = require('discord.js');
const { createEmbed } = require('../utils/embeds');
const { getGuildConfig } = require('../utils/getConfig');

async function handleAnnouncementInteraction(interaction, client) {
    try {
        if (interaction.isButton() && interaction.customId === 'criar-anuncio') {
            const modal = new ModalBuilder()
                .setCustomId('criar-anuncio-modal')
                .setTitle('Criar Anúncio')
                .addComponents(
                    new ActionRowBuilder().addComponents(
                        new TextInputBuilder()
                            .setCustomId('titulo')
                            .setLabel('Título do Anúncio')
                            .setStyle(TextInputStyle.Short)
                            .setRequired(true)
                            .setPlaceholder('Insira o título do anúncio')
                    ),
                    new ActionRowBuilder().addComponents(
                        new TextInputBuilder()
                            .setCustomId('descricao')
                            .setLabel('Descrição do Anúncio')
                            .setStyle(TextInputStyle.Paragraph)
                            .setRequired(true)
                            .setPlaceholder('Insira a descrição do anúncio')
                    ),
                    new ActionRowBuilder().addComponents(
                        new TextInputBuilder()
                            .setCustomId('link')
                            .setLabel('Link do Anúncio (opcional)')
                            .setStyle(TextInputStyle.Short)
                            .setRequired(false)
                            .setPlaceholder('Insira o link do anúncio (opcional)')
                    ),
                    new ActionRowBuilder().addComponents(
                        new TextInputBuilder()
                            .setCustomId('canal')
                            .setLabel('Canal para enviar o Anúncio (opcional)')
                            .setStyle(TextInputStyle.Short)
                            .setRequired(false)
                            .setPlaceholder('Insira o canal para enviar o anúncio (opcional)')
                    )
                );

            await interaction.showModal(modal).catch(() => {});
        } else if (interaction.isModalSubmit() && interaction.customId === 'criar-anuncio-modal') {
            const titulo = interaction.fields.getTextInputValue('titulo');
            const descricao = interaction.fields.getTextInputValue('descricao');
            const link = interaction.fields.getTextInputValue('link');
            const canal = interaction.fields.getTextInputValue('canal');

            const fields = [
                { name: 'Enviado por', value: interaction.user.tag }
            ];

            if (link) {
                fields.push({ name: 'Link', value: link });
            }

            const guildConfig = await getGuildConfig(interaction.guild.id);
            const avisoEmbed = await createEmbed({
                title: titulo,
                description: descricao,
                color: guildConfig.colors.primary,
                fields: fields
            }, interaction.guild.id);

            if (canal) {
                const channel = interaction.guild.channels.cache.find((ch) => ch.id === canal.replace(/^#/, ''));
                if (channel) {
                    await channel.send({ embeds: [avisoEmbed] }).catch(() => {});
                } else {
                    return await interaction.reply({ 
                        content: 'Canal não encontrado.', 
                        flags: MessageFlags.Ephemeral 
                    }).catch(() => {});
                }
            } else {
                await interaction.channel.send({ embeds: [avisoEmbed] }).catch(() => {});
            }

            await interaction.reply({ 
                content: 'Anúncio criado com sucesso!', 
                flags: MessageFlags.Ephemeral 
            }).catch(() => {});
        }
    } catch (error) {
        if (error.code === 10062 || 
            error.message.includes('Unknown interaction') ||
            error.message.includes('already been acknowledged') ||
            error.message.includes('already acknowledged')) {
            return;
        }
        console.error('Erro em handleAnnouncementInteraction:', error);
        if (!interaction.replied && !interaction.deferred) {
            await interaction.reply({ 
                content: 'Ocorreu um erro ao processar o anúncio. Tente novamente mais tarde.', 
                flags: MessageFlags.Ephemeral 
            }).catch(() => {});
        }
    }
}

module.exports = { handleAnnouncementInteraction };

