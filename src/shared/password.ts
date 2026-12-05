import bcrypt from "bcryptjs";
import config from "../config";

const hashPassword = (plain: string) => bcrypt.hash(plain, config.bcrypt_salt_rounds);
const verifyPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash);

export const password = { hash: hashPassword, verify: verifyPassword };
