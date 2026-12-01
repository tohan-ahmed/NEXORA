const { pool } = require("../db");
const { ownerId } = require("../config");

async function isBotOwner(userId) {
  if (userId === ownerId) return true;
  const result = await pool.query("SELECT 1 FROM extra_owners WHERE user_id=$1", [userId]);
  return result.rowCount > 0;
}
module.exports = { isBotOwner };
