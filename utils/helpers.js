const fs = require('fs');

const setupSessionMiddleware = () => {
  const sessionFile = process.env.SESSION_FILE || './sessions.json';

  const loadSessions = () => {
    if (fs.existsSync(sessionFile)) {
      const data = fs.readFileSync(sessionFile, 'utf-8');
      return JSON.parse(data);
    }
    return {};
  };

  const saveSessions = (sessions) => {
    fs.writeFileSync(sessionFile, JSON.stringify(sessions, null, 2));
  };

  let sessions = loadSessions();

  return (ctx, next) => {
    const key = ctx.from ? ctx.from.id.toString() : 'default';
    
    if (!sessions[key]) {
      sessions[key] = {};
    }

    ctx.session = sessions[key];

    const promise = next();

    sessions[key] = ctx.session;
    saveSessions(sessions);

    return promise;
  };
};

const formatRupiah = (number) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
  }).format(number);
};

const formatDate = (date) => {
  return new Date(date).toLocaleString('id-ID');
};

module.exports = {
  setupSessionMiddleware,
  formatRupiah,
  formatDate
};
