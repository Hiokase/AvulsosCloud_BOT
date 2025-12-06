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
        try {
            const { code } = req.body;
            const requestInfo = extractRequestInfo(req);
            const { ipAddress, userAgent, acceptLanguage, referer } = requestInfo;

            const registroCode = await RegistroCode.getByCode(code);
            if (!registroCode) {
                return res.json({ success: false, error: 'Código inválido ou expirado' });
            }

            logger.info(`Tentativa de registro: Code=${code}, IP=${ipAddress}, User=${registroCode.user_id}`);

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

            const roles = registroConfig.roles.map(roleId => guild.roles.cache.get(roleId)).filter(role => role);
            
            try {
                await member.roles.add(roles);
            } catch (error) {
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
                    blockedReason: `Erro ao atribuir cargos: ${error.message}`
                });

                return res.json({ success: false, error: 'Erro ao atribuir cargos' });
            }

            const guildConfig = await require('../utils/getConfig').getGuildConfig(registroCode.guild_id);
            const roleToRemove = guildConfig?.roles?.autoRole;
            if (roleToRemove) {
                const roleToRemoveInstance = guild.roles.cache.get(roleToRemove);
                if (roleToRemoveInstance) {
                    await member.roles.remove(roleToRemoveInstance).catch(() => {});
                }
            }

            await RegistroCode.markAsUsed(code);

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
                rolesAssigned: roles.map(r => r.id),
                status: 'success',
                ipInfo: ipInfo
            });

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
                { name: '👥 Cargos Recebidos', value: roles.map(role => `• ${role.name}`).join('\n') || 'Nenhum', inline: false }
            ];
            
            const registroEmbed = await createEmbed({
                title: '✅ Registro Realizado com Sucesso!',
                description: `O usuário **${member.user.tag}** se registrou via site.`,
                color: '#22C55E',
                fields: fields
            }, registroCode.guild_id);

            const logChannel = guild.channels.cache.get(guildConfig?.channels?.registroLog);
            if (logChannel) {
                await logChannel.send({ embeds: [registroEmbed] }).catch(() => {});
            }

            try {
                const userDMEmbed = await createEmbed({
                    title: '✅ Registro Realizado com Sucesso!',
                    description: `Parabéns! Você foi registrado com sucesso no servidor **${guild.name}**!\n\n**Cargos recebidos:**\n${roles.map(role => `• ${role.name}`).join('\n')}`,
                    color: '#57F287',
                    fields: [
                        { name: '🌐 Servidor', value: guild.name, inline: true },
                        { name: '📅 Data', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true }
                    ]
                }, registroCode.guild_id);

                const userDMChannel = await member.user.createDM().catch(() => null);
                if (userDMChannel) {
                    await userDMChannel.send({ embeds: [userDMEmbed] }).catch(() => {});
                }
            } catch (error) {
                logger.warning(`Não foi possível enviar DM de confirmação para ${member.user.tag}: ${error.message}`);
            }

            res.json({ success: true, message: 'Registro realizado com sucesso!', userId: registroCode.user_id });
        } catch (error) {
            logger.error(`Erro ao finalizar registro: ${error.message}`);
            res.json({ success: false, error: 'Erro ao finalizar registro' });
        }
    });

    app.get('/sucesso', (req, res) => {
        res.sendFile(path.join(__dirname, 'public', 'sucesso.html'));
    });

    app.get('/erro', (req, res) => {
        res.sendFile(path.join(__dirname, 'public', 'erro.html'));
    });

    // Render requer binding em 0.0.0.0 para receber requisições
    const server = app.listen(PORT, '0.0.0.0', () => {
        logger.success(`Servidor web iniciado na porta ${PORT}`);
        logger.info(`URL do site: ${WEB_URL}`);
    });

    return { app, server };
}

module.exports = { createWebServer };

