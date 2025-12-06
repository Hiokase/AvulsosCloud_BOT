const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('setcargoall')
        .setDescription('Atribui um cargo específico a todos os membros do servidor')
        .addRoleOption(option =>
            option.setName('cargo')
                .setDescription('Cargo para atribuir a todos')
                .setRequired(true)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),
    async execute(interaction) {
        const role = interaction.options.getRole('cargo');

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        try {
            const members = await interaction.guild.members.fetch();
            let count = 0;

            for (const member of members.values()) {
                if (!member.roles.cache.has(role.id)) {
                    await member.roles.add(role);
                    count++;
                }
            }

            const successMsg = successEmbed(`Cargo \`${role.name}\` atribuído com sucesso a \`${count}\` membros.`);
            const sentMessage = await interaction.editReply({ embeds: [successMsg] });
            
            setTimeout(() => {
                sentMessage.delete().catch(() => {});
            }, 5000);
        } catch (error) {
            console.error(`Erro ao atribuir cargos: ${error}`);
            await interaction.editReply({ embeds: [errorEmbed('Erro ao atribuir cargos. Tente novamente mais tarde.')] });
        }
    }
};

