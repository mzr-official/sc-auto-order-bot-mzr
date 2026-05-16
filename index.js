const { Telegraf, session } = require('telegraf');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const db = require('./db');
const userHandler = require('./handlers/user');
const adminHandler = require('./handlers/admin');
const orderHandler = require('./handlers/order');
const askHandler = require('./handlers/ask');
const { setupSessionMiddleware } = require('./utils/helpers');

// Validate environment variables
if (!process.env.BOT_TOKEN) {
  console.error('❌ BOT_TOKEN tidak ditemukan di .env');
  process.exit(1);
}

if (!process.env.ADMIN_IDS) {
  console.error('❌ ADMIN_IDS tidak ditemukan di .env');
  process.exit(1);
}

// Create data directory if not exists
const dataDir = path.dirname(process.env.DB_PATH || './data/bot.db');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Initialize database
db.initializeDatabase();

// Create bot instance
const bot = new Telegraf(process.env.BOT_TOKEN);

// Setup session middleware
bot.use(setupSessionMiddleware());

console.log('🤖 Telegram Bot Starting...');
console.log('📁 Database path:', process.env.DB_PATH);
console.log('👤 Admin IDs:', process.env.ADMIN_IDS);

// ============ USER HANDLERS ============

bot.start((ctx) => userHandler.handleStart(ctx));
bot.help((ctx) => userHandler.handleHelp(ctx));
bot.command('menu', (ctx) => userHandler.handleMenu(ctx));
bot.command('myorder', (ctx) => userHandler.handleMyOrder(ctx));
bot.command('ask', (ctx) => askHandler.handleAskStart(ctx));

// ============ ADMIN HANDLERS ============

bot.command('admin', (ctx) => {
  const adminIds = process.env.ADMIN_IDS.split(',').map(id => parseInt(id.trim()));
  if (adminIds.includes(ctx.from.id)) {
    adminHandler.handleAdminPanel(ctx);
  } else {
    ctx.reply('❌ Anda bukan admin.');
  }
});

bot.command('reply', (ctx) => {
  const adminIds = process.env.ADMIN_IDS.split(',').map(id => parseInt(id.trim()));
  if (adminIds.includes(ctx.from.id)) {
    askHandler.handleAdminReply(ctx);
  } else {
    ctx.reply('❌ Anda bukan admin.');
  }
});

// ============ CALLBACK QUERIES ============

bot.on('callback_query', async (ctx) => {
  const data = ctx.callbackQuery.data;
  
  try {
    // Menu callbacks
    if (data === 'menu_products') {
      await userHandler.showProducts(ctx);
    } else if (data.startsWith('product_')) {
      const productId = parseInt(data.split('_')[1]);
      await orderHandler.handleProductSelect(ctx, productId);
    } else if (data === 'menu_myorder') {
      await userHandler.handleMyOrder(ctx);
    } else if (data === 'menu_ask') {
      await askHandler.handleAskStart(ctx);
    }
    // Admin panel callbacks
    else if (data === 'admin_panel') {
      const adminIds = process.env.ADMIN_IDS.split(',').map(id => parseInt(id.trim()));
      if (adminIds.includes(ctx.from.id)) {
        await adminHandler.handleAdminPanel(ctx);
      }
    } else if (data === 'admin_qris') {
      const adminIds = process.env.ADMIN_IDS.split(',').map(id => parseInt(id.trim()));
      if (adminIds.includes(ctx.from.id)) {
        ctx.reply('📸 Silakan kirim foto QRIS baru Anda:');
        ctx.session.awaitingQRISPhoto = true;
      }
    } else if (data === 'admin_products') {
      const adminIds = process.env.ADMIN_IDS.split(',').map(id => parseInt(id.trim()));
      if (adminIds.includes(ctx.from.id)) {
        await adminHandler.showProductManager(ctx);
      }
    } else if (data === 'admin_add_product') {
      const adminIds = process.env.ADMIN_IDS.split(',').map(id => parseInt(id.trim()));
      if (adminIds.includes(ctx.from.id)) {
        ctx.reply('📝 Masukkan nama produk:');
        ctx.session.addingProduct = { step: 'name' };
      }
    } else if (data === 'admin_orders') {
      const adminIds = process.env.ADMIN_IDS.split(',').map(id => parseInt(id.trim()));
      if (adminIds.includes(ctx.from.id)) {
        await adminHandler.showPendingOrders(ctx);
      }
    } else if (data.startsWith('approve_')) {
      const adminIds = process.env.ADMIN_IDS.split(',').map(id => parseInt(id.trim()));
      if (adminIds.includes(ctx.from.id)) {
        const orderId = parseInt(data.split('_')[1]);
        await orderHandler.handleApproveOrder(ctx, orderId);
      }
    } else if (data.startsWith('reject_')) {
      const adminIds = process.env.ADMIN_IDS.split(',').map(id => parseInt(id.trim()));
      if (adminIds.includes(ctx.from.id)) {
        const orderId = parseInt(data.split('_')[1]);
        ctx.reply('📝 Masukkan alasan penolakan:');
        ctx.session.rejectingOrder = { orderId };
      }
    }

    await ctx.answerCbQuery();
  } catch (error) {
    console.error('❌ Callback error:', error);
    ctx.answerCbQuery('Error processing request', true);
  }
});

// ============ MESSAGE HANDLERS ============

bot.on('message', async (ctx) => {
  try {
    // Handle product selection input
    if (ctx.session.selectingProduct) {
      const productId = parseInt(ctx.message.text);
      await orderHandler.handleProductSelect(ctx, productId);
    }
    // Handle order input data
    else if (ctx.session.orderingProduct) {
      await orderHandler.handleOrderInput(ctx);
    }
    // Handle QRIS photo upload
    else if (ctx.session.awaitingQRISPhoto) {
      await adminHandler.handleQRISUpload(ctx);
    }
    // Handle order proof upload
    else if (ctx.session.awaitingProofPhoto) {
      await orderHandler.handleProofUpload(ctx);
    }
    // Handle add product steps
    else if (ctx.session.addingProduct) {
      await adminHandler.handleAddProductStep(ctx);
    }
    // Handle reject order
    else if (ctx.session.rejectingOrder) {
      await orderHandler.handleRejectOrder(ctx);
    }
    // Handle ask text
    else if (ctx.session.askingQuestion) {
      await askHandler.handleAskQuestion(ctx);
    }
  } catch (error) {
    console.error('❌ Message error:', error);
    ctx.reply('❌ Terjadi error. Silakan coba lagi.');
  }
});

// ============ PHOTO HANDLERS ============

bot.on('photo', async (ctx) => {
  try {
    if (ctx.session.awaitingQRISPhoto) {
      await adminHandler.handleQRISUpload(ctx);
    } else if (ctx.session.awaitingProofPhoto) {
      await orderHandler.handleProofUpload(ctx);
    }
  } catch (error) {
    console.error('❌ Photo error:', error);
    ctx.reply('❌ Error processing photo.');
  }
});

// ============ ERROR HANDLING ============

bot.catch((err) => {
  console.error('❌ Bot Error:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection:', reason);
});

// ============ START BOT ============

bot.launch({
  polling: {
    interval: 300,
    limit: 100,
    timeout: 20,
    allowedUpdates: ['message', 'callback_query', 'photo']
  }
}).then(() => {
  console.log('✅ Bot Started Successfully!');
  console.log('🚀 Polling mode active');
}).catch(err => {
  console.error('❌ Failed to start bot:', err);
  process.exit(1);
});

// Enable graceful stop
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
