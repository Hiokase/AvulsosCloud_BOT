const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, MessageFlags } = require('discord.js');
const axios = require('axios');
const { getGuildConfig } = require('../utils/getConfig');
const ServerCreation = require('../database/models/ServerCreation');

module.exports = {
    async handleButtonInteraction(interaction, client) {
        try {
            if (interaction.customId === 'start_server_creation') {
                const modal = new ModalBuilder()
                    .setCustomId('serverCreationModal')
                    .setTitle('Configuração do Servidor')
                    .addComponents(
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder()
                                .setCustomId('userEmail')
                                .setLabel('E-mail do Usuário')
                                .setStyle(TextInputStyle.Short)
                                .setPlaceholder('Digite o e-mail do usuário')
                                .setRequired(true)
                        ),
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder()
                                .setCustomId('serverName')
                                .setLabel('Nome do Servidor')
                                .setStyle(TextInputStyle.Short)
                                .setPlaceholder('Digite o nome do servidor')
                                .setRequired(true)
                        ),
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder()
                                .setCustomId('serverMemory')
                                .setLabel('Memória (em MB)')
                                .setStyle(TextInputStyle.Short)
                                .setPlaceholder('Ex: 1024')
                                .setRequired(true)
                        ),
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder()
                                .setCustomId('serverDisk')
                                .setLabel('Espaço em Disco (em MB)')
                                .setStyle(TextInputStyle.Short)
                                .setPlaceholder('Ex: 10240')
                                .setRequired(true)
                        )
                    );

                await interaction.showModal(modal).catch(() => {});
            }
        } catch (error) {
            if (error.code === 10062 || error.message.includes('Unknown interaction')) {
                return;
            }
            console.error('Erro em handleButtonInteraction (ServerCreate):', error);
        }
    },

    async handleModalSubmitInteraction(interaction, client) {
        if (interaction.customId === 'serverCreationModal') {
            const userEmail = interaction.fields.getTextInputValue('userEmail');
            const serverName = interaction.fields.getTextInputValue('serverName');
            const serverMemory = interaction.fields.getTextInputValue('serverMemory');
            const serverDisk = interaction.fields.getTextInputValue('serverDisk');

            const newServer = {
                name: serverName,
                user: userEmail,
                egg: '1',
                docker_image: 'ghcr.io/pterodactyl/yolks:java_21',
                startup: 'java -Xms128M -XX:MaxRAMPercentage=95.0 -Dterminal.jline=false -Dterminal.ansi=true -jar {{SERVER_JARFILE}}',
                limits: {
                    memory: parseInt(serverMemory),
                    cpu: 100,
                    disk: parseInt(serverDisk),
                    io: 500
                },
                environment: {
                    SERVER_JARFILE: 'server.jar'
                },
                feature_limits: {
                    databases: 1,
                    allocations: 1
                },
                deploy: {
                    locations: [1],
                    dedicated_ip: false,
                    port_range: []
                }
            };

            try {
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                const guildConfig = await getGuildConfig(interaction.guild.id);
                
                if (!guildConfig.api.pterodactyl.url || !guildConfig.api.pterodactyl.key) {
                    return await interaction.editReply('Erro: API do Pterodactyl não configurada. Use /configurar para configurar.').catch(() => {});
                }

                const response = await axios.post(`${guildConfig.api.pterodactyl.url}/servers`, newServer, {
                    headers: {
                        'Authorization': `Bearer ${guildConfig.api.pterodactyl.key}`,
                        'Content-Type': 'application/json',
                        'Accept': 'Application/vnd.pterodactyl.v1+json'
                    }
                });
                const serverId = response.data.attributes.id;
                await ServerCreation.create(
                    userEmail,
                    serverName,
                    serverId,
                    parseInt(serverMemory),
                    parseInt(serverDisk)
                );
                await interaction.editReply(`Servidor criado com sucesso! ID: ${serverId}`).catch(() => {});
            } catch (error) {
                if (error.code === 10062 || error.message.includes('Unknown interaction')) {
                    return;
                }
                console.error('Erro ao criar servidor:', error);
                await interaction.editReply('Erro ao criar o servidor.').catch(() => {});
            }
        }
    }
};

