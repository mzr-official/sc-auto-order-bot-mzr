const db = require('../db');

const handleProductSelect = async (ctx, productId) => {
  const product = db.products.getById(productId);
  
  if (!product) {
    return ctx.reply('❌ Produk tidak ditemukan.');
  }

  if (product.stock <= 0) {
    return ctx.reply('❌ Stok produk sudah habis.');
  }

  ctx.session.orderingProduct = {
    productId,
    step: 'input'
  };

  ctx.replyWithMarkdown(`
📦 *${product.name}*
💵 Harga: Rp${product.price.toLocaleString('id-ID')}
📝 Deskripsi: ${product.description || 'Tidak ada'}\n
Silakan masukkan data yang diperlukan (misal: ID game, nomor HP, email, dll):`);
};

const handleOrderInput = async (ctx) => {
  const { orderingProduct } = ctx.session;
  const inputData = ctx.message.text;
  const product = db.products.getById(orderingProduct.productId);

  // Create order
  const user = db.users.getByTelegramId(ctx.from.id);
  const orderId = db.orders.create(
    user.id,
    orderingProduct.productId,
    inputData,
    product.price
  );

  // Show QRIS
  const qrisPhotoId = db.settings.get('qris_photo_id');
  
  let message = `✅ *Pesanan Berhasil Dibuat!*\n\n`;
  message += `🆔 Order ID: #${orderId}\n`;
  message += `📦 Produk: ${product.name}\n`;
  message += `💵 Total: Rp${product.price.toLocaleString('id-ID')}\n\n`;
  message += `📲 *INSTRUKSI PEMBAYARAN:*\n`;
  message += `1. Scan QRIS di atas dengan aplikasi e-wallet Anda\n`;
  message += `2. Masukkan jumlah: Rp${product.price}\n`;
  message += `3. Selesaikan transaksi\n`;
  message += `4. Ambil screenshot bukti transfer\n`;
  message += `5. Kirim foto bukti ke bot ini\n\n`;
  message += `⏰ Waktu pembayaran: 15 menit`;

  ctx.session.orderingProduct.orderId = orderId;
  ctx.session.orderingProduct.step = 'proof';
  ctx.session.awaitingProofPhoto = true;

  if (qrisPhotoId) {
    await ctx.telegram.sendPhoto(
      ctx.chat.id,
      qrisPhotoId,
      {
        caption: message,
        parse_mode: 'Markdown'
      }
    );
  } else {
    ctx.replyWithMarkdown(`⚠️ QRIS belum diatur oleh admin.\n\n${message}`);
  }
};

const handleProofUpload = async (ctx) => {
  try {
    if (!ctx.message.photo) {
      return ctx.reply('❌ Harap kirim foto.');
    }

    const { orderingProduct } = ctx.session;
    if (!orderingProduct || !orderingProduct.orderId) {
      return ctx.reply('❌ Session expired. Silakan mulai dari awal.');
    }

    const photoId = ctx.message.photo[ctx.message.photo.length - 1].file_id;
    db.orders.setProofPhoto(orderingProduct.orderId, photoId);

    ctx.replyWithMarkdown(`✅ *Bukti Transfer Diterima*\n\nPesanan Anda sedang ditinjau oleh admin. Anda akan menerima notifikasi saat pesanan diproses.\n\nOrder ID: #${orderingProduct.orderId}`);

    ctx.session.orderingProduct = null;
    ctx.session.awaitingProofPhoto = false;

    // Notify admins
    const adminIds = process.env.ADMIN_IDS.split(',').map(id => parseInt(id.trim()));
    const order = db.orders.getById(orderingProduct.orderId);
    const user = db.users.getById(order.user_id);

    for (const adminId of adminIds) {
      try {
        const notifyMessage = `
🔔 *PESANAN BARU - BUKTI TRANSFER DITERIMA*

🆔 Order ID: #${order.id}
👤 Dari: @${user.username}
📦 Produk: ${db.products.getById(order.product_id).name}
💵 Total: Rp${order.total_price.toLocaleString('id-ID')}
📝 Data: ${order.input_data}
🕐 Waktu: ${new Date().toLocaleString('id-ID')}

Silakan cek pesanan ini di panel admin.`;

        await ctx.telegram.sendPhoto(
          adminId,
          photoId,
          {
            caption: notifyMessage,
            parse_mode: 'Markdown'
          }
        );
      } catch (error) {
        console.error('Error notifying admin:', error);
      }
    }
  } catch (error) {
    console.error('Error uploading proof:', error);
    ctx.reply('❌ Error saat upload foto.');
  }
};

const handleApproveOrder = async (ctx, orderId) => {
  try {
    const order = db.orders.getById(orderId);
    if (!order) {
      return ctx.reply('❌ Pesanan tidak ditemukan.');
    }

    db.orders.updateStatus(orderId, 'success');
    
    // Get product info
    const product = db.products.getById(order.product_id);
    const user = db.users.getById(order.user_id);
    
    // Decrease stock
    db.products.decreaseStock(order.product_id, 1);
    
    // Send delivery data to user
    const deliveryData = product.delivery_data || 'Data pengiriman tidak tersedia';
    
    ctx.replyWithMarkdown(`✅ Pesanan #${orderId} disetujui.\n\nProduk dikirim ke user.`);

    // Notify user
    const deliveryMessage = `✅ *PESANAN DISETUJUI*\n\n🎉 Pembelian Anda telah dikonfirmasi!\n\n📦 Produk: ${product.name}\n\n🎁 *Data Produk:*\n\`\`\`\n${deliveryData}\n\`\`\`\n\nTerima kasih telah berbelanja!`;
    
    try {
      await ctx.telegram.sendMessage(user.telegram_id, deliveryMessage, {
        parse_mode: 'Markdown'
      });
    } catch (error) {
      console.error('Error sending delivery to user:', error);
    }

    db.adminLogs.log(ctx.from.id, 'approve_order', orderId, `Order #${orderId} approved`);
  } catch (error) {
    console.error('Error approving order:', error);
    ctx.reply('❌ Error approving order.');
  }
};

const handleRejectOrder = async (ctx) => {
  try {
    const { rejectingOrder } = ctx.session;
    const reason = ctx.message.text;

    db.orders.updateStatus(rejectingOrder.orderId, 'rejected', reason);

    const order = db.orders.getById(rejectingOrder.orderId);
    const user = db.users.getById(order.user_id);

    ctx.reply(`✅ Pesanan #${rejectingOrder.orderId} ditolak.`);

    // Notify user
    const rejectMessage = `❌ *PESANAN DITOLAK*\n\n😔 Maaf, pesanan Anda ditolak.\n\n📝 Alasan: ${reason}\n\nAnda dapat mencoba lagi atau hubungi admin untuk informasi lebih lanjut.`;
    
    try {
      await ctx.telegram.sendMessage(user.telegram_id, rejectMessage, {
        parse_mode: 'Markdown'
      });
    } catch (error) {
      console.error('Error sending rejection to user:', error);
    }

    ctx.session.rejectingOrder = null;
    db.adminLogs.log(ctx.from.id, 'reject_order', rejectingOrder.orderId, reason);
  } catch (error) {
    console.error('Error rejecting order:', error);
    ctx.reply('❌ Error rejecting order.');
  }
};

module.exports = {
  handleProductSelect,
  handleOrderInput,
  handleProofUpload,
  handleApproveOrder,
  handleRejectOrder
};
