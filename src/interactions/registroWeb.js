const { MessageFlags } = require('discord.js');
const RegistroCode = require('../database/models/RegistroCode');
const RegistroSettings = require('../database/models/RegistroSettings');
const { createEmbed, successEmbed, errorEmbed } = require('../utils/embeds');
const { getGuildConfig } = require('../utils/getConfig');

async function handleRegisterWebButton(interaction, client) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const RegistroConfig = require('../database/models/RegistroConfig');
    const registroConfig = await RegistroConfig.get(interaction.guild.id);
    const missingConfig = [];
    
    if (!registroConfig) {
        missingConfig.push('❌ Cargos de Registro');
    } else if (!registroConfig.roles || !Array.isArray(registroConfig.roles) || registroConfig.roles.length === 0) {
        missingConfig.push('❌ Cargos de Registro');
    }
    
    const guildConfig = await getGuildConfig(interaction.guild.id);
    const channels = guildConfig?.channels || {};
    if (!channels.registroLog) {
        missingConfig.push('❌ Canal de Log de Registro');
    }
    
    if (missingConfig.length > 0) {
        return await interaction.followUp({
            embeds: [await errorEmbed(`**Sistema de registro não configurado.**\n\n**O que falta configurar:**\n${missingConfig.join('\n')}\n\nConfigure em \`/configurar\` > **Registro**.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
    }

    const settings = await RegistroSettings.get(interaction.guild.id);
    const webUrl = settings.web_url || process.env.WEB_URL || 'http://localhost:3000';
    const codeExpiryMinutes = settings.code_expiry_minutes || 15;

    const { query } = require('../database/index');
    const existingCodes = await query(
        'SELECT * FROM registro_codes WHERE user_id = $1 AND guild_id = $2 AND is_used = false AND expires_at > NOW() ORDER BY created_at DESC LIMIT 1',
        [interaction.user.id, interaction.guild.id]
    );
    const existingCode = existingCodes.rows[0];
    if (existingCode) {
        const codeUrl = `${webUrl}/registro?code=${existingCode.code}`;
        
        const embed = await createEmbed({
            title: '🔒 Código de Registro',
            description: `Você já possui um código válido!\n\n**Código:** \`${existingCode.code}\`\n\nAcesse o link abaixo para se registrar:`,
            color: '#5865F2',
            fields: [{
                name: '🌐 Link de Registro',
                value: `[Clique aqui para acessar o site](${codeUrl})`,
                inline: false
            }]
        }, interaction.guild.id);

        return await interaction.followUp({
            embeds: [embed],
            flags: MessageFlags.Ephemeral
        });
    }

    try {
        const registroCode = await RegistroCode.create(interaction.user.id, interaction.guild.id, codeExpiryMinutes);
        const codeUrl = `${webUrl}/registro?code=${registroCode.code}`;

        const embed = await createEmbed({
            title: '🔒 Código de Registro Gerado',
            description: `Seu código de registro foi gerado com sucesso!\n\n**Código:** \`${registroCode.code}\`\n**Expira em:** ${codeExpiryMinutes} minutos\n\n**⚠️ Importante:** Não compartilhe este código com ninguém!`,
            color: '#5865F2',
            fields: [{
                name: '🌐 Link de Registro',
                value: `[Clique aqui para acessar o site](${codeUrl})`,
                inline: false
            }, {
                name: '📋 Instruções',
                value: '1. Clique no link acima\n2. Insira seu código no site\n3. Aguarde a validação\n4. Seus cargos serão atribuídos automaticamente',
                inline: false
            }]
        }, interaction.guild.id);

        await interaction.followUp({
            embeds: [embed],
            flags: MessageFlags.Ephemeral
        });
    } catch (error) {
        console.error('Erro ao gerar código de registro:', error);
        await interaction.followUp({
            embeds: [await errorEmbed('Erro ao gerar código de registro. Tente novamente mais tarde.', interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
    }
}

module.exports = { handleRegisterWebButton };

