const { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, StringSelectMenuBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { createEmbed, successEmbed, errorEmbed } = require('../../utils/embeds');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('addrole')
        .setDescription('Adiciona um cargo a um usuário')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuário para adicionar o cargo')
                .setRequired(true)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),
    async execute(interaction) {
        const user = interaction.options.getUser('usuario');
        const member = await interaction.guild.members.fetch(user.id);

        const roles = interaction.guild.roles.cache;
        const options = roles.map(role => ({
            label: role.name,
            value: role.id,
        }));

        const limitedOptions = options.slice(0, 25);
        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId(`addrole_${user.id}`)
            .setPlaceholder('Selecione um cargo...')
            .addOptions(limitedOptions);

        const row = new ActionRowBuilder().addComponents(selectMenu);
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const selectEmbed = await createEmbed({
            title: 'Selecione um cargo',
            description: `Selecione um cargo para adicionar a ${user.username}.`,
            color: guildConfig.colors.info
        }, interaction.guild.id);

        const response = await interaction.reply({ embeds: [selectEmbed], components: [row], flags: MessageFlags.Ephemeral });
        const selectMessage = await response.fetch();
        const filter = (i) => i.customId === `addrole_${user.id}` && i.user.id === interaction.user.id;
        const collector = selectMessage.createMessageComponentCollector({ filter, time: 30000 });

        collector.on('collect', async i => {
            const selectedRole = roles.get(i.values[0]);
            await member.roles.add(selectedRole);
            const successMsg = await successEmbed(`${user.username} recebeu o cargo ${selectedRole.name}.`, interaction.guild.id);
            await i.update({ embeds: [successMsg], components: [], flags: MessageFlags.Ephemeral });
            collector.stop();
        });

        collector.on('end', async () => {
            await selectMessage.edit({ components: [] }).catch(() => {});
        });
    }
};

