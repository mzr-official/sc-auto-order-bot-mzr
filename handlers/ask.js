const db = require('../db');

const handleAskStart = async (ctx) => {
  ctx.session.askingQuestion = true;
  ctx.reply('📝 Silakan ketik pertanyaan Anda untuk admin:');
};

const handleAskQuestion = async (ctx) => {
  try {
    const question = ctx.message.text;
    const user = db.users.getByTelegramId(ctx.from.id);

    const askId = db.askHistory.create(user.id, question);

    ctx.replyWithMarkdown(`✅ *Pertanyaan Terkirim*\n\nTerima kasih atas pertanyaan Anda. Admin akan menjawab segera.\n\nID Pertanyaan: #${askId}`);

    ctx.session.askingQuestion = false;

    // Notify admins
    const adminIds = process.env.ADMIN_IDS.split(',').map(id => parseInt(id.trim()));
    
    for (const adminId of adminIds) {
      try {
        const notifyMessage = `
📬 *PERTANYAAN BARU*

👤 Dari: @${user.username} (${user.telegram_id})
📝 Pertanyaan: ${question}
🕐 Waktu: ${new Date().toLocaleString('id-ID')}

💬 Balas dengan: /reply ${user.telegram_id} [jawaban]`;

        await ctx.telegram.sendMessage(adminId, notifyMessage, {
          parse_mode: 'Markdown'
        });
      } catch (error) {
        console.error('Error notifying admin:', error);
      }
    }
  } catch (error) {
    console.error('Error asking question:', error);
    ctx.reply('❌ Error. Silakan coba lagi.');
  }
};

const handleAdminReply = async (ctx) => {
  try {
    const args = ctx.message.text.split(' ');
    
    if (args.length < 3) {
      return ctx.reply('❌ Format salah. Gunakan: /reply [user_id] [jawaban]');
    }

    const userId = parseInt(args[1]);
    const answer = args.slice(2).join(' ');

    const user = db.users.getById(userId);
    if (!user) {
      return ctx.reply('❌ User tidak ditemukan.');
    }

    const unanswered = db.askHistory.getUnanswered();
    const question = unanswered.find(q => q.user_id === userId);

    if (!question) {
      return ctx.reply('❌ Pertanyaan tidak ditemukan atau sudah dijawab.');
    }

    db.askHistory.answer(question.id, answer, ctx.from.id);

    ctx.reply('✅ Jawaban terkirim ke user.');

    // Send to user
    const userMessage = `💬 *JAWABAN DARI ADMIN*\n\n📝 Pertanyaan Anda: ${question.question}\n\n📋 Jawaban:\n${answer}`;
    
    try {
      await ctx.telegram.sendMessage(user.telegram_id, userMessage, {
        parse_mode: 'Markdown'
      });
    } catch (error) {
      console.error('Error sending answer to user:', error);
      ctx.reply('⚠️ Jawaban terkirim tapi gagal sampai ke user (mungkin user blocking bot).');
    }

    db.adminLogs.log(ctx.from.id, 'answer_question', question.id, answer);
  } catch (error) {
    console.error('Error replying:', error);
    ctx.reply('❌ Error. Silakan cek format command.');
  }
};

module.exports = {
  handleAskStart,
  handleAskQuestion,
  handleAdminReply
};
