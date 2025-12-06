const { EmbedBuilder } = require('discord.js');
const { getGuildConfig, getDefaultConfig } = require('./getConfig');

async function createEmbed(data = {}, guildId = null) {
    const config = guildId ? await getGuildConfig(guildId) : getDefaultConfig();
    
    const footerText = data.footer?.text || config.footer?.text || 'By Hokase - Todos os direitos reservados';
    let footerIconURL = data.footer?.iconURL || config.footer?.iconURL || null;
    
    if (footerIconURL && typeof footerIconURL === 'string') {
        footerIconURL = footerIconURL.trim();
        if (!footerIconURL || footerIconURL === '') {
            footerIconURL = null;
        }
    } else {
        footerIconURL = null;
    }
    
    const embed = new EmbedBuilder()
        .setColor(data.color || config.colors?.primary || '#3498db')
        .setTimestamp();
    
    if (footerText && footerText.trim()) {
        const footerObj = { text: footerText.trim() };
        if (footerIconURL) {
            footerObj.iconURL = footerIconURL;
        }
        embed.setFooter(footerObj);
    }

    if (data.title) embed.setTitle(data.title);
    if (data.description) {
        embed.setDescription(data.description);
    } else {
        embed.setDescription(' ');
    }
    if (data.author) {
        if (typeof data.author === 'object') {
            embed.setAuthor(data.author);
        } else {
            embed.setAuthor({ name: data.author });
        }
    }
    if (data.thumbnail) embed.setThumbnail(data.thumbnail);
    if (data.image) {
        if (typeof data.image === 'object') {
            embed.setImage(data.image.url || data.image);
        } else {
            embed.setImage(data.image);
        }
    }
    if (data.fields) embed.addFields(data.fields);

    return embed;
}

async function successEmbed(description, guildId = null) {
    const config = guildId ? await getGuildConfig(guildId) : getDefaultConfig();
    return createEmbed({
        color: config.colors.success,
        description: `✅ ${description}`
    }, guildId);
}

async function errorEmbed(description, guildId = null) {
    const config = guildId ? await getGuildConfig(guildId) : getDefaultConfig();
    return createEmbed({
        color: config.colors.error,
        description: `❌ ${description}`
    }, guildId);
}

async function warningEmbed(description, guildId = null) {
    const config = guildId ? await getGuildConfig(guildId) : getDefaultConfig();
    return createEmbed({
        color: config.colors.warning,
        description: `⚠️ ${description}`
    }, guildId);
}

module.exports = { createEmbed, successEmbed, errorEmbed, warningEmbed };
