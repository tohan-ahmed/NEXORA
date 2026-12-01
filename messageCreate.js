const { pool } = require("../db");
module.exports = async function onMessageCreate(message) {
  if (!message.guild || message.author.bot) return;
  // Simple XP cooldown: one XP grant per user per 60 seconds.
  const key = `${message.guild.id}:${message.author.id}`;
  const now = Date.now();
  global.__nexoraXpCooldown ||= new Map();
  const last = global.__nexoraXpCooldown.get(key) || 0;
  if (now - last < 60000) return;
  global.__nexoraXpCooldown.set(key, now);
  const gain = 5 + Math.floor(Math.random() * 6);
  await pool.query(`
    INSERT INTO user_xp (guild_id,user_id,xp,level) VALUES ($1,$2,$3,0)
    ON CONFLICT (guild_id,user_id) DO UPDATE SET xp=user_xp.xp + EXCLUDED.xp
  `, [message.guild.id,message.author.id,gain]);
};
