import prisma from '../config/db.js';
import argon2 from 'argon2';

export const registerUser = async (email, password, role) => {
    // 1. Check if the user already exists in the database
    const existingUser = await prisma.user.findUnique({
        where: { email }
    });

    if (existingUser) {
        throw new Error('Email already in use');
    }

    // 2. Hash the password using Argon2 (Defense point: highly secure!)
    const passwordHash = await argon2.hash(password);

    // 3. Save the new user to PostgreSQL via Prisma
    const newUser = await prisma.user.create({
        data: {
            email,
            passwordHash,
            userRole: role || 'CONTRIBUTOR' // Default to Contributor if no role provided
        }
    });

    // 4. Return the user safely (NEVER return the password hash!)
    return {
        id: newUser.id,
        email: newUser.email,
        role: newUser.userRole,
        registeredAt: newUser.registeredAt
    };
};