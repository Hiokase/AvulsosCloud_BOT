const { EmbedBuilder } = require('discord.js');
const { createEmbed } = require('../utils/embeds');
const { getGuildConfig } = require('../utils/getConfig');

module.exports = {
    async execute(member) {
        const guildConfig = await getGuildConfig(member.guild.id);
        const roleId = guildConfig.roles.autoRole;
        const channelId = guildConfig.channels.autoRoleLog;

        if (!roleId) {
            return;
        }

        const role = member.guild.roles.cache.find(role => role.id === roleId);
        if (!role) {
            console.error(`Cargo não encontrado com o ID ${roleId}`);
            return;
        }

        try {
            await member.roles.add(role);
        } catch (error) {
            console.error(`Erro ao adicionar cargo: ${error}`);
            return;
        }

        const embed = await createEmbed({
            title: 'Novo cargo adicionado!',
            description: `O cargo ${role.name} foi adicionado ao membro ${member.user.tag}!`,
            color: '#6c5ce7'
        }, member.guild.id);

        if (channelId) {
            const channel = member.guild.channels.cache.find(channel => channel.id === channelId);
            if (channel) {
                try {
                    await channel.send({ embeds: [embed] });
                } catch (error) {
                    console.error(`Erro ao enviar mensagem: ${error}`);
                }
            }
        }
    }
};

