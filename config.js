require('dotenv').config();

module.exports = {
    // Bot'un kimlik bilgileri
    prefix: '!',
    token: process.env.TOKEN,
    clientId: process.env.CLIENT_ID,
    guildId: process.env.GUILD_ID,
    
    // Mesaj logları için kanal ID'si
    LOG_CHANNEL_ID: process.env.LOG_CHANNEL_ID,

    // Anti-Reklam Sistemi Ayarları
    ALLOWED_ROLES_ANTI_AD: ['1277916392926085151', '1188389290292551740'], // Reklam yapmasına izin verilen rol ID'leri
    MUTE_ROLE_ID: '1235246562628603925', // Mute rolünün ID'si
    AD_LINKS: ['discord.gg', 'discord.com/invite', 'dlive.tv', 'twitch.tv'], // Yasaklı reklam bağlantıları
    MAX_ADS: 3, // Mute verilmeden önceki maksimum reklam deneme sayısı
    MUTE_DURATION_MS: 24 * 60 * 60 * 1000, // 24 saat (milisaniye cinsinden)
    userAds: new Map(), // Kullanıcıların reklam deneme sayısını tutar

    // Ticket (Bilet) Sistemi Ayarları
    TICKET_CHANNEL_ID: '1234966836936704083', // Bilet oluşturma mesajının olduğu kanal
    TICKET_CATEGORY_ID: '1268509251911811175', // Bilet kanallarının oluşturulacağı kategori
    TICKET_STAFF_ROLE_ID: '1236317902295138304', // Biletleri yönetebilecek yetkili rolü

    // Diğer Sabitler
    DM_LOG_CHANNEL_ID: '1235584702308552765', // DM loglarının gönderileceği kanal
    
    // Bildirim ve Rol Sistemi
    REACTION_CHANNEL_ID: '1235112746329178165', 
    REACTION_MESSAGE_ID: '1269356111308525660',

    // Boost tepki 
    CHANNEL1_ID: '1238505799475794043',  

    ROLE_EMOJI_MAP: {
        // Standart emojiler için emoji karakterini kullan:
        '🎊': '1238180102454513845', 
        '🎉': '1238180308608749689',
        '🎲': '1238181107741098115',
        '🐦': '1238181182353440818', 
        '🧾': '1238181268064309329',
        '💰': '1238183161188581447',
        '🔔': '1247620206524764171',
        '❔': '1247620556082384989',

        },
    // Başvuru ve Üst Yetkili Görüşme Sistemi
    APPLICATION_CONFIG: {
        staffRoleId: '1243478734078742579',
        requiredRoles: ['1243478734078742579', '1216094391060529393', '1188389290292551740'],
        resultChannelId: '1277638999464214558',
        yetkiliChannelId: '1268544826727600168',
        helperChannelId: '1268544982768160788',
        approvedEmoji: '<:med_onaylandi:1284130169417764907>',
        rejectedEmoji: '<:med_reddedildi:1284130046902145095>',
    },
    GORUSME_CONFIG: {
        categoryId: '1268509251911811175',
        staffRoleId: '1236317902295138304',
    },
};
