const { ActionRowBuilder, StringSelectMenuBuilder, SlashCommandBuilder } = require('discord.js');

function buildInfoRow() {
    const roles = [
        { label: 'Autohunt Hakkında Bilgi İçin', value: '1235288469413302306', emoji: '<:Autohunt:1238391358809706528>' },
        { label: 'Silahlar Hakkında Bilgi İçin', value: '1235289050517340241', emoji: '<:Silahlar:1235694153816473741>' },
        { label: 'Gemler Hakkında Bilgi İçin', value: '1235288028709257226', emoji: '<:Gemler:1237844439708340275>' },
    ];

    return new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('BilgiSelect')
            .setPlaceholder('Bilgi Rolleri')
            .setMinValues(0)
            .setMaxValues(roles.length)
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
        .setName('bilgi')
        .setDescription('Bilgi rolleri menüsünü gönderir.'),

    name: 'bilgi',
    aliases: ['bilgiler'],

    async execute(interactionOrMessage) {
        const row = buildInfoRow();
        const content = 'Aşağıdaki menüden Bilgi rollerinizi seçebilirsiniz <:med_owo1:1242166689551093800>';

        if (typeof interactionOrMessage.isChatInputCommand === 'function' && interactionOrMessage.isChatInputCommand()) {
            await interactionOrMessage.reply({ content, components: [row] });
        } else {
            await interactionOrMessage.channel.send({ content, components: [row] });
        }
    },

    async interact(interaction) {
        await this.execute(interaction);
    },

    async handleInteraction(client, interaction) {
        if (!interaction.isStringSelectMenu() || interaction.customId !== 'BilgiSelect') return;

        const guild = interaction.guild;
        if (!guild) {
            await safeEphemeral(interaction, 'Bu etkileşim bir sunucuda yapılmalı.');
            return;
        }

        const member = interaction.member ?? await guild.members.fetch(interaction.user.id).catch(() => null);
        if (!member) {
            await safeEphemeral(interaction, 'Üye bilgisi alınamadı.');
            return;
        }

        if (!interaction.deferred && !interaction.replied) {
            await interaction.deferUpdate().catch(() => null);
        }

        const selectedRoleIDs = Array.isArray(interaction.values) ? interaction.values : [];
        const BilgiRoleMap = {
            '1235288469413302306': 'Autohunt',
            '1235289050517340241': 'Silahlar',
            '1235288028709257226': 'Gemler',
        };

        let updatedCount = 0;
        let errorCount = 0;

        for (const roleID of Object.keys(BilgiRoleMap)) {
            const role = guild.roles.cache.get(roleID) ?? await guild.roles.fetch(roleID).catch(() => null);
            if (!role) {
                console.error(`Rol bulunamadı: ${BilgiRoleMap[roleID]} (${roleID})`);
                errorCount++;
                continue;
            }

            const shouldHave = selectedRoleIDs.includes(roleID);
            const hasRole = member.roles.cache.has(roleID);

            if (shouldHave && !hasRole) {
                const ok = await member.roles.add(roleID).then(() => true).catch(err => {
                    console.error(`Rol ekleme hatası (${roleID}):`, err);
                    return false;
                });
                if (ok) updatedCount++;
                else errorCount++;
            } else if (!shouldHave && hasRole) {
                const ok = await member.roles.remove(roleID).then(() => true).catch(err => {
                    console.error(`Rol kaldırma hatası (${roleID}):`, err);
                    return false;
                });
                if (ok) updatedCount++;
                else errorCount++;
            }
        }

        if (errorCount > 0 && updatedCount === 0) {
            await safeEphemeral(interaction, 'Roller güncellenirken hata oluştu (bot rol sırası/yetkisini kontrol edin).');
            return;
        }

        await safeEphemeral(interaction, 'Rolleriniz güncellendi.');
    },
};
