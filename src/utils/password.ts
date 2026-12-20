import bcrypt from "bcryptjs";

const SALT_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function comparePassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// PRD requirement: min 6 chars, at least 1 uppercase and 1 lowercase letter
export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z]).{6,}$/;
export const PASSWORD_RULE_MESSAGE =
  "Password must be at least 6 characters and include at least one uppercase and one lowercase letter.";
