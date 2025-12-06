const { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const { createEmbed, successEmbed, errorEmbed } = require('../../utils/embeds');
const { getGuildConfig } = require('../../utils/getConfig');
const RegistroConfig = require('../../database/models/RegistroConfig');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('createregister')
        .setDescription('Cria uma mensagem de registro via site para novos membros')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
    async execute(interaction, client) {
        const registroConfig = await RegistroConfig.get(interaction.guild.id);
        const roleIds = registroConfig?.roles || [];
        
        if (!roleIds || roleIds.length === 0) {
            return interaction.reply({ 
                embeds: [await errorEmbed('Nenhum cargo de registro configurado. Use /configurar > Registro para configurar os cargos.', interaction.guild.id)], 
                flags: MessageFlags.Ephemeral 
            });
        }

        const guildConfig = await getGuildConfig(interaction.guild.id);

        const embed = await createEmbed({
            title: '🌟 Bem-vindo à By Hokase 🌟',
            description: 'É um prazer tê-lo(a) conosco!\n\nPara garantir que você tenha uma experiência completa em nosso servidor, siga as instruções abaixo para se registrar:\n\n**Passos para o Registro:**\n\n`1️⃣ Clique no botão **Registrar** abaixo`\n`2️⃣ Você receberá um código e um link`\n`3️⃣ Acesse o link e insira o código`\n`4️⃣ Após a validação, você estará oficialmente registrado.`',
            color: guildConfig?.colors?.primary || '#007BFF',
            fields: [{
                name: '📖 Informações Importantes',
                value: 'O sistema de registro possui proteções de segurança. Certifique-se de estar conectado corretamente.',
                inline: false
            }]
        }, interaction.guild.id);

        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('register_web')
                    .setLabel('Registrar')
                    .setStyle(ButtonStyle.Primary)
                    .setEmoji('🔒')
            );

        const response = await interaction.reply({ embeds: [embed], components: [row] });
        const mensagemRegistro = await response.fetch();

        await RegistroConfig.create(
            interaction.guild.id,
            mensagemRegistro.id,
            mensagemRegistro.channel.id,
            roleIds
        );

        await interaction.followUp({ 
            embeds: [await successEmbed('Sistema de registro criado com sucesso!', interaction.guild.id)], 
            flags: MessageFlags.Ephemeral 
        });
    }
};

