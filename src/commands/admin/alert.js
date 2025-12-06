const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('alert')
        .setDescription('Envia um aviso em formato de embed e menciona todos do servidor')
        .addStringOption(option =>
            option.setName('mensagem')
                .setDescription('Mensagem do aviso')
                .setRequired(true)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
    async execute(interaction) {
        const avisoMensagem = interaction.options.getString('mensagem');
        const dataHoraAtual = new Date().toLocaleString();
        const guildConfig = await getGuildConfig(interaction.guild.id);

        const avisoEmbed = await createEmbed({
            title: '🚨 **AVISO IMPORTANTE** 🚨',
            description: `**${avisoMensagem}**`,
            color: guildConfig.colors.primary,
            author: {
                name: interaction.user.tag,
                iconURL: interaction.user.displayAvatarURL({ dynamic: true })
            },
            footer: {
                text: `Enviado em: ${dataHoraAtual} • ${guildConfig.footer.text}`,
                iconURL: guildConfig.footer.iconURL
            }
        }, interaction.guild.id);

        try {
            await interaction.reply({ content: '@everyone', embeds: [avisoEmbed] });
        } catch (error) {
            console.error('Erro ao enviar aviso:', error);
            await interaction.reply({ content: '❌ Ocorreu um erro ao enviar o aviso.', flags: MessageFlags.Ephemeral });
        }
    }
};

