# QuickSlot – Appointment & Slot Booking System

QuickSlot is a beginner-friendly full-stack web application that allows users to register, log in, view available doctor slots, book appointments, and manage their bookings.

## Features

- User registration and login
- Password hashing using bcrypt
- JWT-based authentication
- Doctor selection
- Date-based appointment slot availability
- Appointment booking
- View personal appointments
- Cancel appointments
- Basic forgot password functionality

## Technologies Used

| Layer | Technologies |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Node.js, Express.js |
| Database | MySQL |
| Authentication | JWT |
| Password Security | bcryptjs |

## Project Structure

```text
QuickSlot/
├── public/
│   ├── index.html
│   ├── style.css
│   └── script.js
├── server.js
├── package.json
├── package-lock.json
├── .env.example
└── .gitignore
```

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/QuickSlot.git
cd QuickSlot
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root using `.env.example` as a reference.

Add your own MySQL credentials and a strong JWT secret.

### 4. Set up the MySQL database

Open MySQL Workbench and execute:

```sql
CREATE DATABASE quickslot;
USE quickslot;

CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role ENUM('USER', 'ADMIN') DEFAULT 'USER',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE appointments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL,
    doctor VARCHAR(100) NOT NULL,
    appointment_date DATE NOT NULL,
    appointment_time VARCHAR(20) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    UNIQUE KEY unique_booking (
        doctor,
        appointment_date,
        appointment_time
    ),

    CONSTRAINT fk_appointment_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE
);
```

### 5. Start the application

```bash
npm start
```

Open your browser:

```text
http://localhost:3000
```

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/test` | Test backend and database |
| POST | `/api/register` | Register a user |
| POST | `/api/login` | Log in |
| POST | `/api/reset-password` | Reset password |
| GET | `/api/slots` | View available slots |
| POST | `/api/book` | Book an appointment |
| GET | `/api/appointments` | View personal appointments |
| DELETE | `/api/appointments/:id` | Cancel an appointment |

Protected endpoints require a valid JWT token.

## Security Notes

- Passwords are hashed using bcryptjs.
- JWT tokens are used for authenticated requests.
- Users can access and cancel only their own appointments.
- MySQL constraints prevent duplicate bookings for the same doctor, date, and time.
- The current password-reset flow does not verify email ownership and is intended for demonstration purposes only.

## Future Improvements

- Email verification for password resets
- Admin dashboard
- Appointment reminders
- Improved form validation
- Deployment to a cloud hosting platform

## Project Purpose

This project was developed to understand the fundamentals of full-stack web development, REST APIs, database integration, authentication, and CRUD operations.