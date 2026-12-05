import jwt, { JwtPayload, Secret } from "jsonwebtoken";

// Pinning the algorithm stops "alg: none" and algorithm-confusion attacks.
const ALGORITHM = "HS256";

const generateToken = (payload: object, secret: Secret, expiresIn: string) =>
  jwt.sign(payload, secret, { algorithm: ALGORITHM, expiresIn: expiresIn as jwt.SignOptions["expiresIn"] });

const verifyToken = (token: string, secret: Secret) =>
  jwt.verify(token, secret, { algorithms: [ALGORITHM] }) as JwtPayload;

export const jwtHelpers = { generateToken, verifyToken };
