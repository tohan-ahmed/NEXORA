const { AuditLogEvent, PermissionsBitField } = require("discord.js");
const { pool, getGuild } = require("../db");
const { ownerId } = require("../config");
const { isBotOwner } = require("./owners");
const { sendLog } = require("./logging");

const recent = new Map();
const protectedActions = new Map([
  [AuditLogEvent.ChannelDelete, "Channel Delete"],
  [AuditLogEvent.RoleDelete, "Role Delete"],
  [AuditLogEvent.BotAdd, "Bot Add"],
  [AuditLogEvent.MemberBanAdd, "Member Ban"]
]);

async function inspectGuildAction(guild, auditType) {
  const settings = await getGuild(guild.id);
  if (!settings.antinuke_enabled) return;
  const entry = await guild.fetchAuditLogs({ type: auditType, limit: 1 })
    .then(logs => logs.entries.first()).catch(() => null);
  if (!entry || !entry.executor || entry.executor.bot) return;
  if (await isBotOwner(entry.executor.id)) return;

  const now = Date.now();
  const key = `${guild.id}:${entry.executor.id}:${auditType}`;
  const previous = recent.get(key) || [];
  const active = previous.filter(t => now - t < 10000);
  active.push(now);
  recent.set(key, active);

  await pool.query(
    "INSERT INTO audit_actions (guild_id, executor_id, action) VALUES ($1,$2,$3)",
    [guild.id, entry.executor.id, String(auditType)]
  );

  const actionName = protectedActions.get(auditType) || "Protected Action";
  await sendLog(guild, "🛡️ AntiNuke Alert", `**Executor:** <@${entry.executor.id}>\n**Action:** ${actionName}\n**Count in 10s:** ${active.length}`);

  if (active.length >= settings.antinuke_threshold) {
    const member = await guild.members.fetch(entry.executor.id).catch(() => null);
    if (member && member.bannable) {
      await member.ban({ reason: "NEXORA AntiNuke: action threshold exceeded" }).catch(err =>
        console.error("AntiNuke ban failed:", err.message)
      );
    } else if (member) {
      const manageable = member.roles.cache.filter(role =>
        role.editable && role.id !== guild.id
      );
      if (manageable.size) {
        await member.roles.remove(manageable, "NEXORA AntiNuke: action threshold exceeded").catch(() => {});
      }
    }
  }
}

function registerAntiNuke(client) {
  client.on("channelDelete", channel => {
    if (channel.guild) inspectGuildAction(channel.guild, AuditLogEvent.ChannelDelete)
      .catch(err => console.error("AntiNuke channel event:", err.message));
  });
  client.on("roleDelete", role => {
    inspectGuildAction(role.guild, AuditLogEvent.RoleDelete)
      .catch(err => console.error("AntiNuke role event:", err.message));
  });
  client.on("guildBanAdd", ban => {
    inspectGuildAction(ban.guild, AuditLogEvent.MemberBanAdd)
      .catch(err => console.error("AntiNuke ban event:", err.message));
  });
  client.on("guildMemberAdd", member => {
    if (member.user.bot) inspectGuildAction(member.guild, AuditLogEvent.BotAdd)
      .catch(err => console.error("AntiNuke bot event:", err.message));
  });
}
module.exports = { registerAntiNuke };
