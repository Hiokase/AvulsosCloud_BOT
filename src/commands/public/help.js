const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: false,
    public: true,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('Lista todos os comandos disponíveis no bot'),
    async execute(interaction, client) {
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const allCommands = Array.from(client.commands.values());
        
        
        const isAdmin = interaction.member.permissions.has(PermissionFlagsBits.Administrator);
        
        
        
        const publicCommands = allCommands.filter(cmd => cmd.public && !cmd.admin);
        
        
        const adminCommands = isAdmin ? allCommands.filter(cmd => cmd.admin && cmd.type !== 'subcommand') : [];
        
        
        const ticketCommands = isAdmin ? allCommands.filter(cmd => (cmd.type === 'subcommand' || cmd.data?.name === 'ticket')) : [];
        
        
        const categories = [];
        
        if (publicCommands.length > 0) {
            categories.push({ label: '📢 Comandos Públicos', value: 'public', emoji: '📢' });
        }
        
        if (adminCommands.length > 0) {
            categories.push({ label: '⚙️ Comandos Administrativos', value: 'admin', emoji: '⚙️' });
        }
        
        if (ticketCommands.length > 0) {
            categories.push({ label: '🎫 Sistema de Tickets', value: 'ticket', emoji: '🎫' });
        }
        
        categories.push({ label: 'ℹ️ Informações do Bot', value: 'info', emoji: 'ℹ️' });
        
        const generateCategoryEmbed = async (category) => {
            let commands = [];
            let title = '';
            let description = '';
            let color = guildConfig.colors.info;
            
            switch (category) {
                case 'public':
                    commands = publicCommands;
                    title = '📢 Comandos Públicos';
                    description = 'Comandos disponíveis para todos os membros do servidor';
                    color = guildConfig.colors.success;
                    break;
                case 'admin':
                    commands = adminCommands;
                    title = '⚙️ Comandos Administrativos';
                    description = 'Comandos disponíveis apenas para administradores';
                    color = guildConfig.colors.warning;
                    break;
                case 'ticket':
                    commands = ticketCommands;
                    title = '🎫 Sistema de Tickets';
                    description = 'Comandos relacionados ao sistema de tickets';
                    color = guildConfig.colors.primary;
                    break;
                case 'info':
                    title = 'ℹ️ Informações do Bot';
                    description = 'Informações sobre o bot e seus sistemas';
                    color = guildConfig.colors.info;
                    break;
            }
            
            if (category === 'info') {
                const totalServers = client.guilds.cache.size;
                const totalUsers = client.guilds.cache.reduce((acc, guild) => acc + guild.memberCount, 0);
                const uptime = Math.floor(client.uptime / 1000);
                const days = Math.floor(uptime / 86400);
                const hours = Math.floor((uptime % 86400) / 3600);
                const minutes = Math.floor((uptime % 3600) / 60);
                
                return await createEmbed({
                    title: title,
                    description: description,
                    color: color,
                    fields: [
                        {
                            name: '📊 Estatísticas',
                            value: `**Servidores:** ${totalServers}\n**Usuários:** ${totalUsers}\n**Comandos:** ${allCommands.length}`,
                            inline: true
                        },
                        {
                            name: '⏱️ Uptime',
                            value: `${days}d ${hours}h ${minutes}m`,
                            inline: true
                        },
                        {
                            name: '💻 Tecnologias',
                            value: `**Node.js:** ${process.version}\n**Discord.js:** 14.25.1\n**PostgreSQL:** Sim`,
                            inline: true
                        },
                        {
                            name: '🔧 Funcionalidades',
                            value: '• Sistema de Registro Web\n• Sistema de Tickets\n• Sistema de Avaliações\n• Sistema de Ofertas\n• Gerenciamento de Cargos\n• Detecção de VPN/Proxy',
                            inline: false
                        },
                        {
                            name: '📝 Comandos Disponíveis',
                            value: `**Públicos:** ${publicCommands.length}\n**Administrativos:** ${adminCommands.length}\n**Total:** ${allCommands.length}`,
                            inline: false
                        }
                    ],
                    footer: {
                        text: guildConfig.footer.text,
                        iconURL: guildConfig.footer.iconURL
                    }
                }, interaction.guild.id);
            }
            
            if (commands.length === 0) {
                return await createEmbed({
                    title: title,
                    description: 'Nenhum comando disponível nesta categoria.',
                    color: color
                }, interaction.guild.id);
            }
            
            
            const commandsPerPage = 6;
            const pages = [];
            
            for (let i = 0; i < commands.length; i += commandsPerPage) {
                const pageCommands = commands.slice(i, i + commandsPerPage);
                const pageNumber = Math.floor(i / commandsPerPage) + 1;
                const totalPages = Math.ceil(commands.length / commandsPerPage);
                
                const fields = pageCommands.map((cmd) => ({
                    name: `🔹 /${cmd.data.name}`,
                    value: cmd.data.description || 'Sem descrição',
                    inline: false
                }));
                
                pages.push({
                    embed: await createEmbed({
                        title: title,
                        description: `${description}\n\n**Página ${pageNumber} de ${totalPages}**`,
                        color: color,
                        fields: fields,
                        footer: {
                            text: `${commands.length} comando(s) total • ${guildConfig.footer.text}`,
                            iconURL: guildConfig.footer.iconURL
                        }
                    }, interaction.guild.id),
                    pageNumber: pageNumber,
                    totalPages: totalPages
                });
            }
            
            return pages;
        };
        
        
        if (categories.length === 1 || (publicCommands.length <= 6 && adminCommands.length === 0)) {
            const category = categories[0]?.value || 'public';
            const pages = await generateCategoryEmbed(category);
            
            if (Array.isArray(pages) && pages.length > 1) {
                let currentPage = 0;
                
                const row = new ActionRowBuilder()
                    .addComponents(
                        new ButtonBuilder()
                            .setCustomId('help_prev')
                            .setLabel('⬅️ Anterior')
                            .setStyle(ButtonStyle.Primary)
                            .setDisabled(pages.length === 1),
                        new ButtonBuilder()
                            .setCustomId('help_next')
                            .setLabel('Próxima ➡️')
                            .setStyle(ButtonStyle.Primary)
                            .setDisabled(pages.length === 1)
                    );
                
                const response = await interaction.reply({
                    embeds: [pages[currentPage].embed],
                    components: [row],
                    flags: MessageFlags.Ephemeral
                });
                
                const embedMessage = await response.fetch();
                const filter = (i) => ['help_prev', 'help_next'].includes(i.customId) && i.user.id === interaction.user.id;
                const collector = embedMessage.createMessageComponentCollector({ filter, time: 300000 });
                
                collector.on('collect', async (i) => {
                    if (i.customId === 'help_prev') {
                        currentPage = currentPage > 0 ? currentPage - 1 : pages.length - 1;
                    } else if (i.customId === 'help_next') {
                        currentPage = currentPage < pages.length - 1 ? currentPage + 1 : 0;
                    }
                    
                    const newRow = new ActionRowBuilder()
                        .addComponents(
                            new ButtonBuilder()
                                .setCustomId('help_prev')
                                .setLabel('⬅️ Anterior')
                                .setStyle(ButtonStyle.Primary),
                            new ButtonBuilder()
                                .setCustomId('help_next')
                                .setLabel('Próxima ➡️')
                                .setStyle(ButtonStyle.Primary)
                        );
                    
                    await i.update({ embeds: [pages[currentPage].embed], components: [newRow] });
                });
                
                collector.on('end', async () => {
                    await embedMessage.edit({ components: [] }).catch(() => {});
                });
            } else {
                const embed = Array.isArray(pages) ? pages[0].embed : pages;
                await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            }
        } else {
            
            const selectMenu = new StringSelectMenuBuilder()
                .setCustomId('help_category')
                .setPlaceholder('Selecione uma categoria de comandos')
                .addOptions(categories);
            
            const row = new ActionRowBuilder().addComponents(selectMenu);
            
            const initialEmbed = await createEmbed({
                title: '📚 Central de Ajuda',
                description: 'Selecione uma categoria abaixo para ver os comandos disponíveis:',
                color: guildConfig.colors.primary,
                fields: [
                    {
                        name: '📢 Comandos Públicos',
                        value: `${publicCommands.length} comando(s) disponível(is)`,
                        inline: true
                    },
                    {
                        name: '⚙️ Comandos Administrativos',
                        value: `${adminCommands.length} comando(s) disponível(is)`,
                        inline: true
                    },
                    {
                        name: '🎫 Sistema de Tickets',
                        value: `${ticketCommands.length} comando(s) disponível(is)`,
                        inline: true
                    }
                ],
                footer: {
                    text: guildConfig.footer.text,
                    iconURL: guildConfig.footer.iconURL
                }
            }, interaction.guild.id);
            
            const response = await interaction.reply({
                embeds: [initialEmbed],
                components: [row],
                flags: MessageFlags.Ephemeral
            });
            
            const embedMessage = await response.fetch();
            const filter = (i) => i.customId === 'help_category' && i.user.id === interaction.user.id;
            const collector = embedMessage.createMessageComponentCollector({ filter, time: 300000 });
            
            collector.on('collect', async (i) => {
                const selectedCategory = i.values[0];
                const pages = await generateCategoryEmbed(selectedCategory);
                
                if (Array.isArray(pages) && pages.length > 1) {
                    let currentPage = 0;
                    
                    const navRow = new ActionRowBuilder()
                        .addComponents(
                            new ButtonBuilder()
                                .setCustomId('help_prev')
                                .setLabel('⬅️ Anterior')
                                .setStyle(ButtonStyle.Primary),
                            new ButtonBuilder()
                                .setCustomId('help_next')
                                .setLabel('Próxima ➡️')
                                .setStyle(ButtonStyle.Primary),
                            new ButtonBuilder()
                                .setCustomId('help_back')
                                .setLabel('🔙 Voltar')
                                .setStyle(ButtonStyle.Secondary)
                        );
                    
                    const categoryRow = new ActionRowBuilder().addComponents(selectMenu);
                    
                    await i.update({ 
                        embeds: [pages[currentPage].embed], 
                        components: [navRow, categoryRow] 
                    });
                    
                    const navFilter = (navI) => ['help_prev', 'help_next', 'help_back'].includes(navI.customId) && navI.user.id === interaction.user.id;
                    const navCollector = i.message.createMessageComponentCollector({ navFilter, time: 300000 });
                    
                    navCollector.on('collect', async (navI) => {
                        if (navI.customId === 'help_back') {
                            await navI.update({ embeds: [initialEmbed], components: [row] });
                            navCollector.stop();
                        } else if (navI.customId === 'help_prev') {
                            currentPage = currentPage > 0 ? currentPage - 1 : pages.length - 1;
                        } else if (navI.customId === 'help_next') {
                            currentPage = currentPage < pages.length - 1 ? currentPage + 1 : 0;
                        }
                        
                        const newNavRow = new ActionRowBuilder()
                            .addComponents(
                                new ButtonBuilder()
                                    .setCustomId('help_prev')
                                    .setLabel('⬅️ Anterior')
                                    .setStyle(ButtonStyle.Primary),
                                new ButtonBuilder()
                                    .setCustomId('help_next')
                                    .setLabel('Próxima ➡️')
                                    .setStyle(ButtonStyle.Primary),
                                new ButtonBuilder()
                                    .setCustomId('help_back')
                                    .setLabel('🔙 Voltar')
                                    .setStyle(ButtonStyle.Secondary)
                            );
                        
                        await navI.update({ 
                            embeds: [pages[currentPage].embed], 
                            components: [newNavRow, categoryRow] 
                        });
                    });
                    
                    navCollector.on('end', async () => {
                        
                    });
                } else {
                    const embed = Array.isArray(pages) ? pages[0].embed : pages;
                    const backRow = new ActionRowBuilder()
                        .addComponents(
                            new ButtonBuilder()
                                .setCustomId('help_back')
                                .setLabel('🔙 Voltar')
                                .setStyle(ButtonStyle.Secondary)
                        );
                    
                    await i.update({ 
                        embeds: [embed], 
                        components: [backRow, row] 
                    });
                    
                    const backFilter = (backI) => backI.customId === 'help_back' && backI.user.id === interaction.user.id;
                    const backCollector = i.message.createMessageComponentCollector({ backFilter, time: 300000 });
                    
                    backCollector.on('collect', async (backI) => {
                        await backI.update({ embeds: [initialEmbed], components: [row] });
                        backCollector.stop();
                    });
                }
            });
            
            collector.on('end', async () => {
                await embedMessage.edit({ components: [] }).catch(() => {});
            });
        }
    }
};

