const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  SlashCommandBuilder,
  PermissionsBitField,
  ChannelType
} = require('discord.js');

const DEFAULT_CHANNEL_ID = '1243477217443315776'; // Gerekirse hedef kanal ID'siyle değiştir

module.exports = {
  name: 'basvurupanel',
  aliases: ['basvurular', 'panel'],
  data: new SlashCommandBuilder()
    .setName('basvurupanel')
    .setDescription('Yetkili ve Helper başvuru butonlarını gönderir.')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator),

  async execute(clientOrInteraction, maybeMessage) {
    const isPrefix = Boolean(maybeMessage);
    const source = isPrefix ? maybeMessage : clientOrInteraction;
    const client = isPrefix ? clientOrInteraction : source.client;

    if (isPrefix && source.channel?.type === ChannelType.DM) return;

    const isSlash =
      !isPrefix &&
      typeof source.isChatInputCommand === 'function' &&
      source.isChatInputCommand();

    const member = source.member;
    if (!member?.permissions?.has(PermissionsBitField.Flags.Administrator)) {
      const msg = 'Bu komutu kullanmak için yönetici olmalısın.';
      return isSlash
        ? source.reply({ content: msg, flags: 64 }).catch(() => null)
        : source.reply(msg).catch(() => null);
    }

    const channelId =
      client?.config?.APPLICATION_CONFIG?.panelChannelId || DEFAULT_CHANNEL_ID;
    const channel =
      client.channels.cache.get(channelId) ||
      await client.channels.fetch(channelId).catch(() => null);

    if (!channel) {
      const msg = 'Panel kanalını bulamadım.';
      return isSlash
        ? source.reply({ content: msg, flags: 64 }).catch(() => null)
        : source.reply(msg).catch(() => null);
    }

    const guild = source.guild || channel.guild;
    const footerData = { text: 'MED | Görevli Alım' };
    const guildIcon = guild?.iconURL();
    if (guildIcon) {
      footerData.iconURL = guildIcon;
    }

    const embed = new EmbedBuilder()
      .setTitle('Görevli Başvurusu')
      .setThumbnail('https://cdn-icons-png.flaticon.com/512/1614/1614997.png')
      .setDescription(
        '• **Personel Başvurusu Yapmak İstiyorsanız Butona Tıklayabilirsiniz!**\n  ◦ Bilgileri Okumadan Başvuru Yapmayınız.'
      )
      .setColor('#4f640b')
      .setFooter(footerData);

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('yetkiliBaşvuru')
        .setLabel('Yetkili Başvuru')
        .setEmoji({ id: '1235236274676437032', name: 'med_yetki' })
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId('helperBaşvuru')
        .setLabel('Helper Başvuru')
        .setEmoji({ id: '1235316485942022185', name: 'owo' })
        .setStyle(ButtonStyle.Primary)
    );

    await channel.send({ embeds: [embed], components: [row] });

    if (isSlash) {
      await source.reply({ content: `Panel ${channel} kanalına gönderildi.`, flags: 64 }).catch(() => null);
    } else {
      await source.react('✅').catch(() => null);
    }
  },

  async interact(interaction) {
    return this.execute(interaction);
  }
};
