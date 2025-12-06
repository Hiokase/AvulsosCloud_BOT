const axios = require('axios');
require('dotenv').config();

async function checkVPN(ipAddress, userAgent = '', userLanguage = '') {
    const apiKey = process.env.IPQS_API_KEY;
    
    if (!apiKey || apiKey === '') {
        return await checkVPNAlternative(ipAddress);
    }

    try {
        const params = {
            user_agent: userAgent || 'Mozilla/5.0',
            user_language: userLanguage || 'pt-BR',
            strictness: 1,
            allow_public_access_points: 'true',
            lighter_penalties: 'false'
        };

        const queryString = new URLSearchParams(params).toString();
        const url = `https://www.ipqualityscore.com/api/json/ip/${apiKey}/${ipAddress}?${queryString}`;

        const response = await axios.get(url, {
            timeout: 8000,
            headers: {
                'Accept': 'application/json'
            }
        });

        const data = response.data;

        if (!data || data.success === false) {
            return await checkVPNAlternative(ipAddress);
        }

        return {
            isVpn: data.vpn === true || data.proxy === true,
            isProxy: data.proxy === true,
            isTor: data.tor === true,
            provider: data.ISP || data.organization || null,
            country: data.country_code || null,
            city: data.city || null,
            region: data.region || null,
            asn: data.ASN || null,
            fraudScore: data.fraud_score || null
        };
    } catch (error) {
        if (error.code !== 'ENOTFOUND' && error.code !== 'ETIMEDOUT' && error.code !== 'ECONNREFUSED') {
            console.error('Erro ao verificar VPN (IPQualityScore):', error.message);
        }
        
        return await checkVPNAlternative(ipAddress);
    }
}

async function checkVPNAlternative(ipAddress) {
    try {
        const response = await axios.get(`https://ipwho.is/${ipAddress}`, {
            timeout: 8000,
            headers: {
                'Accept': 'application/json'
            }
        });

        const data = response.data;

        if (!data.success) {
            return {
                isVpn: false,
                isProxy: false,
                isTor: false,
                provider: null,
                country: null,
                city: null,
                region: null,
                asn: null
            };
        }

        const security = data.security || {};
        const isVpnOrProxy = security.proxy === true || 
                            security.vpn === true || 
                            security.tor === true ||
                            (data.connection?.isp && data.connection.isp.toLowerCase().includes('vpn'));

        return {
            isVpn: isVpnOrProxy || security.vpn === true,
            isProxy: security.proxy === true,
            isTor: security.tor === true,
            provider: data.connection?.isp || data.connection?.org || null,
            country: data.country_code || null,
            city: data.city || null,
            region: data.region || null,
            asn: data.connection?.asn || null
        };
    } catch (error) {
        if (error.code !== 'ENOTFOUND' && error.code !== 'ETIMEDOUT' && error.code !== 'ECONNREFUSED') {
            console.error('Erro ao verificar VPN (alternativa):', error.message);
        }
        
        return {
            isVpn: false,
            isProxy: false,
            isTor: false,
            provider: null,
            country: null,
            city: null,
            region: null,
            asn: null
        };
    }
}


function isBlockedProvider(provider, blockedProviders) {
    if (!provider || !blockedProviders || blockedProviders.length === 0) {
        return false;
    }

    const providerLower = provider.toLowerCase();
    return blockedProviders.some(blocked => {
        const blockedLower = blocked.toLowerCase();
        console.log(providerLower, blockedLower);
        return providerLower.includes(blockedLower) || blockedLower.includes(providerLower);
    });
}

module.exports = {
    checkVPN,
    checkVPNAlternative,
    isBlockedProvider
};

