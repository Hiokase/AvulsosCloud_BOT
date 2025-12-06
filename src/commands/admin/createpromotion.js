const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { createEmbed, successEmbed, errorEmbed } = require('../../utils/embeds');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('createpromotion')
        .setDescription('Cria uma nova oferta/promoção')
        .addStringOption(option =>
            option.setName('descricao')
                .setDescription('Descrição da oferta')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('link')
                .setDescription('Link do site da oferta')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('preco')
                .setDescription('Preço da oferta')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('validade')
                .setDescription('Data de validade (DD/MM/YYYY HH:MM)')
                .setRequired(true)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
    async execute(interaction) {
        const descricaoOferta = interaction.options.getString('descricao');
        const linkDoSite = interaction.options.getString('link');
        const precoOferta = interaction.options.getString('preco');
        const dataValidade = interaction.options.getString('validade');

        const dataFormatada = new Date(dataValidade);
        if (isNaN(dataFormatada.getTime())) {
            return interaction.reply({ embeds: [errorEmbed('Formato de data inválido. Use DD/MM/YYYY HH:MM')], flags: MessageFlags.Ephemeral });
        }

        if (dataFormatada < new Date()) {
            return interaction.reply({ embeds: [errorEmbed('A data de validade deve ser uma data futura.')], flags: MessageFlags.Ephemeral });
        }

        const guildConfig = await getGuildConfig(interaction.guild.id);
        const canalOfertas = interaction.guild.channels.cache.get(guildConfig.channels.ofertas);
        if (!canalOfertas) {
            return interaction.reply({ embeds: [await errorEmbed('Canal de ofertas não encontrado.', interaction.guild.id)], flags: MessageFlags.Ephemeral });
        }

        const embed = await createEmbed({
            title: '🎁 **Nova Oferta!**',
            description: descricaoOferta,
            color: '#ff6600',
            fields: [
                { name: 'Link do Site', value: `[Clique Aqui](${linkDoSite})` },
                { name: 'Preço', value: precoOferta }
            ],
            footer: {
                text: `Oferta válida até ${dataValidade} • ${guildConfig.footer.text}`,
                iconURL: guildConfig.footer.iconURL
            }
        }, interaction.guild.id);

        await canalOfertas.send({ embeds: [embed] });
        await interaction.reply({ embeds: [await successEmbed('Oferta criada com sucesso! 🎉', interaction.guild.id)], flags: MessageFlags.Ephemeral });
    }
};

