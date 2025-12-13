const { EmbedBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, MessageFlags } = require('discord.js');
const { createEmbed } = require('../utils/embeds');
const { getGuildConfig } = require('../utils/getConfig');
const Avaliacao = require('../database/models/Avaliacao');

const loadAvaliacoes = async (client) => {
    try {
        const userIds = await Avaliacao.getAll();
        client.avaliacoes = new Set(userIds);
        console.log(`✅ Carregadas ${client.avaliacoes.size} avaliações do banco de dados`);
    } catch (error) {
        // Se o erro for de conexão, apenas loga e continua sem quebrar o bot
        if (error.code === 'ECONNREFUSED' || error.message?.includes('ECONNREFUSED')) {
            console.warn('⚠️ Banco de dados não disponível. Avaliações não foram carregadas. O bot continuará funcionando.');
        } else {
            console.error('Erro ao carregar avaliações do banco:', error.message);
        }
        client.avaliacoes = new Set();
    }
};

const handleButtonInteraction = async (interaction, client) => {
    try {
        if (interaction.customId === 'iniciarAvaliacao') {
            const hasAvaliacao = await Avaliacao.exists(interaction.user.id);
            if (hasAvaliacao) {
                return await interaction.reply({ 
                    content: 'Você já enviou uma avaliação e não pode enviar outra.', 
                    flags: MessageFlags.Ephemeral 
                }).catch(() => {});
            }

            const modal = new ModalBuilder()
                .setCustomId('avaliacaoModal')
                .setTitle('Avaliação')
                .addComponents(
                    new ActionRowBuilder().addComponents(
                        new TextInputBuilder()
                            .setCustomId('descricaoAvaliacao')
                            .setLabel('Descrição da Avaliação')
                            .setStyle(TextInputStyle.Paragraph)
                            .setRequired(true)
                    ),
                    new ActionRowBuilder().addComponents(
                        new TextInputBuilder()
                            .setCustomId('notaAvaliacao')
                            .setLabel('Nota da Avaliação (1 a 5)')
                            .setStyle(TextInputStyle.Short)
                            .setRequired(true)
                            .setPlaceholder('1 a 5')
                            .setMinLength(1)
                            .setMaxLength(1)
                    )
                );

            await interaction.showModal(modal).catch(() => {});
        }
    } catch (error) {
        if (error.code === 10062 || error.message.includes('Unknown interaction')) {
            return;
        }
        console.error('Erro em handleButtonInteraction (avaliacao):', error);
    }
};

const handleModalSubmitInteraction = async (interaction, client) => {
    try {
        if (interaction.customId === 'avaliacaoModal') {
            const descricaoAvaliacao = interaction.fields.getTextInputValue('descricaoAvaliacao');
            const notaAvaliacao = parseInt(interaction.fields.getTextInputValue('notaAvaliacao'), 10);

            if (isNaN(notaAvaliacao) || notaAvaliacao < 1 || notaAvaliacao > 5) {
                return await interaction.reply({ 
                    content: 'Por favor, forneça uma nota válida de 1 a 5.', 
                    flags: MessageFlags.Ephemeral 
                }).catch(() => {});
            }

            const estrelas = '⭐'.repeat(notaAvaliacao);
            const dataAvaliacao = new Date().toLocaleDateString();
            const nomeAutor = interaction.user.tag;
            const guildConfig = await getGuildConfig(interaction.guild.id);

            const embedAvaliacao = await createEmbed({
                color: guildConfig.colors.warning,
                fields: [
                    { name: 'Avaliado por', value: nomeAutor, inline: false },
                    { name: 'Descrição', value: `\`\`\`${descricaoAvaliacao}\`\`\``, inline: false },
                    { name: 'Nota', value: estrelas, inline: true },
                    { name: 'Data da Avaliação', value: dataAvaliacao, inline: true }
                ],
                footer: {
                    text: 'Obrigado pela sua avaliação! • ' + guildConfig.footer.text,
                    iconURL: guildConfig.footer.iconURL
                }
            }, interaction.guild.id);

            const canalSelecionado = interaction.guild.channels.cache.get(guildConfig.channels.avaliacoes);
            if (canalSelecionado) {
                await canalSelecionado.send({ embeds: [embedAvaliacao] }).catch(() => {});
            }

            await Avaliacao.create(interaction.user.id);
            client.avaliacoes.add(interaction.user.id);

            await interaction.reply({ 
                content: 'Avaliação enviada com sucesso!', 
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
        console.error('Erro em handleModalSubmitInteraction (avaliacao):', error);
        if (!interaction.replied && !interaction.deferred) {
            await interaction.reply({ 
                content: 'Ocorreu um erro ao processar sua avaliação. Tente novamente mais tarde.', 
                flags: MessageFlags.Ephemeral 
            }).catch(() => {});
        }
    }
};

module.exports = { loadAvaliacoes, handleButtonInteraction, handleModalSubmitInteraction };

