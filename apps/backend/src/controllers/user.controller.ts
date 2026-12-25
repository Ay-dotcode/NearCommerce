import { db } from "@/config/database";
import redisClient from "@/config/redis";
import { JWT_ACCESS_EXPIRY_SECONDS } from "@/constants";
import { releaseHouseholdLists } from "@/services/account.service";
import { Request, Response } from "express";

class AccountDeletionError extends Error {}

export const deleteAccount = async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    const { rows: userRows } = await client.query(
      "SELECT role FROM users WHERE id = $1 FOR UPDATE",
      [userId],
    );
    if (!userRows.length) throw new AccountDeletionError("User not found.");
    if (userRows[0].role === "SYSTEM_ADMIN")
      throw new AccountDeletionError(
        "SYSTEM_ADMIN cannot self-delete. Account must be demoted first.",
      );

    await releaseHouseholdLists(client, userId);

    await client.query("DELETE FROM users WHERE id = $1", [userId]);

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    // Only our own, user-facing messages are sent back; database errors stay in the log.
    if (error instanceof AccountDeletionError)
      return res.status(400).json({ error: error.message });
    console.error("Delete account error:", error);
    return res.status(500).json({ error: "Could not delete account." });
  } finally {
    client.release();
  }

  // The access token stays valid until it expires; mark it as blocked straight away.
  try {
    if (redisClient.isOpen)
      await redisClient.set(`suspended:${userId}`, "true", {
        EX: JWT_ACCESS_EXPIRY_SECONDS,
      });
  } catch (error) {
    console.error("[ACCOUNT] Failed to block deleted user's token:", error);
  }
  return res.status(200).json({ message: "Account successfully deleted." });
};

// The signed-in user's own profile; clients use it to show the "verify your email" prompt.
export const getMe = async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  try {
    const { rows } = await db.query(
      `SELECT id, email, full_name, role, email_verified_at FROM users WHERE id = $1`,
      [userId],
    );
    if (rows.length === 0)
      return res.status(404).json({ error: "User not found." });
    const { email_verified_at, ...user } = rows[0];
    return res
      .status(200)
      .json({ ...user, email_verified: email_verified_at !== null });
  } catch (error) {
    console.error("Get profile error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};
