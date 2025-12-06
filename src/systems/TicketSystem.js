const { PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ChannelType, MessageFlags } = require('discord.js');
const { createEmbed, successEmbed, errorEmbed } = require('../utils/embeds');
const { getGuildConfig } = require('../utils/getConfig');
const Ticket = require('../database/models/Ticket');

function getTicketMenu() {
    return new ActionRowBuilder()
        .addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('del')
                .setPlaceholder('Selecione uma opção...')
                .addOptions([
                    {
                        label: 'Excluir Ticket',
                        value: 'excluir',
                    },
                    {
                        label: 'Adicionar Membro',
                        description: 'Clique para adicionar um membro ao ticket.',
                        value: 'adicionar',
                    },
                    {
                        label: 'Transferir Ticket',
                        description: 'Transfere o ticket para outro membro da equipe.',
                        value: 'transferir',
                    },
                    {
                        label: 'Fechar e Salvar',
                        value: 'fechar',
                    },
                ])
        );
}

const row = getTicketMenu();

async function handleSelectMenu(interaction, client) {
    if (!interaction.isStringSelectMenu()) return;

    const guildConfig = await getGuildConfig(interaction.guild.id);
    const category = interaction.guild.channels.cache.get(guildConfig.channels.ticketCategory);
    const roleStaff = interaction.guild.roles.cache.get(guildConfig.roles.staff);
    const existingTickets = await Ticket.getByUser(interaction.user.id);
    const existingChannel = existingTickets.length > 0 
        ? interaction.guild.channels.cache.get(existingTickets[0].channel_id)
        : null;

    if (interaction.customId === 'del') {
        const channel = interaction.channel;
        const value = interaction.values[0];

        switch (value) {
            case 'excluir':
                try {
                    await channel.delete();
                    await Ticket.delete(channel.id);
                } catch (error) {
                    console.error('Erro ao excluir o canal:', error);
                }
                break;
            case 'adicionar':
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                await interaction.followUp({
                    content: 'Mencione o usuário que você deseja adicionar ao ticket:',
                    flags: MessageFlags.Ephemeral,
                });

                const filter = (m) => m.author.id === interaction.user.id;
                const collector = interaction.channel.createMessageCollector({ filter, time: 30000 });

                collector.on('collect', async (m) => {
                    const mentionedUser = m.mentions.users.first();
                    if (!mentionedUser) {
                        return interaction.followUp({ content: 'Erro: Você não mencionou um usuário.', flags: MessageFlags.Ephemeral });
                    }

                    const permissions = channel.permissionsFor(mentionedUser);
                    if (permissions.has(PermissionFlagsBits.ViewChannel)) {
                        return interaction.followUp({ content: 'Erro: O usuário já está no ticket.', flags: MessageFlags.Ephemeral });
                    }

                    try {
                        await channel.permissionOverwrites.create(mentionedUser, {
                            ViewChannel: true,
                        });
                        await interaction.followUp({ 
                            content: `Usuário ${mentionedUser.username} adicionado ao ticket com sucesso!`, 
                            flags: MessageFlags.Ephemeral 
                        }).catch(() => {});
                    } catch (error) {
                        if (error.code === 50013 || error.message.includes('Missing Permissions')) {
                            await interaction.followUp({ 
                                content: 'Erro: O bot não tem permissões para adicionar usuários ao ticket.', 
                                flags: MessageFlags.Ephemeral 
                            }).catch(() => {});
                        } else {
                            console.error('Erro ao adicionar o usuário ao canal:', error);
                            await interaction.followUp({ 
                                content: 'Erro ao adicionar usuário ao ticket. Tente novamente.', 
                                flags: MessageFlags.Ephemeral 
                            }).catch(() => {});
                        }
                    }
                    collector.stop();
                });

                collector.on('end', (collected) => {
                    if (collected.size === 0) {
                        interaction.followUp({ content: 'Erro: Você não mencionou um usuário.', flags: MessageFlags.Ephemeral });
                    }
                });
                break;
            case 'transferir':
                const guildConfigTransfer = await getGuildConfig(interaction.guild.id);
                await handleTransferTicket(interaction, channel, guildConfigTransfer);
                break;
            case 'fechar':
                const ticketData = await Ticket.getByChannel(channel.id);
                const guildConfig2 = await getGuildConfig(interaction.guild.id);
                const saveChannel = interaction.guild.channels.cache.get(guildConfig2.channels.ticketSave);
                try {
                    if (ticketData && saveChannel) {
                        
                        const messages = [];
                        let lastMessageId = null;
                        
                        while (true) {
                            const options = { limit: 100 };
                            if (lastMessageId) {
                                options.before = lastMessageId;
                            }
                            
                            const fetchedMessages = await channel.messages.fetch(options);
                            if (fetchedMessages.size === 0) break;
                            
                            messages.push(...Array.from(fetchedMessages.values()));
                            lastMessageId = fetchedMessages.last().id;
                            
                            if (fetchedMessages.size < 100) break;
                        }
                        
                        
                        messages.sort((a, b) => a.createdTimestamp - b.createdTimestamp);
                        
                        
                        const { createTranscriptFile } = require('../utils/ticketTranscript');
                        const transcriptFile = await createTranscriptFile(messages, ticketData, interaction.guild);
                        
                        
                        const { createEmbed } = require('../utils/embeds');
                        const embed = await createEmbed({
                            title: '📋 Ticket Fechado e Salvo',
                            description: `Ticket #${ticketData.id} foi fechado e o transcript foi gerado.`,
                            color: guildConfig2?.colors?.primary || '#3498db',
                            fields: [
                                {
                                    name: '👤 Usuário',
                                    value: `<@${ticketData.user_id}>`,
                                    inline: true
                                },
                                {
                                    name: '📝 Tipo',
                                    value: ticketData.type || 'Não especificado',
                                    inline: true
                                },
                                {
                                    name: '💬 Mensagens',
                                    value: `${messages.length} mensagem(ns)`,
                                    inline: true
                                }
                            ],
                            timestamp: new Date()
                        }, interaction.guild.id);
                        
                        await saveChannel.send({ 
                            embeds: [embed], 
                            files: [transcriptFile] 
                        });
                    }
                    await Ticket.close(channel.id);
                    await channel.delete();
                } catch (error) {
                    console.error('Erro ao fechar o ticket:', error);
                    if (saveChannel) {
                        await saveChannel.send(`❌ Erro ao gerar transcript do ticket #${ticketData?.id || 'desconhecido'}: ${error.message}`).catch(() => {});
                    }
                }
                break;
        }

        if (interaction.message) {
            try {
                let messageChannel = interaction.message.channel;
                
                if (!messageChannel) {
                    messageChannel = await interaction.guild.channels.fetch(interaction.message.channelId).catch(() => null);
                    if (!messageChannel) return;
                }

                const message = await messageChannel.messages.fetch(interaction.message.id).catch(() => null);
                if (!message) return;

                await message.edit({ components: [getTicketMenu()] });
            } catch (error) {
                if (error.code !== 'ChannelNotCached' && error.code !== 'UnknownMessage') {
                    console.error('Erro ao editar a mensagem:', error);
                }
            }
        }
    }

    if (interaction.customId === 'ticket_transfer_select') {
        await handleTransferSelect(interaction, interaction.channel);
        return;
    }

    if (interaction.customId === 'select') {
        if (existingChannel) {
            return interaction.reply({ content: '❌ Você já tem um ticket aberto no servidor.', flags: MessageFlags.Ephemeral });
        }

        const value = interaction.values[0];
        let channelName;

        switch (value) {
            case 'tecnico':
                channelName = `${interaction.user.username}・Suporte Técnico`;
                break;
            case 'suporte':
                channelName = `${interaction.user.username}・Suporte `;
                break;
            case 'financeiro':
                channelName = `${interaction.user.username}・Suporte Financeiro`;
                break;
            case 'parcerias':
                channelName = `${interaction.user.username}・Parcerias`;
                break;
        }

        try {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const channel = await createTicketChannel(interaction, channelName, guildConfig);
            await Ticket.create(channel.id, interaction.user.id, roleStaff?.id, value);
            setupTicket(channel, interaction.user.id, roleStaff, interaction, guildConfig);
            await interaction.followUp({
                content: `Ticket aberto com sucesso! Você pode acessar seu ticket em ${channel}.`,
                flags: MessageFlags.Ephemeral
            });
        } catch (error) {
            console.error('Erro ao criar o canal:', error);
            const errorMsg = error.code === 50013 || error.message.includes('Missing Permissions') || error.message.includes('permission')
                ? 'O bot não tem permissões suficientes para criar canais. Verifique as permissões do bot.'
                : 'Erro ao criar o ticket. Tente novamente mais tarde.';
            
            if (interaction.deferred || interaction.replied) {
                await interaction.followUp({ content: `❌ ${errorMsg}`, flags: MessageFlags.Ephemeral }).catch(() => {});
            } else {
                await interaction.reply({ content: `❌ ${errorMsg}`, flags: MessageFlags.Ephemeral }).catch(() => {});
            }
        }
    }
}

async function createTicketChannel(interaction, channelName, guildConfig) {
    const category = interaction.guild.channels.cache.get(guildConfig.channels.ticketCategory);
    
    if (!category) {
        throw new Error('Categoria de tickets não encontrada. Verifique a configuração.');
    }

    const botMember = await interaction.guild.members.fetch(interaction.client.user.id);
    const botPermissions = category.permissionsFor(botMember);
    
    if (!botPermissions.has(PermissionFlagsBits.ManageChannels)) {
        throw new Error('O bot não tem permissão para gerenciar canais nesta categoria. Verifique as permissões do bot.');
    }

    const staffRole = interaction.guild.roles.cache.get(guildConfig.roles.staff);
    const permissionOverwrites = [
        {
            id: interaction.user.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
        },
        {
            id: interaction.guild.id,
            deny: [PermissionFlagsBits.ViewChannel],
        },
    ];

    if (staffRole) {
        permissionOverwrites.push({
            id: staffRole.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
        });
    }

    const channel = await category.children.create({
        name: channelName,
        type: ChannelType.GuildText,
        topic: `${interaction.user.id}`,
        permissionOverwrites,
    });

    return channel;
}

async function setupTicket(channel, userId, roleStaff, interaction, guildConfig) {
    
    const mentionRoles = guildConfig.roles?.ticketMentionRoles || [];
    let mentionText = '';
    
    if (mentionRoles.length > 0) {
        const rolesToMention = mentionRoles
            .map(roleId => {
                const role = interaction.guild.roles.cache.get(roleId);
                return role ? `<@&${roleId}>` : null;
            })
            .filter(Boolean);
        
        if (rolesToMention.length > 0) {
            mentionText = rolesToMention.join(' ') + '\n\n';
        }
    }

    const embed = await createEmbed({
        title: 'Ticket Aberto',
        description: `Olá, ${interaction.user.username}! Seu ticket foi aberto com sucesso.`,
        fields: [
            { name: 'ID do Ticket', value: channel.id, inline: true },
            { name: 'Categoria', value: channel.parent.name, inline: true },
            { name: 'Criado por', value: interaction.user.username, inline: true }
        ]
    }, interaction.guild.id);

    await channel.send({ content: mentionText, embeds: [embed] });

    await channel.send({ components: [getTicketMenu()] });
}

async function handleTransferTicket(interaction, channel, guildConfig) {
    const teamRoleId = guildConfig.roles?.ticketTeamRole;
    
    if (!teamRoleId) {
        return await interaction.reply({
            content: '❌ Cargo da equipe não configurado. Configure em `/configurar` > Tickets.',
            flags: MessageFlags.Ephemeral
        });
    }

    const teamRole = interaction.guild.roles.cache.get(teamRoleId);
    if (!teamRole) {
        return await interaction.reply({
            content: '❌ Cargo da equipe não encontrado.',
            flags: MessageFlags.Ephemeral
        });
    }

    
    const teamMembers = teamRole.members.filter(member => !member.user.bot);
    
    if (teamMembers.size === 0) {
        return await interaction.reply({
            content: '❌ Nenhum membro encontrado com o cargo da equipe.',
            flags: MessageFlags.Ephemeral
        });
    }

    
    const options = Array.from(teamMembers.values())
        .slice(0, 25) 
        .map(member => ({
            label: member.user.username.length > 100 ? member.user.username.substring(0, 97) + '...' : member.user.username,
            description: `Transferir ticket para ${member.user.tag}`,
            value: member.id
        }));

    if (options.length === 0) {
        return await interaction.reply({
            content: '❌ Nenhum membro disponível para transferência.',
            flags: MessageFlags.Ephemeral
        });
    }

    const selectMenu = new ActionRowBuilder()
        .addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('ticket_transfer_select')
                .setPlaceholder('Selecione um membro da equipe...')
                .addOptions(options)
        );

    await interaction.reply({
        content: '👥 Selecione o membro da equipe para transferir o ticket:',
        components: [selectMenu],
        flags: MessageFlags.Ephemeral
    });
}

async function handleTransferSelect(interaction, channel) {
    const targetUserId = interaction.values[0];
    const targetMember = await interaction.guild.members.fetch(targetUserId).catch(() => null);

    if (!targetMember) {
        return await interaction.reply({
            content: '❌ Membro não encontrado.',
            flags: MessageFlags.Ephemeral
        });
    }

    try {
        
        const hasAccess = channel.permissionsFor(targetMember).has(PermissionFlagsBits.ViewChannel);
        
        if (!hasAccess) {
            
            await channel.permissionOverwrites.create(targetMember, {
                ViewChannel: true,
                SendMessages: true,
            });
        }

        
        await Ticket.updateStaff(channel.id, targetMember.id);

        const embed = await createEmbed({
            title: '✅ Ticket Transferido',
            description: `O ticket foi transferido para ${targetMember.user.tag}.`,
            color: '#34eb95'
        }, interaction.guild.id);

        await channel.send({ embeds: [embed] });

        await interaction.reply({
            content: `✅ Ticket transferido para ${targetMember.user.tag} com sucesso!`,
            flags: MessageFlags.Ephemeral
        });

        
        if (interaction.message) {
            await interaction.message.edit({ components: [] }).catch(() => {});
        }
    } catch (error) {
        console.error('Erro ao transferir ticket:', error);
        await interaction.reply({
            content: '❌ Erro ao transferir ticket. Tente novamente.',
            flags: MessageFlags.Ephemeral
        });
    }
}

module.exports = { handleSelectMenu };

