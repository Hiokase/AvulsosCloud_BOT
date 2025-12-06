function setupCollectors(client, mensagemRegistro, roles) {
    client.registroMessages.set(mensagemRegistro.id, {
        message: mensagemRegistro,
        roles: roles
    });
}

module.exports = { setupCollectors };

