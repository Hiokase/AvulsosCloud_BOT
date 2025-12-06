const { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');
const GuildConfig = require('../../database/models/GuildConfig');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('configurar')
        .setDescription('Configura todos os sistemas do bot pelo Discord')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
    async execute(interaction, client) {
        const { getGuildConfig } = require('../../utils/getConfig');
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const embed = await createEmbed({
            title: '⚙️ Painel de Configuração',
            description: 'Selecione o sistema que deseja configurar:',
            color: guildConfig.colors.primary || '#3498db',
            fields: [
                {
                    name: '📋 Sistemas Disponíveis',
                    value: 'Use os botões abaixo para configurar cada sistema.',
                    inline: false
                }
            ]
        }, interaction.guild.id);

        const row1 = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('config_tickets')
                    .setLabel('🎫 Tickets')
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId('config_registro')
                    .setLabel('🔒 Registro')
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId('config_avaliacoes')
                    .setLabel('⭐ Avaliações')
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId('config_ofertas')
                    .setLabel('🎁 Ofertas')
                    .setStyle(ButtonStyle.Primary)
            );

        const row2 = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('config_logs')
                    .setLabel('📝 Logs')
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId('config_cargos')
                    .setLabel('👥 Cargos')
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId('config_cores')
                    .setLabel('🎨 Cores')
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId('config_rodape')
                    .setLabel('📄 Rodapé')
                    .setStyle(ButtonStyle.Primary)
            );

        const row3 = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('config_api')
                    .setLabel('🔧 API')
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId('config_presence')
                    .setLabel('🎮 Rich Presence')
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId('config_page_2')
                    .setLabel('➡️ Próxima Página')
                    .setStyle(ButtonStyle.Secondary)
            );

        await interaction.reply({ 
            embeds: [embed], 
            components: [row1, row2, row3],
            flags: MessageFlags.Ephemeral
        });
    }
};

