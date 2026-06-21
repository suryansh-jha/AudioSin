import argon2 from "argon2";
import jwt from "jsonwebtoken";
import validator from "validator";
import prisma from "../config/prisma.js";

const JWT_EXPIRES_IN = "1h";

function createToken(user) {
    return jwt.sign(
        {
            userId: user.id,
            role: user.userRole
        },
        process.env.JWT_SECRET,
        {
            expiresIn: JWT_EXPIRES_IN
        }
    );
}

export async function registerUser({ email, password }) {
    if (!email || !password) {
        throw new Error("Email and password are required.");
    }

    if (!validator.isEmail(email)) {
        throw new Error("Invalid email format.");
    }

    if (password.length < 8) {
        throw new Error("Password must be at least 8 characters.");
    }

    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await prisma.user.findUnique({
        where: { email: normalizedEmail }
    });

    if (existingUser) {
        throw new Error("User already exists.");
    }

    const passwordHash = await argon2.hash(password, {
        type: argon2.argon2id
    });

    const user = await prisma.user.create({
        data: {
            email: normalizedEmail,
            passwordHash,
            userRole: "CONTRIBUTOR"
        },
        select: {
            id: true,
            email: true,
            userRole: true,
            registeredAt: true
        }
    });

    return user;
}

export async function loginUser({ email, password }) {
    if (!email || !password) {
        throw new Error("Email and password are required.");
    }

    const normalizedEmail = email.toLowerCase().trim();

    const user = await prisma.user.findUnique({
        where: { email: normalizedEmail }
    });

    if (!user || !user.isActive) {
        throw new Error("Invalid credentials.");
    }

    const passwordValid = await argon2.verify(user.passwordHash, password);

    if (!passwordValid) {
        throw new Error("Invalid credentials.");
    }

    await prisma.interactionLog.create({
        data: {
            userId: user.id,
            actionType: "LOGIN",
            activityContext: `User ${user.email} logged in`
        }
    });

    const token = createToken(user);

    return {
        token,
        user: {
            id: user.id,
            email: user.email,
            role: user.userRole
        }
    };
}