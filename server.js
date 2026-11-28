
require("dotenv").config();

const express = require("express");
const path = require("path");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10
});

const timeSlots = [
    "09:00 AM", "10:00 AM", "11:00 AM",
    "12:00 PM", "02:00 PM", "03:00 PM", "04:00 PM"
];

const doctors = ["Dr. Rahul", "Dr. Priya", "Dr. Anil"];

// Authentication middleware
function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(" ")[1];

    if (!token) {
        return res.status(401).json({
            message: "Please log in first."
        });
    }

    try {
        req.user = jwt.verify(token, process.env.JWT_SECRET);
        next();
    } catch (error) {
        return res.status(403).json({
            message: "Invalid or expired token."
        });
    }
}

// Test API
app.get("/api/test", async (req, res) => {
    try {
        await db.query("SELECT 1");
        res.send("QuickSlot Backend and MySQL are Working!");
    } catch (error) {
        res.status(500).send("Database connection failed");
    }
});

// Register user
app.post("/api/register", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                message: "All fields are required."
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({
                message: "Enter a valid email address."
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                message: "Password must contain at least 6 characters."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await db.execute(
            "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
            [name.trim(), email.trim().toLowerCase(), hashedPassword]
        );

        res.status(201).json({
            message: "Registration successful! Please log in."
        });

    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                message: "This email is already registered."
            });
        }

        console.error(error);
        res.status(500).json({
            message: "Registration failed."
        });
    }
});

// Login user
app.post("/api/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required."
            });
        }

        const [users] = await db.execute(
            "SELECT * FROM users WHERE email = ?",
            [email.trim().toLowerCase()]
        );

        if (users.length === 0) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const user = users[0];

        const validPassword = await bcrypt.compare(
            password,
            user.password
        );

        if (!validPassword) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const token = jwt.sign(
            {
                id: user.id,
                name: user.name,
                role: user.role
            },
            process.env.JWT_SECRET,
            { expiresIn: "2h" }
        );

        res.json({
            message: "Login successful!",
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Login failed."
        });
    }
});

// Get available slots
app.get("/api/slots", async (req, res) => {
    try {
        const { doctor, date } = req.query;

        if (!doctor || !date || !doctors.includes(doctor)) {
            return res.status(400).json({
                message: "Valid doctor and date are required."
            });
        }

        const [rows] = await db.execute(
            `SELECT appointment_time FROM appointments
             WHERE doctor = ? AND appointment_date = ?`,
            [doctor, date]
        );

        res.json(rows.map(row => row.appointment_time));

    } catch (error) {
        res.status(500).json({
            message: "Unable to load slots."
        });
    }
});

// Book appointment (login required)
app.post("/api/book", authenticateToken, async (req, res) => {
    try {
        const { name, email, doctor, date, time } = req.body;

        if (!name || !email || !doctor || !date || !time) {
            return res.status(400).json({
                message: "All fields are required."
            });
        }

        if (!doctors.includes(doctor) || !timeSlots.includes(time)) {
            return res.status(400).json({
                message: "Invalid doctor or time slot."
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({
                message: "Invalid email address."
            });
        }

        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            return res.status(400).json({
                message: "Invalid appointment date."
            });
        }

        const [result] = await db.execute(
            `INSERT INTO appointments
            (user_id, name, email, doctor, appointment_date, appointment_time)
            VALUES (?, ?, ?, ?, ?, ?)`,
            [req.user.id, name.trim(), email.trim(), doctor, date, time]
        );

        res.status(201).json({
            message: "Appointment booked successfully!",
            appointmentId: result.insertId
        });

    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                message: "This slot is already booked!"
            });
        }

        console.error(error);
        res.status(500).json({
            message: "Booking failed."
        });
    }
});

// Get logged-in user's appointments
app.get("/api/appointments", authenticateToken, async (req, res) => {
    try {
        const [rows] = await db.execute(
            `SELECT * FROM appointments
             WHERE user_id = ?
             ORDER BY appointment_date, appointment_time`,
            [req.user.id]
        );

        res.json(rows);

    } catch (error) {
        res.status(500).json({
            message: "Unable to fetch appointments."
        });
    }
});

// Cancel own appointment only
app.delete("/api/appointments/:id", authenticateToken, async (req, res) => {
    try {
        const [result] = await db.execute(
            "DELETE FROM appointments WHERE id = ? AND user_id = ?",
            [req.params.id, req.user.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Appointment not found."
            });
        }

        res.json({
            message: "Appointment cancelled successfully!"
        });

    } catch (error) {
        res.status(500).json({
            message: "Cancellation failed."
        });
    }
});


// Reset Password
app.post("/api/reset-password", async (req, res) => {
    try {
        const { email, newPassword } = req.body;

        if (!email || !newPassword) {
            return res.status(400).json({
                message: "Please fill all fields."
            });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({
                message: "Password must contain at least 6 characters."
            });
        }

        // Check whether the email exists
        const [users] = await db.execute(
            "SELECT id FROM users WHERE email = ?",
            [email]
        );

        if (users.length === 0) {
            return res.status(404).json({
                message: "Email not registered."
            });
        }

        // Hash the new password
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Update password in database
        await db.execute(
            "UPDATE users SET password = ? WHERE email = ?",
            [hashedPassword, email]
        );

        res.json({
            message: "Password reset successful! Please log in."
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Unable to reset password."
        });
    }
});

app.listen(PORT, () => {
    console.log(`QuickSlot running at http://localhost:${PORT}`);
});
