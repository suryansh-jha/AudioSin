import * as authService from '../services/auth.service.js';

export const register = async (req, res) => {
    try {
        // Extract data from the incoming JSON body
        const { email, password, role } = req.body;

        // Basic validation
        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required.' });
        }

        // Send to our Service layer to do the actual work
        const user = await authService.registerUser(email, password, role);

        // Success response
        return res.status(201).json({ 
            message: 'User registered successfully', 
            user 
        });

    } catch (error) {
        // Handle specific errors from the service layer
        if (error.message === 'Email already in use') {
            return res.status(409).json({ error: error.message });
        }
        
        console.error("Registration Error:", error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};