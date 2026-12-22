# PRODIGY_BD_05 – Hotel Booking Backend API

## Project Overview

A RESTful Hotel Booking Backend API developed using Node.js, Express.js, MySQL and Prisma ORM. The system provides user authentication, hotel management, room management, room availability checking and booking management.

## Features

- User registration and login
- JWT-based authentication
- Role-based authorization
- Secure password hashing using bcrypt
- Hotel and room management
- Room availability search
- Automatic booking price calculation
- Double-booking prevention using database transactions
- Personal booking history
- Booking cancellation
- Admin booking management
- Input validation and error handling

## Technologies Used

- Node.js
- Express.js
- MySQL
- Prisma ORM
- JSON Web Token (JWT)
- bcrypt
- Postman
- Git and GitHub

## Database Models

- User
- Hotel
- Room
- Booking

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | / | API status |
| POST | /register | Register user |
| POST | /login | User login |
| GET | /profile | User profile |
| GET | /admin | Admin access |
| POST | /hotels | Create hotel |
| GET | /hotels | View hotels |
| GET | /hotels/:id | View specific hotel |
| POST | /rooms | Create room |
| GET | /rooms | View rooms |
| PUT | /rooms/:id | Update room |
| GET | /available-rooms | Search available rooms |
| POST | /bookings | Create booking |
| GET | /bookings | View personal bookings |
| PATCH | /bookings/:id/cancel | Cancel booking |
| GET | /admin/bookings | View all bookings |

## Installation and Setup

1. Clone the repository.
2. Install dependencies using `npm install`.
3. Create a MySQL database named `hotel_booking`.
4. Create a `.env` file using `.env.example` as a reference.
5. Initialize the database schema using `npx prisma db push` with appropriate schema-management permissions.
6. Generate Prisma Client using `npx prisma generate`.
7. Start the server using `node server.js`.

The API runs locally at http://127.0.0.1:3000.

## Security Features

- JWT authentication
- bcrypt password hashing
- Role-based access control
- Parameterized database queries
- Environment variables for credentials
- Transaction-based room locking

## Verified Testing Results

- MySQL database connection successful
- User login successful
- Hotel and room creation successful
- Booking creation successful
- Automatic price calculation successful
- Personal booking retrieval successful
- Concurrent booking test returned 201 Created and 409 Conflict

## Limitations

This project is a local demonstration without payment integration. Additional security, cancellation and production-load testing is recommended before deployment.

## Internship

Organization: Prodigy InfoTech

Domain: Backend Development

Task: 05

## Developer

Jeevarathinam P