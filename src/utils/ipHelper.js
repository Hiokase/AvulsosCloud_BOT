function getClientIP(req) {
    const forwarded = req.headers['x-forwarded-for'];
    if (forwarded) {
        const ips = forwarded.split(',');
        for (const ip of ips) {
            const trimmed = ip.trim();
            if (trimmed && trimmed !== 'unknown' && !trimmed.startsWith('10.')) {
                return trimmed;
            }
        }
    }

    const realIP = req.headers['x-real-ip'];
    if (realIP && realIP !== 'unknown') {
        return realIP;
    }

    const cfConnectingIP = req.headers['cf-connecting-ip'];
    if (cfConnectingIP) {
        return cfConnectingIP;
    }

    const socketIP = req.socket?.remoteAddress;
    if (socketIP) {
        return socketIP;
    }

    const connectionIP = req.connection?.remoteAddress;
    if (connectionIP) {
        return connectionIP;
    }

    if (req.ip && req.ip !== '::1' && req.ip !== '127.0.0.1') {
        return req.ip;
    }

    return '0.0.0.0';
}

function isValidIP(ip) {
    if (!ip) return false;
    
    const ipv4Regex = /^(\d{1,3}\.){3}\d{1,3}$/;
    const ipv6Regex = /^([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/;
    
    return ipv4Regex.test(ip) || ipv6Regex.test(ip);
}

function normalizeIP(ip) {
    if (!ip) return null;
    
    if (ip.startsWith('::ffff:')) {
        return ip.substring(7);
    }
    
    if (ip === '::1') {
        return '127.0.0.1';
    }
    
    return ip;
}

function extractRequestInfo(req) {
    const ipAddress = normalizeIP(getClientIP(req));
    const userAgent = req.headers['user-agent'] || '';
    const acceptLanguage = req.headers['accept-language'] || '';
    const referer = req.headers.referer || req.headers.referrer || '';
    const origin = req.headers.origin || '';
    const accept = req.headers.accept || '';
    const acceptEncoding = req.headers['accept-encoding'] || '';
    const connection = req.headers.connection || '';
    const host = req.headers.host || '';
    
    return {
        ipAddress,
        userAgent,
        acceptLanguage,
        referer,
        origin,
        accept,
        acceptEncoding,
        connection,
        host,
        headers: req.headers
    };
}

module.exports = {
    getClientIP,
    isValidIP,
    normalizeIP,
    extractRequestInfo
};

