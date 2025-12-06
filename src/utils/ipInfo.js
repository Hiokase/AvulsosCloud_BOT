const axios = require('axios');
const logger = require('./logger');

async function getIPInfo(ipAddress) {
    try {
        const response = await axios.get(`https://ipwho.is/${ipAddress}`, {
            timeout: 8000,
            headers: {
                'Accept': 'application/json'
            }
        });

        const data = response.data;

        if (!data || !data.success) {
            return await getIPInfoAlternative(ipAddress);
        }

        const security = data.security || {};
        const connection = data.connection || {};

        return {
            ip: data.ip || ipAddress,
            type: data.type || null,
            continent: data.continent || null,
            country: data.country || null,
            countryCode: data.country_code || null,
            countryFlag: data.country_flag || null,
            region: data.region || null,
            city: data.city || null,
            latitude: data.latitude || null,
            longitude: data.longitude || null,
            postal: data.postal || null,
            callingCode: data.calling_code || null,
            timezone: data.timezone?.name || null,
            timezoneAbbreviation: data.timezone?.abbr || null,
            timezoneOffset: data.timezone?.offset || null,
            isp: connection.isp || null,
            organization: connection.org || null,
            asn: connection.asn || null,
            asnName: connection.asn_name || null,
            isVpn: security.vpn === true,
            isProxy: security.proxy === true,
            isTor: security.tor === true,
            isRelay: security.relay === true,
            currency: data.currency || null,
            currencySymbol: data.currency_symbol || null,
            currencyName: data.currency_name || null
        };
    } catch (error) {
        if (error.code !== 'ENOTFOUND' && error.code !== 'ETIMEDOUT' && error.code !== 'ECONNREFUSED') {
            logger.error(`Erro ao buscar informações do IP (ipwho.is): ${error.message}`);
        }
        
        return await getIPInfoAlternative(ipAddress);
    }
}

async function getIPInfoAlternative(ipAddress) {
    try {
        const response = await axios.get(`http://ip-api.com/json/${ipAddress}?fields=status,message,continent,continentCode,country,countryCode,region,regionName,city,zip,lat,lon,timezone,currency,isp,org,as,asname,query,proxy,hosting`, {
            timeout: 8000,
            headers: {
                'Accept': 'application/json'
            }
        });

        const data = response.data;

        if (!data || data.status === 'fail') {
            return getDefaultIPInfo(ipAddress);
        }

        return {
            ip: data.query || ipAddress,
            type: null,
            continent: data.continent || null,
            country: data.country || null,
            countryCode: data.countryCode || null,
            countryFlag: null,
            region: data.regionName || null,
            city: data.city || null,
            latitude: data.lat || null,
            longitude: data.lon || null,
            postal: data.zip || null,
            callingCode: null,
            timezone: data.timezone || null,
            timezoneAbbreviation: null,
            timezoneOffset: null,
            isp: data.isp || null,
            organization: data.org || null,
            asn: data.as || null,
            asnName: data.asname || null,
            isVpn: data.proxy === true,
            isProxy: data.proxy === true,
            isTor: false,
            isRelay: data.hosting === true,
            currency: data.currency || null,
            currencySymbol: null,
            currencyName: null
        };
    } catch (error) {
        if (error.code !== 'ENOTFOUND' && error.code !== 'ETIMEDOUT' && error.code !== 'ECONNREFUSED') {
            logger.error(`Erro ao buscar informações do IP (ip-api.com): ${error.message}`);
        }
        
        return getDefaultIPInfo(ipAddress);
    }
}

function getDefaultIPInfo(ipAddress) {
    return {
        ip: ipAddress,
        type: null,
        continent: null,
        country: null,
        countryCode: null,
        countryFlag: null,
        region: null,
        city: null,
        latitude: null,
        longitude: null,
        postal: null,
        callingCode: null,
        timezone: null,
        timezoneAbbreviation: null,
        timezoneOffset: null,
        isp: null,
        organization: null,
        asn: null,
        asnName: null,
        isVpn: false,
        isProxy: false,
        isTor: false,
        isRelay: false,
        currency: null,
        currencySymbol: null,
        currencyName: null
    };
}

module.exports = {
    getIPInfo
};

