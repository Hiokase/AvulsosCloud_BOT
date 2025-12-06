const { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: true,
    public: false,
    type: 'subcommand',
    data: new SlashCommandBuilder()
        .setName('ticket')
        .setDescription('Comandos relacionados ao sistema de tickets')
        .addSubcommand(subcommand =>
            subcommand
                .setName('setup')
                .setDescription('Configura o sistema de tickets no canal')
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),
    async execute(interaction) {
        if (interaction.options.getSubcommand() === 'setup') {
            const tecnicoEmoji = interaction.guild.emojis.cache.find(emoji => emoji.name === 'tickettecnico');
            const suporteEmoji = interaction.guild.emojis.cache.find(emoji => emoji.name === 'ticketsuport');
            const financeiroEmoji = interaction.guild.emojis.cache.find(emoji => emoji.name === 'ticketfinance');
            const parceriasEmoji = interaction.guild.emojis.cache.find(emoji => emoji.name === 'ticketparceria');

            const options = [
                {
                    label: 'Suporte Técnico',
                    value: 'tecnico',
                },
                {
                    label: 'Falar com o Suporte',
                    value: 'suporte',
                },
                {
                    label: 'Suporte Financeiro',
                    value: 'financeiro',
                },
                {
                    label: 'Parcerias',
                    value: 'parcerias',
                },
            ];

            if (tecnicoEmoji) options[0].emoji = { id: tecnicoEmoji.id };
            if (suporteEmoji) options[1].emoji = { id: suporteEmoji.id };
            if (financeiroEmoji) options[2].emoji = { id: financeiroEmoji.id };
            if (parceriasEmoji) options[3].emoji = { id: parceriasEmoji.id };

            const row = new ActionRowBuilder()
                .addComponents(
                    new StringSelectMenuBuilder()
                        .setCustomId('select')
                        .setPlaceholder('Selecione uma opção...')
                        .addOptions(options)
                );

            const guildConfig = await getGuildConfig(interaction.guild.id);
            const embed = await createEmbed({
                title: '**By Hokase |  Atendimento **',
                description: `\nPrecisa de ajuda? Abra um Ticket!\n\n**Estamos aqui para te ajudar!**\n\nSe você está com dúvidas, problemas ou sugestões, abra um ticket e nossa equipe de suporte estará pronta para te atender com carinho e atenção.\n
				**Horário de atendimento:**\n
				・Segunda a sábado:  13h às 00h
				・Domingo:  9h às 22h\n\n
				**Feriados: Não atendemos em feriados.**\n
				Selecione uma opcao abaixo para abrir o ticket!`,
                color: guildConfig.colors.primary
            }, interaction.guild.id);

            await interaction.reply({ embeds: [embed], components: [row] });
        }
    }
};

