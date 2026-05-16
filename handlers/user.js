const db = require('../db');

const handleStart = async (ctx) => {
  const user = db.users.getOrCreate(ctx.from.id, {
    username: ctx.from.username,
    first_name: ctx.from.first_name,
    last_name: ctx.from.last_name
  });

  const welcomeMessage = `
👋 Selamat datang di *Auto Order Bot*!

📦 Bot ini menyediakan:
• Produk digital berkualitas
• Sistem pembayaran QRIS
• Layanan customer support

📋 *Perintah Utama:*
/menu - Menu utama
/myorder - Lihat pesanan saya
/ask - Tanya ke admin
/help - Bantuan
  `;

  ctx.replyWithMarkdown(welcomeMessage);
  await handleMenu(ctx);
};

const handleHelp = async (ctx) => {
  const helpMessage = `
❓ *BANTUAN*

📋 *Perintah Tersedia:*
/start - Mulai bot
/menu - Tampilkan menu
/myorder - Lihat pesanan saya
/ask - Tanya ke admin
/help - Tampilkan bantuan ini

🛒 *Cara Membeli:*
1. Masuk ke /menu
2. Pilih produk yang ingin dibeli
3. Masukkan data yang diperlukan
4. Scan QRIS dan transfer
5. Upload bukti transfer
6. Tunggu konfirmasi admin

💬 *Cara Tanya Admin:*
1. Ketik /ask atau pilih "📞 Tanya Admin" di menu
2. Ketik pertanyaan Anda
3. Admin akan menjawab di chat ini

📞 *Jika Ada Masalah:*
Gunakan /ask untuk menghubungi admin kami
  `;

  ctx.replyWithMarkdown(helpMessage);
};

const handleMenu = async (ctx) => {
  const keyboard = {
    inline_keyboard: [
      [
        { text: '📦 Lihat Produk', callback_data: 'menu_products' },
        { text: '📋 Pesanan Saya', callback_data: 'menu_myorder' }
      ],
      [
        { text: '📞 Tanya Admin', callback_data: 'menu_ask' }
      ]
    ]
  };

  ctx.replyWithMarkdown('🏠 *MENU UTAMA*\n\nPilih salah satu opsi di bawah:', {
    reply_markup: keyboard
  });
};

const showProducts = async (ctx) => {
  const products = db.products.getAll();
  
  if (products.length === 0) {
    return ctx.reply('📭 Tidak ada produk yang tersedia saat ini.');
  }

  let message = '📦 *DAFTAR PRODUK*\n\n';
  const keyboard = { inline_keyboard: [] };

  products.forEach((product, index) => {
    message += `${index + 1}. *${product.name}*\n`;
    message += `   💵 Rp${product.price.toLocaleString('id-ID')}\n`;
    message += `   📊 Stok: ${product.stock}\n`;
    if (product.description) {
      message += `   📝 ${product.description}\n`;
    }
    message += '\n';

    keyboard.inline_keyboard.push([
      { text: `Beli ${product.name}`, callback_data: `product_${product.id}` }
    ]);
  });

  message += '\nKlik tombol di bawah untuk membeli:';

  ctx.replyWithMarkdown(message, {
    reply_markup: keyboard
  });
};

const handleMyOrder = async (ctx) => {
  const user = db.users.getByTelegramId(ctx.from.id);
  if (!user) {
    return ctx.reply('❌ User tidak ditemukan.');
  }

  const orders = db.orders.getByUserId(user.id);

  if (orders.length === 0) {
    return ctx.reply('📭 Anda belum memiliki pesanan apapun.');
  }

  let message = '📋 *PESANAN SAYA*\n\n';

  orders.forEach((order, index) => {
    message += `${index + 1}. *${order.product_name}*\n`;
    message += `   💵 Rp${order.total_price.toLocaleString('id-ID')}\n`;
    message += `   📌 Status: ${order.status}\n`;
    message += `   🕐 ${new Date(order.created_at).toLocaleString('id-ID')}\n`;
    if (order.admin_note) {
      message += `   📝 Catatan: ${order.admin_note}\n`;
    }
    message += '\n';
  });

  ctx.replyWithMarkdown(message);
};

module.exports = {
  handleStart,
  handleHelp,
  handleMenu,
  showProducts,
  handleMyOrder
};
