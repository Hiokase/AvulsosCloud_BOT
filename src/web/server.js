const express = require('express');
const cors = require('cors');
const path = require('path');
const rateLimit = require('express-rate-limit');
const { getClientIP, normalizeIP, extractRequestInfo } = require('../utils/ipHelper');
const RegistroCode = require('../database/models/RegistroCode');
const BannedIP = require('../database/models/BannedIP');
const RegistroLog = require('../database/models/RegistroLog');
const RegistroSettings = require('../database/models/RegistroSettings');
const { checkVPN, isBlockedProvider } = require('../utils/vpnChecker');
const { getIPInfo } = require('../utils/ipInfo');
const logger = require('../utils/logger');

function createWebServer(client) {
    const app = express();
    const PORT = process.env.PORT || process.env.WEB_PORT || 3000;
    const WEB_URL = process.env.WEB_URL || `http://localhost:${PORT}`;

    app.use(cors());
    app.use(express.json());
    app.use(express.urlencoded({ extended: true }));
    app.use(express.static(path.join(__dirname, 'public')));

    const limiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 100,
        message: 'Muitas requisições deste IP, tente novamente mais tarde.',
        standardHeaders: true,
        legacyHeaders: false,
        keyGenerator: (req) => {
            const ip = normalizeIP(getClientIP(req));
            return ip || req.socket?.remoteAddress || 'unknown';
        }
    });

    app.use('/api/', limiter);

    // Rota para favicon.ico - retorna 204 (No Content) para evitar erro 404
    app.get('/favicon.ico', (req, res) => {
        res.status(204).end();
    });

    app.get('/registro', async (req, res) => {
        try {
            const code = req.query.code;
            if (!code) {
                return res.redirect('/erro?motivo=codigo-invalido');
            }

            const requestInfo = extractRequestInfo(req);
            const { ipAddress, userAgent, acceptLanguage } = requestInfo;

            const registroCode = await RegistroCode.getByCode(code);
            if (!registroCode) {
                return res.redirect('/erro?motivo=codigo-invalido');
            }

            logger.info(`Acesso ao registro: Code=${code}, IP=${ipAddress}, UserAgent=${userAgent.substring(0, 50)}`);

            const ipInfo = await getIPInfo(ipAddress);
            logger.info(`Dados do IP consultados na rota /registro: ${ipAddress} - País: ${ipInfo.country || 'N/A'}, Cidade: ${ipInfo.city || 'N/A'}`);

            await RegistroCode.updateIP(code, ipAddress, userAgent);

            const bannedIP = await BannedIP.get(ipAddress);
            if (bannedIP) {
                await RegistroLog.create({
                    userId: registroCode.user_id,
                    guildId: registroCode.guild_id,
                    code: code,
                    ipAddress: ipAddress,
                    userAgent: userAgent,
                    status: 'blocked',
                    blockedReason: `IP banido: ${bannedIP.reason || 'Sem motivo especificado'}`,
                    country: ipInfo.countryCode,
                    city: ipInfo.city,
                    providerName: ipInfo.isp || ipInfo.organization,
                    ipInfo: ipInfo
                });

                return res.redirect('/erro?motivo=ip-banido');
            }

            const settings = await RegistroSettings.get(registroCode.guild_id);

            if (settings.anti_vpn_enabled) {
                const vpnCheck = await checkVPN(ipAddress, userAgent, acceptLanguage);
                
                if (vpnCheck.isVpn || vpnCheck.isProxy || vpnCheck.isTor) {
                    await RegistroLog.create({
                        userId: registroCode.user_id,
                        guildId: registroCode.guild_id,
                        code: code,
                        ipAddress: ipAddress,
                        userAgent: userAgent,
                        isVpn: vpnCheck.isVpn || ipInfo.isVpn,
                        vpnProvider: vpnCheck.provider || ipInfo.isp,
                        isProxy: vpnCheck.isProxy || ipInfo.isProxy,
                        isTor: vpnCheck.isTor || ipInfo.isTor,
                        country: ipInfo.countryCode || vpnCheck.country,
                        city: ipInfo.city || vpnCheck.city,
                        providerName: ipInfo.isp || ipInfo.organization || vpnCheck.provider,
                        status: 'blocked',
                        blockedReason: `VPN/Proxy/Tor detectado: ${vpnCheck.provider || ipInfo.isp || 'Desconhecido'}`,
                        ipInfo: ipInfo
                    });

                    return res.redirect('/erro?motivo=vpn-detectado');
                }

                if (settings.provider_blocker_enabled && vpnCheck.provider) {
                    const blockedProviders = settings.blocked_providers || [];
                    
                    if (isBlockedProvider(vpnCheck.provider, blockedProviders)) {
                        await RegistroLog.create({
                            userId: registroCode.user_id,
                            guildId: registroCode.guild_id,
                            code: code,
                            ipAddress: ipAddress,
                            userAgent: userAgent,
                            providerName: vpnCheck.provider || ipInfo.isp,
                            country: ipInfo.countryCode || vpnCheck.country,
                            city: ipInfo.city || vpnCheck.city,
                            status: 'blocked',
                            blockedReason: `Provedor bloqueado: ${vpnCheck.provider || ipInfo.isp}`,
                            ipInfo: ipInfo
                        });

                        return res.redirect('/erro?motivo=provedor-bloqueado');
                    }
                }
            }

            res.sendFile(path.join(__dirname, 'public', 'registro.html'));
        } catch (error) {
            logger.error(`Erro na rota /registro: ${error.message}`);
            res.redirect('/erro?motivo=erro-interno');
        }
    });

    app.post('/api/validar-codigo', async (req, res) => {
        try {
            const { code } = req.body;
            const requestInfo = extractRequestInfo(req);
            const { ipAddress, userAgent, acceptLanguage } = requestInfo;

            if (!code) {
                return res.json({ success: false, error: 'Código não fornecido' });
            }

            const registroCode = await RegistroCode.getByCode(code);
            if (!registroCode) {
                return res.json({ success: false, error: 'Código inválido ou expirado' });
            }

            logger.info(`Validação de código: Code=${code}, IP=${ipAddress}`);

            const bannedIP = await BannedIP.get(ipAddress);
            if (bannedIP) {
                await RegistroLog.create({
                    userId: registroCode.user_id,
                    guildId: registroCode.guild_id,
                    code: code,
                    ipAddress: ipAddress,
                    userAgent: userAgent,
                    status: 'blocked',
                    blockedReason: `IP banido: ${bannedIP.reason || 'Sem motivo especificado'}`
                });

                return res.json({ success: false, error: 'Seu IP está banido' });
            }

            const settings = await RegistroSettings.get(registroCode.guild_id);

            if (settings.anti_vpn_enabled) {
                const vpnCheck = await checkVPN(ipAddress, userAgent, acceptLanguage);
                
                if (vpnCheck.isVpn || vpnCheck.isProxy || vpnCheck.isTor) {
                    await RegistroLog.create({
                        userId: registroCode.user_id,
                        guildId: registroCode.guild_id,
                        code: code,
                        ipAddress: ipAddress,
                        userAgent: userAgent,
                        isVpn: vpnCheck.isVpn,
                        vpnProvider: vpnCheck.provider,
                        isProxy: vpnCheck.isProxy,
                        isTor: vpnCheck.isTor,
                        country: vpnCheck.country,
                        city: vpnCheck.city,
                        status: 'blocked',
                        blockedReason: `VPN/Proxy/Tor detectado: ${vpnCheck.provider || 'Desconhecido'}`
                    });

                    return res.json({ success: false, error: 'VPN/Proxy detectado. Desative para continuar.' });
                }

                if (settings.provider_blocker_enabled && vpnCheck.provider) {
                    const blockedProviders = settings.blocked_providers || [];
                    
                    if (isBlockedProvider(vpnCheck.provider, blockedProviders)) {
                        await RegistroLog.create({
                            userId: registroCode.user_id,
                            guildId: registroCode.guild_id,
                            code: code,
                            ipAddress: ipAddress,
                            userAgent: userAgent,
                            providerName: vpnCheck.provider,
                            country: vpnCheck.country,
                            city: vpnCheck.city,
                            status: 'blocked',
                            blockedReason: `Provedor bloqueado: ${vpnCheck.provider}`
                        });

                        return res.json({ success: false, error: 'Provedor bloqueado' });
                    }
                }
            }

            res.json({ success: true, code: code });
        } catch (error) {
            logger.error(`Erro ao validar código: ${error.message}`);
            res.json({ success: false, error: 'Erro ao validar código' });
        }
    });

    app.post('/api/registrar', async (req, res) => {
        let registroCode = null;
        let member = null;
        let rolesAssigned = [];
        let rolesFailed = [];
        
        try {
            const { code } = req.body;
            const requestInfo = extractRequestInfo(req);
            const { ipAddress, userAgent, acceptLanguage, referer } = requestInfo;

            logger.info(`[REGISTRO] Iniciando processo de registro - Code: ${code}, IP: ${ipAddress}`);

            registroCode = await RegistroCode.getByCode(code);
            if (!registroCode) {
                logger.warning(`[REGISTRO] Código não encontrado ou expirado: ${code}`);
                return res.json({ success: false, error: 'Código inválido ou expirado' });
            }

            logger.info(`[REGISTRO] Código válido encontrado - User: ${registroCode.user_id}, Guild: ${registroCode.guild_id}`);

            const ipInfo = await getIPInfo(ipAddress);
            logger.info(`Dados do IP consultados: ${ipAddress} - País: ${ipInfo.country || 'N/A'}, Cidade: ${ipInfo.city || 'N/A'}`);

            const settings = await RegistroSettings.get(registroCode.guild_id);
            const vpnCheck = await checkVPN(ipAddress, userAgent, acceptLanguage);

            const registroConfig = await require('../database/models/RegistroConfig').get(registroCode.guild_id);
            if (!registroConfig || !registroConfig.roles) {
                await RegistroLog.create({
                    userId: registroCode.user_id,
                    guildId: registroCode.guild_id,
                    code: code,
                    ipAddress: ipAddress,
                    userAgent: userAgent,
                    status: 'error',
                    blockedReason: 'Sistema de registro não configurado'
                });

                return res.json({ success: false, error: 'Sistema de registro não configurado' });
            }

            const guild = client.guilds.cache.get(registroCode.guild_id);
            if (!guild) {
                await RegistroLog.create({
                    userId: registroCode.user_id,
                    guildId: registroCode.guild_id,
                    code: code,
                    ipAddress: ipAddress,
                    userAgent: userAgent,
                    status: 'error',
                    blockedReason: 'Servidor não encontrado'
                });

                return res.json({ success: false, error: 'Servidor não encontrado' });
            }

            const member = await guild.members.fetch(registroCode.user_id).catch(() => null);
            if (!member) {
                await RegistroLog.create({
                    userId: registroCode.user_id,
                    guildId: registroCode.guild_id,
                    code: code,
                    ipAddress: ipAddress,
                    userAgent: userAgent,
                    status: 'error',
                    blockedReason: 'Membro não encontrado no servidor'
                });

                return res.json({ success: false, error: 'Membro não encontrado' });
            }

            logger.info(`[REGISTRO] Buscando cargos - IDs configurados: ${registroConfig.roles.join(', ')}`);
            const roles = registroConfig.roles.map(roleId => {
                const role = guild.roles.cache.get(roleId);
                if (!role) {
                    logger.warning(`[REGISTRO] Cargo não encontrado no cache: ${roleId}`);
                }
                return role;
            }).filter(role => role);
            
            logger.info(`[REGISTRO] Cargos válidos encontrados: ${roles.length} de ${registroConfig.roles.length} - Nomes: ${roles.map(r => r.name).join(', ')}`);
            
            if (roles.length === 0) {
                logger.error(`[REGISTRO] Nenhum cargo válido encontrado para atribuir`);
                await RegistroLog.create({
                    userId: registroCode.user_id,
                    guildId: registroCode.guild_id,
                    code: code,
                    ipAddress: ipAddress,
                    userAgent: userAgent,
                    status: 'error',
                    blockedReason: 'Nenhum cargo válido encontrado para atribuir'
                });

                return res.json({ success: false, error: 'Nenhum cargo válido encontrado' });
            }

            // Adiciona cargos um por um para evitar erro "Received one or more errors"
            logger.info(`[REGISTRO] Iniciando atribuição de ${roles.length} cargo(s) ao usuário ${member.user.tag}`);
            for (const role of roles) {
                try {
                    logger.info(`[REGISTRO] Tentando adicionar cargo: ${role.name} (${role.id})`);
                    await member.roles.add(role);
                    rolesAssigned.push(role.id);
                    logger.success(`[REGISTRO] Cargo adicionado com sucesso: ${role.name} (${role.id})`);
                } catch (error) {
                    logger.error(`[REGISTRO] Erro ao adicionar cargo ${role.name} (${role.id}): ${error.message} - Code: ${error.code} - Stack: ${error.stack}`);
                    rolesFailed.push({ roleId: role.id, roleName: role.name, error: error.message, code: error.code });
                }
            }
            
            logger.info(`[REGISTRO] Resultado da atribuição - Sucesso: ${rolesAssigned.length}, Falhas: ${rolesFailed.length}`);

            if (rolesAssigned.length === 0) {
                await RegistroLog.create({
                    userId: registroCode.user_id,
                    guildId: registroCode.guild_id,
                    code: code,
                    ipAddress: ipAddress,
                    userAgent: userAgent,
                    isVpn: vpnCheck.isVpn,
                    vpnProvider: vpnCheck.provider,
                    isProxy: vpnCheck.isProxy,
                    country: vpnCheck.country,
                    city: vpnCheck.city,
                    rolesAssigned: [],
                    status: 'error',
                    blockedReason: `Erro ao atribuir cargos: ${rolesFailed.map(f => f.error).join('; ')}`
                });

                return res.json({ success: false, error: 'Erro ao atribuir cargos. Verifique as permissões do bot.' });
            }

            if (rolesFailed.length > 0) {
                logger.warning(`Alguns cargos falharam ao serem atribuídos ao usuário ${member.user.tag}: ${rolesFailed.map(f => `${f.roleName} (${f.error})`).join(', ')}`);
            }

            const guildConfig = await require('../utils/getConfig').getGuildConfig(registroCode.guild_id);
            const roleToRemove = guildConfig?.roles?.autoRole;
            if (roleToRemove) {
                try {
                    logger.info(`[REGISTRO] Tentando remover autoRole: ${roleToRemove}`);
                    const roleToRemoveInstance = guild.roles.cache.get(roleToRemove);
                    if (roleToRemoveInstance) {
                        await member.roles.remove(roleToRemoveInstance);
                        logger.success(`[REGISTRO] AutoRole removido com sucesso: ${roleToRemoveInstance.name}`);
                    } else {
                        logger.warning(`[REGISTRO] AutoRole não encontrado no cache: ${roleToRemove}`);
                    }
                } catch (error) {
                    logger.warning(`[REGISTRO] Erro ao remover autoRole: ${error.message}`);
                }
            }

            try {
                logger.info(`[REGISTRO] Marcando código como usado: ${code}`);
                await RegistroCode.markAsUsed(code);
                logger.success(`[REGISTRO] Código marcado como usado com sucesso`);
            } catch (error) {
                logger.error(`[REGISTRO] Erro ao marcar código como usado: ${error.message}`);
                // Não retorna erro aqui, pois os cargos já foram atribuídos
            }

            try {
                logger.info(`[REGISTRO] Criando log de registro`);
                await RegistroLog.create({
                    userId: registroCode.user_id,
                    guildId: registroCode.guild_id,
                    code: code,
                    ipAddress: ipAddress,
                    userAgent: userAgent,
                    isVpn: vpnCheck.isVpn || ipInfo.isVpn,
                    vpnProvider: vpnCheck.provider || ipInfo.isp,
                    isProxy: vpnCheck.isProxy || ipInfo.isProxy,
                    isTor: vpnCheck.isTor || ipInfo.isTor,
                    country: ipInfo.countryCode || vpnCheck.country,
                    city: ipInfo.city || vpnCheck.city,
                    providerName: ipInfo.isp || ipInfo.organization || vpnCheck.provider,
                    rolesAssigned: rolesAssigned,
                    status: 'success',
                    ipInfo: ipInfo
                });
                logger.success(`[REGISTRO] Log criado com sucesso`);
            } catch (error) {
                logger.error(`[REGISTRO] Erro ao criar log: ${error.message}`);
                // Não retorna erro aqui, pois o registro já foi processado
            }

            const { createEmbed } = require('../utils/embeds');
            const timestamp = Math.floor(Date.now() / 1000);
            const vpnStatus = (vpnCheck.isVpn || vpnCheck.isProxy || vpnCheck.isTor || ipInfo.isVpn || ipInfo.isProxy || ipInfo.isTor)
                ? `⚠️ Sim${(vpnCheck.provider || ipInfo.isp) ? ` (${vpnCheck.provider || ipInfo.isp})` : ''}` 
                : '✅ Não';
            
            const refererValue = referer || 'Direto';
            const acceptLanguageValue = acceptLanguage || 'N/A';
            const fraudScoreText = vpnCheck.fraudScore !== null && vpnCheck.fraudScore !== undefined 
                ? `${vpnCheck.fraudScore}/100` 
                : 'N/A';
            
            const locationInfo = [];
            if (ipInfo.country) locationInfo.push(ipInfo.country);
            if (ipInfo.region) locationInfo.push(ipInfo.region);
            if (ipInfo.city) locationInfo.push(ipInfo.city);
            const locationText = locationInfo.length > 0 ? locationInfo.join(', ') : 'N/A';
            
            const coordinatesText = (ipInfo.latitude && ipInfo.longitude) 
                ? `${ipInfo.latitude}, ${ipInfo.longitude}` 
                : 'N/A';
            
            const fields = [
                { name: '👤 Usuário', value: `${member.user.tag}\n<@${member.user.id}>`, inline: true },
                { name: '📅 Data/Hora', value: `<t:${timestamp}:F>\n<t:${timestamp}:R>`, inline: true },
                { name: '🔑 Código', value: `\`${code}\``, inline: true },
                { name: '🌐 IP Address', value: ipAddress || 'N/A', inline: true },
                { name: '🌍 Localização', value: locationText, inline: true },
                { name: '🗺️ Coordenadas', value: coordinatesText, inline: true },
                { name: '🔒 VPN/Proxy/Tor', value: vpnStatus, inline: true },
                { name: '📡 Provedor/ISP', value: ipInfo.isp || ipInfo.organization || vpnCheck.provider || 'N/A', inline: true },
                { name: '🏢 Organização', value: ipInfo.organization || ipInfo.asnName || 'N/A', inline: true },
                { name: '🔢 ASN', value: ipInfo.asn || 'N/A', inline: true },
                { name: '⏰ Fuso Horário', value: ipInfo.timezone || 'N/A', inline: true },
                { name: '💱 Moeda', value: ipInfo.currency ? `${ipInfo.currencySymbol || ''} ${ipInfo.currencyName || ipInfo.currency}` : 'N/A', inline: true },
                { name: '📊 Fraud Score', value: fraudScoreText, inline: true },
                { name: '💻 User-Agent', value: userAgent ? userAgent.substring(0, 100) : 'N/A', inline: false },
                { name: '🌐 Idioma', value: acceptLanguageValue.split(',')[0] || 'N/A', inline: true },
                { name: '🔗 Referer', value: refererValue !== 'Direto' ? refererValue.substring(0, 80) : refererValue, inline: true },
                { name: '👥 Cargos Recebidos', value: roles.filter(r => rolesAssigned.includes(r.id)).map(role => `• ${role.name}`).join('\n') || 'Nenhum', inline: false }
            ];
            
            const registroEmbed = await createEmbed({
                title: '✅ Registro Realizado com Sucesso!',
                description: `O usuário **${member.user.tag}** se registrou via site.`,
                color: '#22C55E',
                fields: fields
            }, registroCode.guild_id);

            try {
                const logChannel = guild.channels.cache.get(guildConfig?.channels?.registroLog);
                if (logChannel) {
                    logger.info(`[REGISTRO] Enviando embed para canal de log: ${logChannel.id}`);
                    await logChannel.send({ embeds: [registroEmbed] });
                    logger.success(`[REGISTRO] Embed enviado para canal de log com sucesso`);
                } else {
                    logger.warning(`[REGISTRO] Canal de log não encontrado: ${guildConfig?.channels?.registroLog}`);
                }
            } catch (error) {
                logger.error(`[REGISTRO] Erro ao enviar embed para canal de log: ${error.message}`);
            }

            try {
                logger.info(`[REGISTRO] Criando embed de DM para usuário`);
                const userDMEmbed = await createEmbed({
                    title: '✅ Registro Realizado com Sucesso!',
                    description: `Parabéns! Você foi registrado com sucesso no servidor **${guild.name}**!\n\n**Cargos recebidos:**\n${roles.filter(r => rolesAssigned.includes(r.id)).map(role => `• ${role.name}`).join('\n')}`,
                    color: '#57F287',
                    fields: [
                        { name: '🌐 Servidor', value: guild.name, inline: true },
                        { name: '📅 Data', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true }
                    ]
                }, registroCode.guild_id);

                const userDMChannel = await member.user.createDM().catch(() => null);
                if (userDMChannel) {
                    logger.info(`[REGISTRO] Enviando DM para usuário: ${member.user.tag}`);
                    await userDMChannel.send({ embeds: [userDMEmbed] });
                    logger.success(`[REGISTRO] DM enviada com sucesso`);
                } else {
                    logger.warning(`[REGISTRO] Não foi possível criar DM para ${member.user.tag}`);
                }
            } catch (error) {
                logger.warning(`[REGISTRO] Erro ao enviar DM de confirmação para ${member.user.tag}: ${error.message}`);
            }

            logger.success(`[REGISTRO] Processo de registro concluído com sucesso - User: ${member.user.tag}, Cargos: ${rolesAssigned.length}`);
            res.json({ success: true, message: 'Registro realizado com sucesso!', userId: registroCode.user_id });
        } catch (error) {
            logger.error(`[REGISTRO] Erro crítico ao finalizar registro: ${error.message}`);
            logger.error(`[REGISTRO] Stack trace: ${error.stack}`);
            logger.error(`[REGISTRO] Detalhes - Code: ${code}, User: ${registroCode?.user_id || 'N/A'}, Cargos atribuídos: ${rolesAssigned.length}, Cargos falhados: ${rolesFailed.length}`);
            
            // Tenta criar log de erro
            try {
                if (registroCode) {
                    await RegistroLog.create({
                        userId: registroCode.user_id,
                        guildId: registroCode.guild_id,
                        code: code || 'N/A',
                        ipAddress: ipAddress || 'N/A',
                        userAgent: userAgent || 'N/A',
                        rolesAssigned: rolesAssigned,
                        status: 'error',
                        blockedReason: `Erro crítico: ${error.message}`
                    });
                }
            } catch (logError) {
                logger.error(`[REGISTRO] Erro ao criar log de erro: ${logError.message}`);
            }
            
            res.json({ success: false, error: `Erro ao finalizar registro: ${error.message}` });
        }
    });

    app.get('/sucesso', (req, res) => {
        res.sendFile(path.join(__dirname, 'public', 'sucesso.html'));
    });

    app.get('/erro', (req, res) => {
        res.sendFile(path.join(__dirname, 'public', 'erro.html'));
    });

    const server = app.listen(PORT, '0.0.0.0', () => {
        logger.success(`Servidor web iniciado na porta ${PORT}`);
        logger.info(`URL do site: ${WEB_URL}`);
    });

    return { app, server };
}

module.exports = { createWebServer };

