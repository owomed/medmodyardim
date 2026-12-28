const { ActionRowBuilder, StringSelectMenuBuilder, SlashCommandBuilder } = require('discord.js');

function buildColorRow() {
    const roles = [
        { label: 'Kırmızı', value: '1235226278311759883', emoji: '🔴' },
        { label: 'Yeşil', value: '1235226195734429887', emoji: '🟢' },
        { label: 'Mavi', value: '1235226003857735701', emoji: '🔵' },
        { label: 'Sarı', value: '1235226369995051110', emoji: '🟡' },
        { label: 'Kahverengi', value: '1235226635960324137', emoji: '🟤' },
        { label: 'Siyah', value: '1235225883787132948', emoji: '⚫' },
        { label: 'Beyaz', value: '1235225495663280139', emoji: '⚪' },
        { label: 'Turuncu', value: '1235226529286586540', emoji: '🟠' },
        { label: 'Mor', value: '1235226437552963624', emoji: '🟣' },
        { label: 'Rolü Kaldır', value: 'clear', emoji: '🗑️' }
    ];

    return new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('colorSelect')
            .setPlaceholder('Renkler')
            .addOptions(roles)
    );
}

async function safeEphemeral(interaction, content) {
    if (interaction.deferred || interaction.replied) {
        return interaction.followUp({ content, ephemeral: true }).catch(() => null);
    }
    return interaction.reply({ content, ephemeral: true }).catch(() => null);
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('renkrol')
        .setDescription('Renk rolünüzü seçebileceğiniz menüyü gönderir.'),

    name: 'renk',
    aliases: ['colors', 'renkler'],

    async execute(interactionOrMessage) {
        const row = buildColorRow();

        if (typeof interactionOrMessage.isChatInputCommand === 'function' && interactionOrMessage.isChatInputCommand()) {
            await interactionOrMessage.reply({
                content: 'Aşağıdaki menüden renk rolünüzü seçebilirsiniz 🌸',
                components: [row],
                ephemeral: false
            });
        } else {
            await interactionOrMessage.channel.send({
                content: 'Aşağıdaki menüden renk rolünüzü seçebilirsiniz 🌸',
                components: [row]
            });
        }
    },

    async interact(interaction) {
        await this.execute(interaction);
    },

    async handleInteraction(client, interaction) {
        const selectedValue = interaction.values?.[0];
        const guild = interaction.guild;

        if (!guild) {
            console.error('Guild bulunamadı');
            await safeEphemeral(interaction, 'Bu etkileşim bir sunucuda yapılmalı.');
            return;
        }

        const member = interaction.member ?? await guild.members.fetch(interaction.user.id).catch(() => null);
        if (!member) {
            await safeEphemeral(interaction, 'Üye bilgisi alınamadı.');
            return;
        }

        // Aynı mesaj ve ActionRow üzerinde kalmak için etkileşimi sessizce güncelle
        if (!interaction.deferred && !interaction.replied) {
            await interaction.deferUpdate().catch(() => null);
        }

        const allowedRoles = [
            '1242100437226881105', '1246385623980445756', '1238494451937054761',
            '1238464695300522117', '1238464471471620136', '1238463055583514654',
            '1238462654717235272', '1238462176633819158', '1238461730900676709',
            '1238461314406416424'
        ];

        const colorRoleMap = {
            '1235226278311759883': 'Kırmızı',
            '1235226195734429887': 'Yeşil',
            '1235226003857735701': 'Mavi',
            '1235226369995051110': 'Sarı',
            '1235226635960324137': 'Kahverengi',
            '1235225883787132948': 'Siyah',
            '1235225495663280139': 'Beyaz',
            '1235226529286586540': 'Turuncu',
            '1235226437552963624': 'Mor'
        };

        const hasAllowedRole = allowedRoles.some(roleID => member.roles.cache.has(roleID));
        if (!hasAllowedRole) {
            await safeEphemeral(interaction, 'Bu işlemi yapabilmek için Booster veya Donor olmanız gerekiyor.');
            return;
        }

        const allColorRoles = Object.keys(colorRoleMap);
        const rolesToRemove = member.roles.cache.filter(role => allColorRoles.includes(role.id));

        if (selectedValue === 'clear') {
            try {
                if (rolesToRemove.size > 0) {
                    await member.roles.remove(rolesToRemove);
                }
            } catch (error) {
                console.error(`Rol kaldırma hatası: ${error.message}`);
                await safeEphemeral(interaction, 'Rol kaldırma işlemi sırasında bir hata oluştu.');
                return;
            }
        } else {
            try {
                if (!member.roles.cache.has(selectedValue)) {
                    await member.roles.add(selectedValue);
                }
            } catch (error) {
                console.error(`Rol ekleme hatası: ${error.message}`);
                await safeEphemeral(interaction, 'Rol ekleme işlemi sırasında bir hata oluştu.');
                return;
            }

            const otherColorRoles = rolesToRemove.filter(role => role.id !== selectedValue);
            try {
                if (otherColorRoles.size > 0) {
                    await member.roles.remove(otherColorRoles);
                }
            } catch (error) {
                console.error(`Rol kaldırma hatası: ${error.message}`);
                await safeEphemeral(interaction, 'Diğer rolleri kaldırma işlemi sırasında bir hata oluştu.');
                return;
            }
        }

        await safeEphemeral(interaction, 'Renk rolünüz güncellendi.');
    },
};
