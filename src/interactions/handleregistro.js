const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, MessageFlags } = require('discord.js');
const { createEmbed } = require('../utils/embeds');
const { getGuildConfig } = require('../utils/getConfig');
const RegistroConfig = require('../database/models/RegistroConfig');
const VerificationCode = require('../database/models/VerificationCode');

async function handleRegisterInteraction(client, interaction) {
    if (!interaction.isButton()) return;

    try {
        const { customId, user } = interaction;

        if (customId !== 'register') return;

        const registroConfig = await RegistroConfig.get(interaction.guild.id);
        const missingConfig = [];
        
        if (!registroConfig) {
            missingConfig.push('❌ Cargos de Registro');
        } else if (!registroConfig.roles || !Array.isArray(registroConfig.roles) || registroConfig.roles.length === 0) {
            missingConfig.push('❌ Cargos de Registro');
        }
        
        if (missingConfig.length > 0) {
            const guildConfig = await getGuildConfig(interaction.guild.id);
            const channels = guildConfig?.channels || {};
            if (!channels.registroLog) {
                missingConfig.push('❌ Canal de Log de Registro');
            }
            
            return await interaction.reply({ 
                content: `**Erro: Sistema de registro não configurado.**\n\n**O que falta configurar:**\n${missingConfig.join('\n')}\n\nConfigure em \`/configurar\` > **Registro**.`, 
                flags: MessageFlags.Ephemeral 
            }).catch(() => {});
        }

        const member = await interaction.guild.members.fetch(user.id).catch(() => null);
        
        if (!member) {
            return await interaction.reply({ 
                content: 'Erro: Não foi possível obter informações do membro.', 
                flags: MessageFlags.Ephemeral 
            }).catch(() => {});
        }

        const roles = registroConfig.roles || [];
        const hasRoles = roles.some(roleId => member.roles.cache.has(roleId));
        if (hasRoles) {
            return await interaction.reply({ 
                content: 'Você já está registrado!', 
                flags: MessageFlags.Ephemeral 
            }).catch(() => {});
        }

        const verificationCode = Math.floor(1000 + Math.random() * 9000).toString();
        await VerificationCode.create(user.id, verificationCode);

        const modal = new ModalBuilder()
            .setCustomId('verification_modal')
            .setTitle('Validação de Código')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('display_code')
                        .setLabel('Seu código de verificação (não editável)')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder(verificationCode)
                        .setRequired(false)
                ),
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('verification_code')
                        .setLabel('Insira seu código de verificação')
                        .setStyle(TextInputStyle.Short)
                        .setMinLength(4)
                        .setMaxLength(4)
                        .setPlaceholder('Ex: 1234')
                        .setRequired(true)
                )
            );

        await interaction.showModal(modal).catch(() => {});
    } catch (error) {
        if (error.code === 10062 || error.message.includes('Unknown interaction')) {
            return;
        }
        console.error('Erro em handleRegisterInteraction:', error);
    }
}

async function handleModalSubmit(client, interaction) {
    try {
        const { customId, fields, user } = interaction;

        if (customId !== 'verification_modal') return;

        const registroConfig = await RegistroConfig.get(interaction.guild.id);
        const missingConfig = [];
        
        if (!registroConfig) {
            missingConfig.push('❌ Cargos de Registro');
        } else if (!registroConfig.roles || !Array.isArray(registroConfig.roles) || registroConfig.roles.length === 0) {
            missingConfig.push('❌ Cargos de Registro');
        }
        
        if (missingConfig.length > 0) {
            const guildConfig = await getGuildConfig(interaction.guild.id);
            const channels = guildConfig?.channels || {};
            if (!channels.registroLog) {
                missingConfig.push('❌ Canal de Log de Registro');
            }
            
            return await interaction.reply({ 
                content: `**Erro: Sistema de registro não configurado.**\n\n**O que falta configurar:**\n${missingConfig.join('\n')}\n\nConfigure em \`/configurar\` > **Registro**.`, 
                flags: MessageFlags.Ephemeral 
            }).catch(() => {});
        }

        const member = await interaction.guild.members.fetch(user.id).catch(() => null);
        
        if (!member) {
            return await interaction.reply({ 
                content: 'Erro: Não foi possível obter informações do membro.', 
                flags: MessageFlags.Ephemeral 
            }).catch(() => {});
        }

        const inputCode = fields.getTextInputValue('verification_code');
        const isValid = await VerificationCode.verify(user.id, inputCode);

        if (!isValid) {
            return await interaction.reply({ 
                content: 'Código de verificação inválido ou expirado. Tente novamente!', 
                flags: MessageFlags.Ephemeral 
            }).catch(() => {});
        }

        const rolesConfig = registroConfig.roles || [];
        const roles = rolesConfig.map(roleId => interaction.guild.roles.cache.get(roleId)).filter(role => role);
            
            if (roles.length === 0) {
                return await interaction.reply({ 
                    content: 'Erro: Nenhum cargo válido encontrado para atribuir.', 
                    flags: MessageFlags.Ephemeral 
                }).catch(() => {});
            }

            try {
                await member.roles.add(roles);
            } catch (error) {
                if (error.code === 50013 || error.message.includes('Missing Permissions')) {
                    return await interaction.reply({ 
                        content: 'Erro: O bot não tem permissões para atribuir cargos. Contate um administrador.', 
                        flags: MessageFlags.Ephemeral 
                    }).catch(() => {});
                }
                throw error;
            }

            const guildConfig = await getGuildConfig(interaction.guild.id);
            const roleToRemove = guildConfig.roles.autoRole;
            if (roleToRemove) {
                const roleToRemoveInstance = interaction.guild.roles.cache.get(roleToRemove);
                if (roleToRemoveInstance) {
                    try {
                        await member.roles.remove(roleToRemoveInstance);
                    } catch (error) {
                        console.error('Erro ao remover cargo automático:', error);
                    }
                }
            }

            const registroEmbed = await createEmbed({
                title: 'Registro Realizado com Sucesso!',
                description: `O usuário ${user.tag} se registrou com sucesso e recebeu os seguintes cargos: ${roles.map(role => role.name).join(', ')}`,
                color: '#7A288A'
            }, interaction.guild.id);

            const logChannel = interaction.guild.channels.cache.get(guildConfig.channels.registroLog);
            if (logChannel) {
                await logChannel.send({ embeds: [registroEmbed] }).catch(() => {});
            }

            await interaction.reply({ 
                content: 'Você foi registrado com sucesso!', 
                flags: MessageFlags.Ephemeral 
            }).catch(() => {});
    } catch (error) {
        if (error.code === 10062 || 
            error.message.includes('Unknown interaction') ||
            error.message.includes('already been acknowledged') ||
            error.message.includes('already acknowledged')) {
            return;
        }
        console.error('Erro em handleModalSubmit:', error);
        if (!interaction.replied && !interaction.deferred) {
            await interaction.reply({ 
                content: 'Ocorreu um erro ao processar seu registro. Tente novamente mais tarde.', 
                flags: MessageFlags.Ephemeral 
            }).catch(() => {});
        }
    }
}

module.exports = { handleRegisterInteraction, handleModalSubmit };

