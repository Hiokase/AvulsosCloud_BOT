const colors = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m'
};

function formatTime() {
    return new Date().toLocaleString('pt-BR');
}

function log(level, message, color = colors.reset) {
    const timestamp = formatTime();
    console.log(`${color}[${timestamp}] [${level}]${colors.reset} ${message}`);
}

module.exports = {
    info: (message) => log('INFO', message, colors.cyan),
    success: (message) => log('SUCCESS', message, colors.green),
    warning: (message) => log('WARNING', message, colors.yellow),
    error: (message) => log('ERROR', message, colors.red),
    debug: (message) => log('DEBUG', message, colors.magenta)
};

