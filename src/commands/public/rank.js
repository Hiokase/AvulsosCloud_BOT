const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');
const UserLevel = require('../../database/models/UserLevel');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: false,
    public: true,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('rank')
        .setDescription('Mostra seu nível e XP no servidor')
        .addUserOption(option =>
            option.setName('membro')
                .setDescription('Membro para ver o rank (opcional)')
                .setRequired(false)),
    async execute(interaction) {
        const targetUser = interaction.options.getUser('membro') || interaction.user;
        const guildConfig = await getGuildConfig(interaction.guild.id);
        
        const userLevel = await UserLevel.getOrCreate(interaction.guild.id, targetUser.id);
        const rank = await UserLevel.getRank(interaction.guild.id, targetUser.id);
        
        
        const xpForNextLevel = Math.pow(userLevel.level + 1, 2) * 100;
        const xpProgress = userLevel.total_xp;
        const xpNeeded = xpForNextLevel - xpProgress;
        const progressPercent = Math.min(100, (xpProgress / xpForNextLevel) * 100);

        const embed = await createEmbed({
            title: `📊 Rank de ${targetUser.tag}`,
            description: `**Nível:** ${userLevel.level}\n**XP Total:** ${userLevel.total_xp}\n**Rank:** #${rank}`,
            color: guildConfig?.colors?.primary || '#3498db',
            fields: [
                {
                    name: 'Progresso para Próximo Nível',
                    value: `\`${'█'.repeat(Math.floor(progressPercent / 5))}${'░'.repeat(20 - Math.floor(progressPercent / 5))}\` ${progressPercent.toFixed(1)}%\n**Faltam:** ${xpNeeded} XP`,
                    inline: false
                }
            ],
            thumbnail: { url: targetUser.displayAvatarURL() }
        }, interaction.guild.id);

        await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }
};

