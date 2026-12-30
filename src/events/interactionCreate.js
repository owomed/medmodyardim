const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    ChannelType,
    PermissionsBitField
} = require('discord.js');
const { createWriteStream, mkdirSync } = require('fs');

const colorRolesCommand = require('../commands/colorRoles');
const infoRolesCommand = require('../commands/infoRoles');

let ticketCounter = 1;

const APP_REQUIRED_ROLES = ['1243478734078742579', '1216094391060529393', '1188389290292551740'];
const APP_STAFF_ROLE_ID = '1243478734078742579';
const APP_RESULT_CHANNEL_ID = '1277638999464214558';
const GORUSME_CATEGORY_ID = '1268509251911811175';
const GORUSME_STAFF_ROLE_ID = '1236317902295138304';

async function safeReply(interaction, payload) {
    if (interaction.replied || interaction.deferred) {
        return interaction.followUp(payload).catch(() => null);
    }
    return interaction.reply(payload).catch(() => null);
}

module.exports = async (clientOrInteraction, maybeInteraction) => {
    const interaction = maybeInteraction ?? (clientOrInteraction?.user ? clientOrInteraction : null);
    const client = maybeInteraction ? clientOrInteraction : interaction?.client;

    if (!interaction) {
        console.error('[HATA] interactionCreate eventi, tanımsız bir etkileşimle tetiklendi.');
        return;
    }

    // --- ÖNCELİK 1: Slash / Chat Input Komutları ---
    if (interaction.isChatInputCommand() || interaction.isCommand()) {
        const command =
            client?.slashCommands?.get(interaction.commandName) ||
            client?.commands?.get(interaction.commandName);

        if (!command) {
            console.error(`[HATA] ${interaction.commandName} adında bir komut bulunamadı.`);
            await safeReply(interaction, { content: 'Bu komutu çalıştırırken bir hata oluştu!', flags: 64 });
            return;
        }

        try {
            if (typeof command.interact === 'function') {
                await command.interact(interaction);
            } else if (typeof command.execute === 'function') {
                await command.execute(interaction);
            } else {
                console.error(`[UYARI] ${interaction.commandName} komut dosyasında 'interact' veya 'execute' metotları bulunamadı.`);
                await safeReply(interaction, { content: 'Bu komutu çalıştıramıyorum, geliştirici ile iletişime geçin.', flags: 64 });
            }
        } catch (error) {
            console.error(error);
            await safeReply(interaction, { content: 'Bu komutu çalıştırırken bir hata oluştu!', flags: 64 });
        }
        return;
    }

    // --- ÖNCELİK 2: Modal Gönderimleri (Başvuru & Görüşme) ---
    if (interaction.isModalSubmit()) {
        if (interaction.customId === 'yetkili-basvuru-modal' || interaction.customId === 'helper-basvuru-modal') {
            await processBasvuruModal(interaction, client);
            return;
        }
        if (interaction.customId === 'gorusme-modal') {
            await processGorusmeModal(interaction);
            return;
        }
        return;
    }

    // --- ÖNCELİK 3: Select Menu ve Button Etkileşimleri ---
    if (!interaction.isAnySelectMenu() && !interaction.isButton()) {
        return;
    }

    const customId = interaction.customId;

    // --- SELECT MENU ---
    if (interaction.isStringSelectMenu()) {
        if (customId === 'colorSelect') {
            await colorRolesCommand.handleInteraction(client, interaction);
            return;
        }
        if (customId === 'BilgiSelect') {
            await infoRolesCommand.handleInteraction(client, interaction);
            return;
        }
        return;
    }

    // --- BUTTON ---
    if (interaction.isButton()) {
        // Başvuru Onay / Red (dinamik ID)
        if (customId.startsWith('onayla-basvuru') || customId.startsWith('reddet-basvuru')) {
            await handleResultButtons(interaction, client);
            return;
        }

        // Başvuru & Görüşme (statik ID)
        if (customId === 'yetkiliBaşvuru' || customId === 'helperBaşvuru') {
            await handleBasvuruFirstStep(interaction);
            return;
        }
        if (customId === 'open-yetkili-modal' || customId === 'open-helper-modal') {
            await handleBasvuruSecondStep(interaction);
            return;
        }
        if (customId === 'görüş') {
            await handleGorusmeButton(interaction);
            return;
        }
        if (customId === 'close-gorusme-channel') {
            await handleCloseChannelButton(interaction);
            return;
        }

        // Ticket Sistemi (alt çizgili prefix)
        const req = customId.split('_')[0];
        const categoryId = client?.config?.TICKET_CATEGORY_ID || GORUSME_CATEGORY_ID;

        switch (req) {
            case 'createTicket': {
                client?.emit('ticketsLogs', req, interaction.guild, interaction.user);

                const existingTicket = interaction.guild.channels.cache.find(
                    c => c.type === ChannelType.GuildText &&
                        c.topic &&
                        c.topic.includes(`Bilet ${interaction.user.username}`) &&
                        !c.name.startsWith('closed-')
                );

                if (existingTicket) {
                    return safeReply(interaction, { content: `Zaten açık bir biletiniz var: <#${existingTicket.id}>`, flags: 64 });
                }

                const channel = await interaction.guild.channels.create({
                    name: `ticket-${ticketCounter}`,
                    type: ChannelType.GuildText,
                    topic: `Bilet ${interaction.user.username} tarafından oluşturuldu. ${new Date().toLocaleString()}`,
                    permissionOverwrites: [
                        { id: interaction.guild.id, deny: [PermissionsBitField.Flags.ViewChannel] },
                        { id: interaction.user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.AttachFiles] },
                        { id: client.user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.AttachFiles] }
                    ],
                    parent: categoryId
                });

                ticketCounter++;

                const ticketEmbed = new EmbedBuilder()
                    .setColor('Green')
                    .setAuthor({ name: `Biletiniz başarıyla oluşturuldu ${interaction.user.username} ✅` })
                    .setDescription('*Mevcut bileti kapatmak için aşağıdaki butona tıklayın, dikkat geri dönemeyeceksiniz!*');

                await channel.send(`<@${interaction.user.id}>`);
                const closeButton = new ButtonBuilder()
                    .setStyle(ButtonStyle.Danger)
                    .setLabel('Bu bileti kapat')
                    .setCustomId(`closeTicket_${interaction.user.id}`);

                const row = new ActionRowBuilder().addComponents(closeButton);
                return safeReply(interaction, { content: `Biletiniz Açıldı <#${channel.id}> ✅`, components: [row], flags: 64 });
            }

            case 'closeTicket': {
                const userId = customId.split('_')[1];
                client?.emit('ticketsLogs', req, interaction.guild, interaction.user);
                const channel = interaction.guild.channels.cache.get(interaction.channelId);
                if (!channel) return safeReply(interaction, { content: 'Kanal bulunamadı.', flags: 64 });

                await channel.edit({
                    permissionOverwrites: [
                        { id: interaction.guild.id, deny: [PermissionsBitField.Flags.ViewChannel] },
                        { id: userId, deny: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.AttachFiles] },
                        { id: client.user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.AttachFiles] }
                    ],
                    name: channel.name.startsWith('closed-') ? channel.name : `closed-${channel.name}`
                });

                const ticketEmbed = new EmbedBuilder()
                    .setColor('Red')
                    .setAuthor({ name: `${interaction.user.username} bu bileti kapatmaya karar verdi ❌` })
                    .setDescription('*Bileti kalıcı olarak silmek veya bileti yeniden açmak için aşağıdaki butona tıklayın.*');

                const row = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setStyle(ButtonStyle.Success).setLabel('Bu bileti yeniden aç').setCustomId(`reopenTicket_${userId}`),
                    new ButtonBuilder().setStyle(ButtonStyle.Success).setLabel('Bu bileti kaydet').setCustomId(`saveTicket_${userId}`),
                    new ButtonBuilder().setStyle(ButtonStyle.Danger).setLabel('Bu bileti sil').setCustomId('deleteTicket')
                );

                return safeReply(interaction, { embeds: [ticketEmbed], components: [row] });
            }

            case 'reopenTicket': {
                const userId = customId.split('_')[1];
                client?.emit('ticketsLogs', req, interaction.guild, interaction.user);
                const channel = interaction.guild.channels.cache.get(interaction.channelId);
                if (!channel) return safeReply(interaction, { content: 'Kanal bulunamadı.', flags: 64 });

                await channel.edit({
                    permissionOverwrites: [
                        { id: interaction.guild.id, deny: [PermissionsBitField.Flags.ViewChannel] },
                        { id: userId, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.AttachFiles] },
                        { id: client.user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.AttachFiles] }
                    ],
                    name: channel.name.replace('closed-', '')
                });

                const ticketEmbed = new EmbedBuilder()
                    .setColor('Green')
                    .setAuthor({ name: 'Bilet yeniden açıldı ✅' })
                    .setDescription('*Mevcut bileti kapatmak için aşağıdaki butona tıklayın, dikkat geri dönemeyeceksiniz!*');

                const row = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setStyle(ButtonStyle.Danger).setLabel('Bu bileti kapat').setCustomId(`closeTicket_${userId}`)
                );

                return safeReply(interaction, { embeds: [ticketEmbed], components: [row] });
            }

            case 'deleteTicket': {
                client?.emit('ticketsLogs', req, interaction.guild, interaction.user);
                const channel = interaction.guild.channels.cache.get(interaction.channelId);
                if (!channel) return safeReply(interaction, { content: 'Kanal bulunamadı.', flags: 64 });
                return channel.delete();
            }

            case 'saveTicket': {
                const userId = customId.split('_')[1];
                client?.emit('ticketsLogs', req, interaction.guild, interaction.user);
                const channel = interaction.guild.channels.cache.get(interaction.channelId);
                if (!channel) return safeReply(interaction, { content: 'Kanal bulunamadı.', flags: 64 });

                await interaction.deferReply({ flags: 64 });

                const messages = await channel.messages.fetch({ limit: 100 });
                const ticketMessages = messages.filter(msg => !msg.author.bot).map(m => {
                    const date = new Date(m.createdTimestamp).toLocaleString();
                    const user = `${m.author.tag}${m.author.id === userId ? ' (ticket creator)' : ''}`;
                    return `${date} - ${user} : ${m.attachments.size > 0 ? m.attachments.first().proxyURL : m.content}`;
                }).reverse().join('\n');

                const fileContent = ticketMessages.length > 0
                    ? `Kullanıcı bileti ${userId} (channel #${channel.name})\n\n${ticketMessages}\n\nLogs ${new Date().toLocaleString()}`
                    : 'Bu bilette mesaj yok.';

                mkdirSync('./data', { recursive: true });
                const fileName = `./data/ticket-${Date.now()}.txt`;

                await new Promise((resolve, reject) => {
                    const stream = createWriteStream(fileName);
                    stream.on('finish', resolve);
                    stream.on('error', reject);
                    stream.write(fileContent);
                    stream.end();
                });

                await interaction.followUp({ files: [fileName], flags: 64 });
                break;
            }
        }
    }
};

// --- BAŞVURU & GÖRÜŞME YARDIMCILARI ---
async function handleBasvuruFirstStep(interaction) {
    await interaction.deferReply({ flags: 64 });
    const basvuruTuru = interaction.customId.includes('yetkili') ? 'Yetkili' : 'Helper';
    const buttonCustomId = interaction.customId.includes('yetkili') ? 'open-yetkili-modal' : 'open-helper-modal';

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(buttonCustomId)
            .setLabel(`Formu Doldur: ${basvuruTuru}`)
            .setStyle(ButtonStyle.Primary)
    );

    await interaction.editReply({
        content: 'Lütfen başvurunuza devam etmek için aşağıdaki butona tıklayın.',
        components: [row]
    });
}

async function handleBasvuruSecondStep(interaction) {
    const { customId } = interaction;
    const basvuruTuru = customId.includes('yetkili') ? 'Yetkili' : 'Helper';
    const modalCustomId = customId.includes('yetkili') ? 'yetkili-basvuru-modal' : 'helper-basvuru-modal';

    const modal = new ModalBuilder()
        .setCustomId(modalCustomId)
        .setTitle(`${basvuruTuru} Başvuru Formu`);

    const questions = {
        'open-yetkili-modal': [
            { id: 'isim-yas', label: 'İsim ve yaşınız nedir?', required: true, style: TextInputStyle.Short },
            { id: 'neden-basvuru', label: 'Neden bu pozisyona başvuruyorsunuz?', required: true, style: TextInputStyle.Paragraph },
            { id: 'deneyim', label: 'Bir deneyiminiz var mı? Varsa anlatın.', required: false, style: TextInputStyle.Paragraph },
            { id: 'aktiflik', label: 'Sunucuda ne kadar aktif olabilirsiniz?', required: true, style: TextInputStyle.Short },
            { id: 'neden-secilmeli', label: 'Neden sizi seçmeliyiz?', required: true, style: TextInputStyle.Paragraph }
        ],
        'open-helper-modal': [
            { id: 'isim-yas', label: 'İsim ve yaşınız nedir?', required: true, style: TextInputStyle.Short },
            { id: 'helper-deneyim', label: 'Helper deneyiminiz var mı? Varsa anlatın.', required: false, style: TextInputStyle.Paragraph },
            { id: 'aktiflik', label: 'Sunucuda ne kadar aktif olabilirsiniz?', required: true, style: TextInputStyle.Short },
            { id: 'owo-bilgi', label: 'OwO bot bilginiz nasıl?', required: true, style: TextInputStyle.Short },
            { id: 'takim-meta', label: 'Takım metası bilginiz nedir?', required: true, style: TextInputStyle.Paragraph }
        ]
    };

    for (const q of questions[customId]) {
        const input = new TextInputBuilder()
            .setCustomId(q.id)
            .setLabel(q.label)
            .setStyle(q.style)
            .setRequired(q.required);
        modal.addComponents(new ActionRowBuilder().addComponents(input));
    }

    try {
        await interaction.showModal(modal);
    } catch (e) {
        console.error('[HATA] Başvuru modalı gösterilirken hata:', e);
        await safeReply(interaction, { content: 'Form açılırken bir hata oluştu. Lütfen tekrar deneyin.', flags: 64 });
    }
}

async function processBasvuruModal(interaction, client) {
    await interaction.deferReply({ flags: 64 });
    const { user, guild, customId } = interaction;

    const configMap = {
        'yetkili-basvuru-modal': {
            type: 'Yetkili',
            channelId: client?.config?.APPLICATION_CONFIG?.yetkiliChannelId || '1268544826727600168',
            questions: [
                { id: 'isim-yas', label: 'İsim ve yaşınız' },
                { id: 'neden-basvuru', label: 'Neden bu pozisyona başvuruyorsunuz?' },
                { id: 'deneyim', label: 'Deneyim' },
                { id: 'aktiflik', label: 'Ne kadar aktifsiniz?' },
                { id: 'neden-secilmeli', label: 'Neden sizi seçmeliyiz?' }
            ]
        },
        'helper-basvuru-modal': {
            type: 'Helper',
            channelId: client?.config?.APPLICATION_CONFIG?.helperChannelId || '1268544982768160788',
            questions: [
                { id: 'isim-yas', label: 'İsim ve yaşınız' },
                { id: 'helper-deneyim', label: 'Helper deneyiminiz' },
                { id: 'aktiflik', label: 'Ne kadar aktifsiniz?' },
                { id: 'owo-bilgi', label: 'OwO bot bilginiz' },
                { id: 'takim-meta', label: 'Takım metası bilginiz' }
            ]
        }
    };

    const basvuruConfig = configMap[customId];
    if (!basvuruConfig) return;

    const basvuruEmbed = new EmbedBuilder()
        .setTitle(`${basvuruConfig.type} Başvurusu`)
        .setAuthor({ name: user.tag, iconURL: user.displayAvatarURL() })
        .setDescription(`**Başvuru Yapan:** ${user}`)
        .addFields(basvuruConfig.questions.map(q => ({
            name: `❓ ${q.label}`,
            value: interaction.fields.getTextInputValue(q.id) || 'Cevap verilmedi',
            inline: false
        })))
        .setColor('#0099ff')
        .setFooter({ text: `${guild.name} | ${basvuruConfig.type} Başvurusu`, iconURL: guild.iconURL() })
        .setThumbnail(user.displayAvatarURL())
        .setTimestamp();

    const resultChannel = client.channels.cache.get(basvuruConfig.channelId)
        || await client.channels.fetch(basvuruConfig.channelId).catch(() => null);

    if (!resultChannel) {
        return interaction.editReply({ content: 'Hata: Başvuru sonucu gönderilecek kanal bulunamadı.' });
    }

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`onayla-basvuru-${user.id}`).setLabel('Onayla').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`reddet-basvuru-${user.id}`).setLabel('Reddet').setStyle(ButtonStyle.Danger)
    );

    const staffRoleId = client?.config?.APPLICATION_CONFIG?.staffRoleId || APP_STAFF_ROLE_ID;

    await resultChannel.send({
        content: `<@&${staffRoleId}> Yeni bir ${basvuruConfig.type} başvurusu var.`,
        embeds: [basvuruEmbed],
        components: [row]
    });

    await interaction.editReply({ content: 'Başvurunuz başarıyla alındı. Yetkililer en kısa sürede değerlendirecektir.' });
}

async function handleResultButtons(interaction, client) {
    await interaction.deferReply({ flags: 64 });
    const { customId, user, guild } = interaction;

    const requiredRoles = client?.config?.APPLICATION_CONFIG?.requiredRoles || APP_REQUIRED_ROLES;
    const member = guild.members.cache.get(user.id) || await guild.members.fetch(user.id).catch(() => null);
    if (!member || !requiredRoles.some(roleId => member.roles.cache.has(roleId))) {
        return interaction.editReply({ content: 'Bu butonu kullanma yetkiniz yok.' });
    }

    const originalEmbed = interaction.message.embeds[0];
    const footerText = originalEmbed?.footer?.text;
    const basvuruType = footerText ? footerText.split('|')[1]?.trim()?.split(' ')[0] : 'Bilinmeyen';

    const applicantId = customId.split('-').pop();
    const isApproved = customId.startsWith('onayla');
    const approvedEmoji = client?.config?.APPLICATION_CONFIG?.approvedEmoji || '<:med_onaylandi:1284130169417764907>';
    const rejectedEmoji = client?.config?.APPLICATION_CONFIG?.rejectedEmoji || '<:med_reddedildi:1284130046902145095>';
    const statusText = isApproved ? `onaylandı ${approvedEmoji}` : `reddedildi ${rejectedEmoji}`;

    const finalEmbed = new EmbedBuilder()
        .setTitle('Başvurunuz sonuçlandı!')
        .setAuthor({ name: 'MED Başvuru' })
        .setDescription(`\`Başvuru yapan:\`\n<@${applicantId}>`)
        .addFields({
            name: `${basvuruType} Başvurusu Durumu`,
            value: `Başvurunuz, <@${user.id}> kişisi tarafından **${statusText}**`,
            inline: false
        })
        .setColor(isApproved ? '#2ecc71' : '#e74c3c')
        .setFooter({ text: `${guild.name}🤍|${basvuruType} başvuru sonucu`, iconURL: guild.iconURL() })
        .setTimestamp();

    const applicantUser = await client.users.fetch(applicantId).catch(() => null);
    if (applicantUser) {
        await applicantUser.send({ embeds: [finalEmbed] }).catch(() => null);
    }

    const resultChannelId = client?.config?.APPLICATION_CONFIG?.resultChannelId || APP_RESULT_CHANNEL_ID;
    const finalResultChannel = client.channels.cache.get(resultChannelId)
        || await client.channels.fetch(resultChannelId).catch(() => null);

    if (!finalResultChannel) {
        return interaction.editReply({ content: 'Sonuç kanalı bulunamadı.' });
    }

    await finalResultChannel.send({ embeds: [finalEmbed] });

    const disabledRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('onaylandi').setLabel('Onaylandı').setStyle(ButtonStyle.Success).setDisabled(true),
        new ButtonBuilder().setCustomId('reddedildi').setLabel('Reddedildi').setStyle(ButtonStyle.Danger).setDisabled(true)
    );

    await interaction.message.edit({ components: [disabledRow] }).catch(() => null);
    await interaction.editReply({ content: `Başvuru başarıyla **${statusText}** olarak işaretlendi. Sonuç kanala gönderildi.` });
}

async function handleGorusmeButton(interaction) {
    const modal = new ModalBuilder()
        .setCustomId('gorusme-modal')
        .setTitle('Üst Yetkiliyle Görüşme Talebi');

    const konuInput = new TextInputBuilder()
        .setCustomId('konu-input')
        .setLabel('Görüşme konunuz nedir?')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

    const detayInput = new TextInputBuilder()
        .setCustomId('detay-input')
        .setLabel('Detaylı açıklamanız.')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true);

    modal.addComponents(
        new ActionRowBuilder().addComponents(konuInput),
        new ActionRowBuilder().addComponents(detayInput)
    );

    try {
        await interaction.showModal(modal);
    } catch (e) {
        console.error('[HATA] Görüşme modalı gösterilirken hata:', e);
        await safeReply(interaction, { content: 'Form açılırken bir hata oluştu. Lütfen tekrar deneyin.', flags: 64 });
    }
}

async function processGorusmeModal(interaction) {
    await interaction.deferReply({ flags: 64 });
    const { user, guild } = interaction;
    const konu = interaction.fields.getTextInputValue('konu-input');
    const detay = interaction.fields.getTextInputValue('detay-input');

    const categoryId = interaction.client?.config?.GORUSME_CONFIG?.categoryId || GORUSME_CATEGORY_ID;
    const staffRoleId = interaction.client?.config?.GORUSME_CONFIG?.staffRoleId || GORUSME_STAFF_ROLE_ID;

    const cleanUsername = user.username.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-');
    const channelName = `gorusme-${cleanUsername}`;

    const existingChannel = guild.channels.cache.find(
        c => c.name === channelName && c.parentId === categoryId
    );

    if (existingChannel) {
        return interaction.editReply({ content: `Zaten aktif bir görüşme kanalınız var: <#${existingChannel.id}>` });
    }

    const newChannel = await guild.channels.create({
        name: channelName,
        type: ChannelType.GuildText,
        parent: categoryId,
        permissionOverwrites: [
            { id: guild.roles.everyone.id, deny: [PermissionsBitField.Flags.ViewChannel] },
            { id: user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] },
            { id: staffRoleId, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] }
        ]
    });

    const gorusmeEmbed = new EmbedBuilder()
        .setTitle('Üst Yetkiliyle Görüşme Talebi')
        .setAuthor({ name: user.tag, iconURL: user.displayAvatarURL() })
        .setDescription(`**Görüşme Talep Eden:** ${user}\n**Konu:** ${konu}\n**Detay:**\n${detay}`)
        .setColor('#e74c3c')
        .setTimestamp();

    const closeRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('close-gorusme-channel').setLabel('Görüşmeyi Kapat').setStyle(ButtonStyle.Danger).setEmoji('🔒')
    );

    await newChannel.send({
        content: `<@&${staffRoleId}> Yeni bir görüşme talebi var.`,
        embeds: [gorusmeEmbed],
        components: [closeRow]
    });

    await interaction.editReply({ content: `Üst yetkiliyle görüşme kanalınız oluşturuldu: ${newChannel}. Lütfen yetkililerin yanıtını bekleyin.` });
}

async function handleCloseChannelButton(interaction) {
    await interaction.deferUpdate();
    const { channel, member } = interaction;

    const categoryId = interaction.client?.config?.GORUSME_CONFIG?.categoryId || GORUSME_CATEGORY_ID;
    const staffRoleId = interaction.client?.config?.GORUSME_CONFIG?.staffRoleId || GORUSME_STAFF_ROLE_ID;

    if (channel.parentId !== categoryId) return;

    if (!member?.roles?.cache?.has(staffRoleId)) {
        return interaction.followUp({ content: 'Bu kanalı kapatma yetkiniz bulunmamaktadır.', flags: 64 });
    }

    await channel.delete().catch(e => console.error('[HATA] Kanal silinirken hata:', e));
}
