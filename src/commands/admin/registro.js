const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const { createEmbed, successEmbed, errorEmbed } = require('../../utils/embeds');
const RegistroConfig = require('../../database/models/RegistroConfig');
const RegistroSettings = require('../../database/models/RegistroSettings');
const RegistroCode = require('../../database/models/RegistroCode');
const RegistroLog = require('../../database/models/RegistroLog');
const BannedIP = require('../../database/models/BannedIP');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('registro')
        .setDescription('Gerencia o sistema de registro via site')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(subcommand =>
            subcommand
                .setName('criar')
                .setDescription('Cria mensagem de registro no canal atual')
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('ips-banidos')
                .setDescription('Lista todos os IPs banidos')
                .addIntegerOption(option =>
                    option
                        .setName('pagina')
                        .setDescription('Página a visualizar')
                        .setMinValue(1)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('banir-ip')
                .setDescription('Bane um IP')
                .addStringOption(option =>
                    option
                        .setName('ip')
                        .setDescription('IP a ser banido')
                        .setRequired(true)
                )
                .addStringOption(option =>
                    option
                        .setName('motivo')
                        .setDescription('Motivo do banimento')
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('desbanir-ip')
                .setDescription('Remove banimento de um IP')
                .addStringOption(option =>
                    option
                        .setName('ip')
                        .setDescription('IP a ser desbanido')
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('logs')
                .setDescription('Visualiza logs de registro')
                .addUserOption(option =>
                    option
                        .setName('usuario')
                        .setDescription('Filtrar por usuário')
                )
                .addIntegerOption(option =>
                    option
                        .setName('pagina')
                        .setDescription('Página a visualizar')
                        .setMinValue(1)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('dados')
                .setDescription('Visualiza dados de um registro específico')
                .addStringOption(option =>
                    option
                        .setName('codigo')
                        .setDescription('Código do registro')
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('anti-vpn')
                .setDescription('Ativa/desativa verificação de VPN')
                .addStringOption(option =>
                    option
                        .setName('status')
                        .setDescription('Status (on/off)')
                        .setRequired(true)
                        .addChoices(
                            { name: 'Ativar', value: 'on' },
                            { name: 'Desativar', value: 'off' }
                        )
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('bloqueador')
                .setDescription('Ativa/desativa bloqueador de provedor')
                .addStringOption(option =>
                    option
                        .setName('status')
                        .setDescription('Status (on/off)')
                        .setRequired(true)
                        .addChoices(
                            { name: 'Ativar', value: 'on' },
                            { name: 'Desativar', value: 'off' }
                        )
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('provedores')
                .setDescription('Gerencia provedores bloqueados')
                .addStringOption(option =>
                    option
                        .setName('acao')
                        .setDescription('Ação a realizar')
                        .setRequired(true)
                        .addChoices(
                            { name: 'Listar', value: 'listar' },
                            { name: 'Adicionar', value: 'adicionar' },
                            { name: 'Remover', value: 'remover' }
                        )
                )
                .addStringOption(option =>
                    option
                        .setName('provedor')
                        .setDescription('Nome do provedor')
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('url')
                .setDescription('Define URL do site de registro')
                .addStringOption(option =>
                    option
                        .setName('url')
                        .setDescription('URL completa do site')
                        .setRequired(true)
                )
        ),
    async execute(interaction, client) {
        const subcommand = interaction.options.getSubcommand();
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const settings = await RegistroSettings.get(interaction.guild.id);
        const webUrl = settings.web_url || process.env.WEB_URL || 'http://localhost:3000';

        switch (subcommand) {
            case 'criar':
                await handleCriar(interaction, client, webUrl);
                break;
            case 'ips-banidos':
                await handleIPsBanidos(interaction);
                break;
            case 'banir-ip':
                await handleBanirIP(interaction);
                break;
            case 'desbanir-ip':
                await handleDesbanirIP(interaction);
                break;
            case 'logs':
                await handleLogs(interaction);
                break;
            case 'dados':
                await handleDados(interaction);
                break;
            case 'anti-vpn':
                await handleAntiVPN(interaction);
                break;
            case 'bloqueador':
                await handleBloqueador(interaction);
                break;
            case 'provedores':
                await handleProvedores(interaction);
                break;
            case 'url':
                await handleURL(interaction);
                break;
        }
    }
};

async function handleCriar(interaction, client, webUrl) {
    const registroConfig = await RegistroConfig.get(interaction.guild.id);
    
    if (!registroConfig || !registroConfig.roles || registroConfig.roles.length === 0) {
        return await interaction.reply({
            embeds: [await errorEmbed('Sistema de registro não configurado. Configure os cargos primeiro via /configurar', interaction.guild.id)],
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

    await interaction.reply({ embeds: [embed], components: [row] });
}

async function handleIPsBanidos(interaction) {
    const page = interaction.options.getInteger('pagina') || 1;
    const result = await BannedIP.getAll(page, 10);

    if (result.bannedIPs.length === 0) {
        return await interaction.reply({
            embeds: [await createEmbed({
                title: 'IPs Banidos',
                description: 'Nenhum IP banido encontrado.',
                color: '#3498db'
            }, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
    }

    const fields = result.bannedIPs.map((banned, index) => ({
        name: `${(page - 1) * 10 + index + 1}. ${banned.ip_address}`,
        value: `Motivo: ${banned.reason || 'Sem motivo especificado'}\nBanido em: <t:${Math.floor(new Date(banned.banned_at).getTime() / 1000)}:R>${banned.expires_at ? `\nExpira em: <t:${Math.floor(new Date(banned.expires_at).getTime() / 1000)}:R>` : '\nPermanente'}`,
        inline: false
    }));

    const embed = await createEmbed({
        title: `IPs Banidos (Página ${page}/${result.totalPages})`,
        description: `Total: ${result.total} IP(s) banido(s)`,
        fields: fields,
        color: '#e74c3c'
    }, interaction.guild.id);

    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}

async function handleBanirIP(interaction) {
    const ip = interaction.options.getString('ip');
    const motivo = interaction.options.getString('motivo') || 'Sem motivo especificado';

    await BannedIP.create(ip, motivo, interaction.user.id);
    
    await interaction.reply({
        embeds: [await successEmbed(`IP ${ip} foi banido com sucesso.`, interaction.guild.id)],
        flags: MessageFlags.Ephemeral
    });
}

async function handleDesbanirIP(interaction) {
    const ip = interaction.options.getString('ip');
    
    await BannedIP.delete(ip);
    
    await interaction.reply({
        embeds: [await successEmbed(`IP ${ip} foi desbanido com sucesso.`, interaction.guild.id)],
        flags: MessageFlags.Ephemeral
    });
}

async function handleLogs(interaction) {
    const usuario = interaction.options.getUser('usuario');
    const page = interaction.options.getInteger('pagina') || 1;

    let result;
    if (usuario) {
        const logs = await RegistroLog.getByUserId(usuario.id, 10);
        result = { logs: logs.slice((page - 1) * 10, page * 10), total: logs.length, page, limit: 10, totalPages: Math.ceil(logs.length / 10) };
    } else {
        result = await RegistroLog.getByGuildId(interaction.guild.id, page, 10);
    }

    if (result.logs.length === 0) {
        return await interaction.reply({
            embeds: [await createEmbed({
                title: 'Logs de Registro',
                description: 'Nenhum registro encontrado.',
                color: '#3498db'
            }, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
    }

    const fields = result.logs.map((log, index) => {
        const statusEmoji = log.status === 'success' ? '✅' : log.status === 'blocked' ? '🚫' : '❌';
        return {
            name: `${statusEmoji} ${(result.page - 1) * 10 + index + 1}. <@${log.user_id}>`,
            value: `Status: ${log.status}\nIP: ${log.ip_address || 'N/A'}\nData: <t:${Math.floor(new Date(log.created_at).getTime() / 1000)}:R>${log.blocked_reason ? `\nMotivo: ${log.blocked_reason}` : ''}`,
            inline: false
        };
    });

    const embed = await createEmbed({
        title: `Logs de Registro${usuario ? ` - ${usuario.tag}` : ''} (Página ${result.page}/${result.totalPages})`,
        description: `Total: ${result.total} registro(s)`,
        fields: fields,
        color: '#3498db'
    }, interaction.guild.id);

    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}

async function handleDados(interaction) {
    const codigo = interaction.options.getString('codigo');
    const log = await RegistroLog.getByCode(codigo);

    if (!log) {
        return await interaction.reply({
            embeds: [await errorEmbed('Registro não encontrado para este código.', interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
    }

    const user = await interaction.client.users.fetch(log.user_id).catch(() => null);
    const roles = log.roles_assigned || [];
    const rolesMention = roles.length > 0 ? roles.map(r => `<@&${r}>`).join(', ') : 'Nenhum';

    const embed = await createEmbed({
        title: `Dados do Registro - ${codigo}`,
        description: `Registro realizado em <t:${Math.floor(new Date(log.created_at).getTime() / 1000)}:F>`,
        fields: [
            { name: 'Usuário', value: user ? `${user.tag} (<@${log.user_id}>)` : `<@${log.user_id}>`, inline: true },
            { name: 'Status', value: log.status === 'success' ? '✅ Sucesso' : log.status === 'blocked' ? '🚫 Bloqueado' : '❌ Erro', inline: true },
            { name: 'IP Address', value: log.ip_address || 'N/A', inline: true },
            { name: 'País', value: log.country || 'N/A', inline: true },
            { name: 'Cidade', value: log.city || 'N/A', inline: true },
            { name: 'VPN/Proxy', value: log.is_vpn || log.is_proxy ? `✅ Sim${log.vpn_provider ? ` (${log.vpn_provider})` : ''}` : '❌ Não', inline: true },
            { name: 'Provedor', value: log.provider_name || 'N/A', inline: true },
            { name: 'Cargos Atribuídos', value: rolesMention, inline: false },
            ...(log.blocked_reason ? [{ name: 'Motivo do Bloqueio', value: log.blocked_reason, inline: false }] : [])
        ],
        color: log.status === 'success' ? '#57F287' : '#ED4245'
    }, interaction.guild.id);

    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}

async function handleAntiVPN(interaction) {
    const status = interaction.options.getString('status');
    const enabled = status === 'on';

    await RegistroSettings.update(interaction.guild.id, { antiVpnEnabled: enabled });
    
    await interaction.reply({
        embeds: [await successEmbed(`Anti-VPN ${enabled ? 'ativado' : 'desativado'} com sucesso.`, interaction.guild.id)],
        flags: MessageFlags.Ephemeral
    });
}

async function handleBloqueador(interaction) {
    const status = interaction.options.getString('status');
    const enabled = status === 'on';

    await RegistroSettings.update(interaction.guild.id, { providerBlockerEnabled: enabled });
    
    await interaction.reply({
        embeds: [await successEmbed(`Bloqueador de provedor ${enabled ? 'ativado' : 'desativado'} com sucesso.`, interaction.guild.id)],
        flags: MessageFlags.Ephemeral
    });
}

async function handleProvedores(interaction) {
    const acao = interaction.options.getString('acao');
    const settings = await RegistroSettings.get(interaction.guild.id);
    const blockedProviders = settings.blocked_providers || [];

    if (acao === 'listar') {
        if (blockedProviders.length === 0) {
            return await interaction.reply({
                embeds: [await createEmbed({
                    title: 'Provedores Bloqueados',
                    description: 'Nenhum provedor bloqueado.',
                    color: '#3498db'
                }, interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        const embed = await createEmbed({
            title: 'Provedores Bloqueados',
            description: blockedProviders.map((p, i) => `${i + 1}. ${p}`).join('\n'),
            color: '#3498db'
        }, interaction.guild.id);

        return await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }

    const provedor = interaction.options.getString('provedor');
    if (!provedor) {
        return await interaction.reply({
            embeds: [await errorEmbed('Você precisa fornecer o nome do provedor.', interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
    }

    if (acao === 'adicionar') {
        if (blockedProviders.includes(provedor)) {
            return await interaction.reply({
                embeds: [await errorEmbed('Este provedor já está bloqueado.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        blockedProviders.push(provedor);
        await RegistroSettings.update(interaction.guild.id, { blockedProviders });
        
        return await interaction.reply({
            embeds: [await successEmbed(`Provedor "${provedor}" adicionado à lista de bloqueados.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
    }

    if (acao === 'remover') {
        if (!blockedProviders.includes(provedor)) {
            return await interaction.reply({
                embeds: [await errorEmbed('Este provedor não está bloqueado.', interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }

        const updated = blockedProviders.filter(p => p !== provedor);
        await RegistroSettings.update(interaction.guild.id, { blockedProviders: updated });
        
        return await interaction.reply({
            embeds: [await successEmbed(`Provedor "${provedor}" removido da lista de bloqueados.`, interaction.guild.id)],
            flags: MessageFlags.Ephemeral
        });
    }
}

async function handleURL(interaction) {
    const url = interaction.options.getString('url');
    
    await RegistroSettings.update(interaction.guild.id, { webUrl: url });
    
    await interaction.reply({
        embeds: [await successEmbed(`URL do site configurada para: ${url}`, interaction.guild.id)],
        flags: MessageFlags.Ephemeral
    });
}

