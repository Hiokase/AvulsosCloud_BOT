const { AttachmentBuilder } = require('discord.js');

function escapeHtml(text) {
    if (!text) return '';
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function formatTimestamp(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
}

function generateTranscriptHTML(messages, ticketData, guild) {
    const ticketUser = guild.members.cache.get(ticketData.user_id)?.user || { tag: 'Usuário Desconhecido', id: ticketData.user_id };
    const ticketType = ticketData.type || 'Não especificado';
    const createdAt = new Date(ticketData.created_at).toLocaleString('pt-BR');
    const closedAt = new Date().toLocaleString('pt-BR');

    let messagesHTML = '';
    
    messages.forEach((message) => {
        if (message.author.bot && message.author.id === guild.client.user.id && message.embeds.length > 0) {
            
            return;
        }

        const author = message.author;
        const authorName = escapeHtml(author.tag);
        const authorAvatar = author.displayAvatarURL({ format: 'png', size: 64 });
        const content = escapeHtml(message.content || '*Sem conteúdo*');
        const timestamp = formatTimestamp(message.createdTimestamp);
        
        let attachmentsHTML = '';
        if (message.attachments.size > 0) {
            attachmentsHTML = '<div class="attachments">';
            message.attachments.forEach(attachment => {
                const url = escapeHtml(attachment.url);
                const name = escapeHtml(attachment.name);
                if (attachment.contentType?.startsWith('image/')) {
                    attachmentsHTML += `<div class="attachment"><img src="${url}" alt="${name}" /></div>`;
                } else {
                    attachmentsHTML += `<div class="attachment"><a href="${url}" target="_blank">📎 ${name}</a></div>`;
                }
            });
            attachmentsHTML += '</div>';
        }

        let embedsHTML = '';
        if (message.embeds.length > 0) {
            embedsHTML = '<div class="embeds">';
            message.embeds.forEach(embed => {
                embedsHTML += '<div class="embed">';
                if (embed.title) embedsHTML += `<div class="embed-title">${escapeHtml(embed.title)}</div>`;
                if (embed.description) embedsHTML += `<div class="embed-description">${escapeHtml(embed.description)}</div>`;
                if (embed.fields && embed.fields.length > 0) {
                    embedsHTML += '<div class="embed-fields">';
                    embed.fields.forEach(field => {
                        embedsHTML += `<div class="embed-field"><strong>${escapeHtml(field.name)}</strong><br>${escapeHtml(field.value)}</div>`;
                    });
                    embedsHTML += '</div>';
                }
                if (embed.footer) embedsHTML += `<div class="embed-footer">${escapeHtml(embed.footer.text)}</div>`;
                embedsHTML += '</div>';
            });
            embedsHTML += '</div>';
        }

        messagesHTML += `
            <div class="message">
                <img class="avatar" src="${authorAvatar}" alt="${authorName}" />
                <div class="message-content">
                    <div class="message-header">
                        <span class="author ${author.bot ? 'bot' : ''}">${authorName}</span>
                        <span class="timestamp">${timestamp}</span>
                    </div>
                    <div class="message-body">${content}</div>
                    ${attachmentsHTML}
                    ${embedsHTML}
                </div>
            </div>
        `;
    });

    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Transcript - Ticket #${ticketData.id}</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: #36393f;
            color: #dcddde;
            padding: 20px;
            line-height: 1.6;
        }
        
        .container {
            max-width: 1200px;
            margin: 0 auto;
            background: #2f3136;
            border-radius: 8px;
            padding: 30px;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
        }
        
        .header {
            border-bottom: 2px solid #7289da;
            padding-bottom: 20px;
            margin-bottom: 30px;
        }
        
        .header h1 {
            color: #7289da;
            font-size: 28px;
            margin-bottom: 15px;
        }
        
        .ticket-info {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
            gap: 15px;
            margin-top: 15px;
        }
        
        .info-item {
            background: #36393f;
            padding: 12px;
            border-radius: 4px;
        }
        
        .info-label {
            color: #b9bbbe;
            font-size: 12px;
            text-transform: uppercase;
            margin-bottom: 5px;
        }
        
        .info-value {
            color: #ffffff;
            font-size: 14px;
            font-weight: 500;
        }
        
        .messages-container {
            margin-top: 30px;
        }
        
        .message {
            display: flex;
            padding: 15px;
            margin-bottom: 10px;
            background: #36393f;
            border-radius: 4px;
            transition: background 0.2s;
        }
        
        .message:hover {
            background: #40444b;
        }
        
        .avatar {
            width: 40px;
            height: 40px;
            border-radius: 50%;
            margin-right: 15px;
            flex-shrink: 0;
        }
        
        .message-content {
            flex: 1;
        }
        
        .message-header {
            display: flex;
            align-items: center;
            gap: 10px;
            margin-bottom: 5px;
        }
        
        .author {
            font-weight: 600;
            color: #ffffff;
        }
        
        .author.bot {
            color: #7289da;
        }
        
        .timestamp {
            color: #72767d;
            font-size: 12px;
        }
        
        .message-body {
            color: #dcddde;
            word-wrap: break-word;
            white-space: pre-wrap;
        }
        
        .attachments {
            margin-top: 10px;
        }
        
        .attachment {
            margin-top: 5px;
        }
        
        .attachment img {
            max-width: 400px;
            border-radius: 4px;
            margin-top: 5px;
        }
        
        .attachment a {
            color: #00aff4;
            text-decoration: none;
        }
        
        .attachment a:hover {
            text-decoration: underline;
        }
        
        .embeds {
            margin-top: 10px;
        }
        
        .embed {
            background: #2f3136;
            border-left: 4px solid #7289da;
            padding: 12px;
            border-radius: 4px;
            margin-top: 5px;
        }
        
        .embed-title {
            color: #ffffff;
            font-weight: 600;
            margin-bottom: 5px;
        }
        
        .embed-description {
            color: #dcddde;
            margin-top: 5px;
        }
        
        .embed-fields {
            margin-top: 10px;
        }
        
        .embed-field {
            margin-top: 8px;
            color: #dcddde;
        }
        
        .embed-footer {
            margin-top: 10px;
            color: #72767d;
            font-size: 12px;
        }
        
        .footer {
            margin-top: 40px;
            padding-top: 20px;
            border-top: 2px solid #36393f;
            text-align: center;
            color: #72767d;
            font-size: 12px;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>📋 Transcript do Ticket</h1>
            <div class="ticket-info">
                <div class="info-item">
                    <div class="info-label">ID do Ticket</div>
                    <div class="info-value">#${ticketData.id}</div>
                </div>
                <div class="info-item">
                    <div class="info-label">Usuário</div>
                    <div class="info-value">${escapeHtml(ticketUser.tag)}</div>
                </div>
                <div class="info-item">
                    <div class="info-label">Tipo</div>
                    <div class="info-value">${escapeHtml(ticketType)}</div>
                </div>
                <div class="info-item">
                    <div class="info-label">Criado em</div>
                    <div class="info-value">${createdAt}</div>
                </div>
                <div class="info-item">
                    <div class="info-label">Fechado em</div>
                    <div class="info-value">${closedAt}</div>
                </div>
                <div class="info-item">
                    <div class="info-label">Total de Mensagens</div>
                    <div class="info-value">${messages.length}</div>
                </div>
            </div>
        </div>
        
        <div class="messages-container">
            ${messagesHTML}
        </div>
        
        <div class="footer">
            <p>Transcript gerado automaticamente pelo bot</p>
            <p>Servidor: ${escapeHtml(guild.name)}</p>
        </div>
    </div>
</body>
</html>`;

    return html;
}

async function createTranscriptFile(messages, ticketData, guild) {
    const html = generateTranscriptHTML(messages, ticketData, guild);
    const buffer = Buffer.from(html, 'utf-8');
    const fileName = `ticket-${ticketData.id}-${Date.now()}.html`;
    
    return new AttachmentBuilder(buffer, { name: fileName });
}

module.exports = { createTranscriptFile, generateTranscriptHTML };

