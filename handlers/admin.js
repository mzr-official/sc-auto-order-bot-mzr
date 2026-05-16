const db = require('../db');

const handleAdminPanel = async (ctx) => {
  const keyboard = {
    inline_keyboard: [
      [
        { text: '🖼️ Ganti QRIS', callback_data: 'admin_qris' },
        { text: '📋 Lihat QRIS Saat Ini', callback_data: 'admin_view_qris' }
      ],
      [
        { text: '📦 Kelola Produk', callback_data: 'admin_products' },
        { text: '📋 Lihat Pesanan', callback_data: 'admin_orders' }
      ]
    ]
  };

  ctx.replyWithMarkdown('⚙️ *ADMIN PANEL*\n\nPilih opsi di bawah:', {
    reply_markup: keyboard
  });
};

const handleQRISUpload = async (ctx) => {
  try {
    if (!ctx.message.photo) {
      return ctx.reply('❌ Harap kirim foto QRIS.');
    }

    const photoId = ctx.message.photo[ctx.message.photo.length - 1].file_id;
    db.settings.set('qris_photo_id', photoId);

    ctx.reply('✅ QRIS berhasil diperbarui!');
    ctx.session.awaitingQRISPhoto = false;
  } catch (error) {
    console.error('Error uploading QRIS:', error);
    ctx.reply('❌ Error saat upload QRIS.');
  }
};

const showProductManager = async (ctx) => {
  const products = db.products.getAll();
  
  let message = '📦 *KELOLA PRODUK*\n\n';
  
  if (products.length > 0) {
    message += '*Produk yang ada:*\n';
    products.forEach((p, i) => {
      message += `${i + 1}. ${p.name} - Rp${p.price} (Stok: ${p.stock})\n`;
    });
    message += '\n';
  }

  const keyboard = {
    inline_keyboard: [
      [{ text: '➕ Tambah Produk', callback_data: 'admin_add_product' }]
    ]
  };

  ctx.replyWithMarkdown(message, {
    reply_markup: keyboard
  });
};

const handleAddProductStep = async (ctx) => {
  const { addingProduct } = ctx.session;

  if (!addingProduct) {
    ctx.session.addingProduct = { step: 'name' };
    return ctx.reply('📝 Masukkan nama produk:');
  }

  const { step } = addingProduct;
  const input = ctx.message.text;

  if (step === 'name') {
    ctx.session.addingProduct.name = input;
    ctx.session.addingProduct.step = 'price';
    ctx.reply('💵 Masukkan harga (angka saja):');
  } else if (step === 'price') {
    const price = parseInt(input);
    if (isNaN(price) || price <= 0) {
      return ctx.reply('❌ Harga harus berupa angka positif.');
    }
    ctx.session.addingProduct.price = price;
    ctx.session.addingProduct.step = 'stock';
    ctx.reply('📊 Masukkan stok (angka saja):');
  } else if (step === 'stock') {
    const stock = parseInt(input);
    if (isNaN(stock) || stock <= 0) {
      return ctx.reply('❌ Stok harus berupa angka positif.');
    }
    ctx.session.addingProduct.stock = stock;
    ctx.session.addingProduct.step = 'description';
    ctx.reply('📝 Masukkan deskripsi produk (atau kirim "-" untuk skip):');
  } else if (step === 'description') {
    const description = input === '-' ? '' : input;
    ctx.session.addingProduct.description = description;
    ctx.session.addingProduct.step = 'delivery';
    ctx.reply('🎁 Masukkan data delivery (misal: Kode voucher: XXXXX atau Username: user1 Password: pass123):');
  } else if (step === 'delivery') {
    const delivery = input;
    
    const productId = db.products.create(
      ctx.session.addingProduct.name,
      ctx.session.addingProduct.price,
      ctx.session.addingProduct.stock,
      ctx.session.addingProduct.description,
      delivery
    );

    ctx.replyWithMarkdown(`✅ Produk berhasil ditambahkan!\n\nID: ${productId}\nNama: ${ctx.session.addingProduct.name}\nHarga: Rp${ctx.session.addingProduct.price}\nStok: ${ctx.session.addingProduct.stock}`);
    
    ctx.session.addingProduct = null;
    db.adminLogs.log(ctx.from.id, 'add_product', productId, `${ctx.session.addingProduct.name}`);
  }
};

const showPendingOrders = async (ctx) => {
  const orders = db.orders.getPending();

  if (orders.length === 0) {
    return ctx.reply('📭 Tidak ada pesanan yang tertunda.');
  }

  for (const order of orders) {
    let message = `📦 *PESANAN BARU*\n\n`;
    message += `🆔 Order ID: #${order.id}\n`;
    message += `👤 User: @${order.username} (${order.telegram_id})\n`;
    message += `📦 Produk: ${order.product_name}\n`;
    message += `💵 Harga: Rp${order.price.toLocaleString('id-ID')}\n`;
    message += `📥 Total: Rp${order.total_price.toLocaleString('id-ID')}\n`;
    message += `📝 Data Input: ${order.input_data}\n`;
    message += `🕐 Waktu: ${new Date(order.created_at).toLocaleString('id-ID')}\n`;

    const keyboard = {
      inline_keyboard: [
        [
          { text: '✅ Terima', callback_data: `approve_${order.id}` },
          { text: '❌ Tolak', callback_data: `reject_${order.id}` }
        ]
      ]
    };

    // Send proof photo if exists
    if (order.proof_photo_id) {
      try {
        await ctx.telegram.sendPhoto(
          ctx.chat.id,
          order.proof_photo_id,
          {
            caption: message,
            parse_mode: 'Markdown',
            reply_markup: keyboard
          }
        );
      } catch (error) {
        ctx.replyWithMarkdown(message, { reply_markup: keyboard });
      }
    } else {
      ctx.replyWithMarkdown(message, { reply_markup: keyboard });
    }
  }
};

module.exports = {
  handleAdminPanel,
  handleQRISUpload,
  showProductManager,
  handleAddProductStep,
  showPendingOrders
};
