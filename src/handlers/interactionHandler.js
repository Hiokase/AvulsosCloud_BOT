const { InteractionType, MessageFlags } = require('discord.js');
const logger = require('../utils/logger');
const { handleButtonInteraction, handleModalSubmitInteraction } = require('../interactions/avaliacao');
const { handleRegisterInteraction, handleModalSubmit } = require('../interactions/handleregistro');
const { handleButtonInteraction: handleServerButton, handleModalSubmitInteraction: handleServerModal } = require('../interactions/ServerCreate');
const { handleAnnouncementInteraction } = require('../interactions/announcementInteraction');
const { handleConfigInteraction } = require('../interactions/configInteraction');
const { handleRegisterWebButton } = require('../interactions/registroWeb');
const { handleGiveawayButton } = require('../interactions/giveawayInteraction');
const { handleSuggestionButton } = require('../interactions/suggestionInteraction');
const { handlePollButton } = require('../interactions/pollInteraction');
const ticketSystem = require('../systems/TicketSystem');

async function handleInteraction(interaction, client) {
    if (interaction.type === InteractionType.ApplicationCommand) {
        const command = client.commands.get(interaction.commandName);
        if (!command) return;

        try {
            await command.execute(interaction, client);
        } catch (error) {
            
            if (error.code === 10062 || 
                error.message.includes('Unknown interaction') || 
                error.message.includes('interaction') ||
                error.message.includes('already been acknowledged') ||
                error.message.includes('already acknowledged')) {
                return;
            }
            
            logger.error(`Erro ao executar comando ${interaction.commandName}: ${error.message}`);
            const errorMessage = { content: '❌ Ocorreu um erro ao executar este comando.', flags: MessageFlags.Ephemeral };
            
            const isAcknowledged = interaction.replied || interaction.deferred;
            
            if (isAcknowledged) {
                await interaction.followUp(errorMessage).catch(() => {});
            } else {
                await interaction.reply(errorMessage).catch((err) => {
                    
                    if (err.message?.includes('already been acknowledged') || err.message?.includes('already acknowledged')) {
                        return;
                    }
                });
            }
        }
    } else if (interaction.type === InteractionType.MessageComponent) {
        try {
            if (interaction.customId.startsWith('config_')) {
                await handleConfigInteraction(interaction, client);
            } else if (interaction.isButton()) {
                if (interaction.customId === 'iniciarAvaliacao') {
                    await handleButtonInteraction(interaction, client);
                } else if (interaction.customId === 'register') {
                    await handleRegisterInteraction(client, interaction);
                } else if (interaction.customId === 'register_web') {
                    await handleRegisterWebButton(interaction, client);
                } else if (interaction.customId.startsWith('giveaway_')) {
                    await handleGiveawayButton(interaction, client);
                } else if (interaction.customId.startsWith('suggestion_')) {
                    await handleSuggestionButton(interaction, client);
                } else if (interaction.customId.startsWith('poll_vote_')) {
                    await handlePollButton(interaction, client);
                } else if (interaction.customId === 'start_server_creation' || interaction.customId === 'criar-anuncio') {
                    if (interaction.customId === 'start_server_creation') {
                        await handleServerButton(interaction, client);
                    } else {
                        await handleAnnouncementInteraction(interaction, client);
                    }
                }
            } else if (interaction.isStringSelectMenu()) {
                if (interaction.customId === 'select' || interaction.customId === 'del' || interaction.customId === 'ticket_transfer_select') {
                    await ticketSystem.handleSelectMenu(interaction, client);
                }
            }
        } catch (error) {
            
            if (error.code === 10062 || 
                error.message.includes('Unknown interaction') || 
                error.message.includes('interaction') ||
                error.message.includes('already been acknowledged') ||
                error.message.includes('already acknowledged')) {
                return;
            }
            
            logger.error(`Erro ao processar componente de mensagem: ${error.message}`);
            const errorMsg = error.code === 50013 || error.message.includes('Missing Permissions') || error.message.includes('permission')
                ? 'Erro: O bot não tem permissões suficientes para realizar esta ação.'
                : 'Ocorreu um erro ao processar esta interação.';
            
            
            const isAcknowledged = interaction.replied || interaction.deferred;
            
            if (isAcknowledged) {
                await interaction.followUp({ content: `❌ ${errorMsg}`, flags: MessageFlags.Ephemeral }).catch(() => {});
            } else {
                await interaction.reply({ content: `❌ ${errorMsg}`, flags: MessageFlags.Ephemeral }).catch((err) => {
                    
                    if (err.message?.includes('already been acknowledged') || err.message?.includes('already acknowledged')) {
                        return;
                    }
                });
            }
        }
    } else if (interaction.type === InteractionType.ModalSubmit) {
        try {
            if (interaction.customId.startsWith('config_')) {
                await handleConfigInteraction(interaction, client);
            } else if (interaction.customId === 'avaliacaoModal') {
                await handleModalSubmitInteraction(interaction, client);
            } else if (interaction.customId === 'verification_modal') {
                await handleModalSubmit(client, interaction);
            } else if (interaction.customId === 'serverCreationModal' || interaction.customId === 'criar-anuncio-modal') {
                if (interaction.customId === 'serverCreationModal') {
                    await handleServerModal(interaction, client);
                } else {
                    await handleAnnouncementInteraction(interaction, client);
                }
            }
        } catch (error) {
            
            if (error.code === 10062 || 
                error.message.includes('Unknown interaction') || 
                error.message.includes('interaction') ||
                error.message.includes('already been acknowledged') ||
                error.message.includes('already acknowledged')) {
                return;
            }
            
            let errorMsg = 'Ocorreu um erro ao processar este formulário.';
            
            if (error.code === 50013 || error.message.includes('Missing Permissions') || error.message.includes('permission')) {
                errorMsg = 'Erro: O bot não tem permissões suficientes para realizar esta ação.';
            } else if (error.message.includes('Invalid Form Body') || error.message.includes('BASE_TYPE_REQUIRED')) {
                errorMsg = 'Erro: Algum campo do formulário está inválido. Verifique os valores e tente novamente.';
                logger.error(`Erro de validação no modal ${interaction.customId}:`, error.message);
            } else if (error.message.includes('Received one or more errors')) {
                errorMsg = 'Erro: Algum campo do formulário está inválido. Verifique os valores e tente novamente.';
                logger.error(`Erro no modal ${interaction.customId}:`, error.message, error.stack);
            } else {
                logger.error(`Erro ao processar modal: ${error.message}`);
                if (error.stack) {
                    logger.error(`Stack trace:`, error.stack);
                }
            }
            
            
            const isAcknowledged = interaction.replied || interaction.deferred;
            
            if (isAcknowledged) {
                await interaction.followUp({ content: `❌ ${errorMsg}`, flags: MessageFlags.Ephemeral }).catch(() => {});
            } else {
                await interaction.reply({ content: `❌ ${errorMsg}`, flags: MessageFlags.Ephemeral }).catch((err) => {
                    
                    if (err.message?.includes('already been acknowledged') || err.message?.includes('already acknowledged')) {
                        return;
                    }
                });
            }
        }
    }
}

module.exports = { handleInteraction };

