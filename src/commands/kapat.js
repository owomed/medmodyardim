const { SlashCommandBuilder, PermissionsBitField, ChannelType } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kapat')
        .setDescription('Belirtilen ticket kanalını kapatır.')
        .addChannelOption(option =>
            option.setName('kanal')
                .setDescription('Kapatmak istediğiniz kanalı belirtin.')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(true)),

    name: 'kapat',
    aliases: ['close', 'ticketkapat'],

    async execute(interactionOrMessage, args = []) {
        const isSlash = typeof interactionOrMessage.isChatInputCommand === 'function'
            && interactionOrMessage.isChatInputCommand();

        const member = interactionOrMessage.member;
        let channelToClose;

        if (isSlash) {
            channelToClose = interactionOrMessage.options.getChannel('kanal');
        } else {
            const rawArg = args?.[0];
            const channelId = rawArg ? rawArg.replace(/[<#>]/g, '') : null;
            channelToClose =
                interactionOrMessage.mentions?.channels?.first() ||
                (channelId ? interactionOrMessage.guild?.channels.cache.get(channelId) : null);
        }

        const sendReply = async (content, ephemeral = false) => {
            if (isSlash) {
                if (interactionOrMessage.deferred || interactionOrMessage.replied) {
                    return interactionOrMessage.followUp({ content, ephemeral }).catch(() => null);
                }
                return interactionOrMessage.reply({ content, ephemeral }).catch(() => null);
            }
            if (interactionOrMessage.channel?.isTextBased?.()) {
                return interactionOrMessage.channel.send(content).catch(() => null);
            }
        };

        if (!member?.permissions?.has(PermissionsBitField.Flags.Administrator)) {
            await sendReply('Bu komutu kullanabilmek için yönetici yetkisine sahip olmalısınız.', true);
            return;
        }

        if (!channelToClose) {
            await sendReply('Belirtilen kanal bulunamadı.', true);
            return;
        }

        const isTicketChannel =
            channelToClose.name.startsWith('ticket-') ||
            channelToClose.name.startsWith('closed-ticket-');

        if (!isTicketChannel) {
            await sendReply('Belirttiğiniz kanal bir ticket kanalı gibi görünmüyor.', true);
            return;
        }

        const closedName = channelToClose.name;
        const wasSameChannel = interactionOrMessage.channelId === channelToClose.id;

        try {
            if (isSlash) {
                await interactionOrMessage.deferReply({ ephemeral: !wasSameChannel }).catch(() => null);
            }

            await channelToClose.delete();

            const successMessage = `**${closedName}** adlı ticket kanalı başarıyla kapatıldı.`;
            if (isSlash) {
                if (!wasSameChannel) {
                    await interactionOrMessage.editReply(successMessage).catch(() => null);
                }
            } else if (!wasSameChannel) {
                await interactionOrMessage.channel?.send(successMessage).catch(() => null);
                await interactionOrMessage.delete().catch(() => null);
            }

            console.log(`Kanal ${closedName} başarıyla kapatıldı.`);
        } catch (error) {
            console.error(`Kanal ${closedName} kapatılırken bir hata oluştu: ${error}`);
            const errorMessage = `**${closedName}** adlı ticket kanalı kapatılırken bir hata oluştu: \`${error.message}\``;
            if (isSlash && (interactionOrMessage.deferred || interactionOrMessage.replied)) {
                await interactionOrMessage.editReply(errorMessage).catch(() => null);
            } else if (!wasSameChannel) {
                await sendReply(errorMessage, true);
            }
        }
    },

    async interact(interaction) {
        await this.execute(interaction);
    },
};
