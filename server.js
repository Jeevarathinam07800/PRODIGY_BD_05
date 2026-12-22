require("dotenv").config();

const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { PrismaClient } = require("@prisma/client");

const app = express();
const prisma = new PrismaClient();

app.use(express.json());

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "1h";

if (!JWT_SECRET || JWT_SECRET.length < 32) {
    console.error("Configure a secure JWT secret in .env");
    process.exit(1);
}

// Home route
app.get("/", (req, res) => {
    res.json({
        message: "Hotel Booking API is running"
    });
});

// Authentication middleware
function authenticate(req, res, next) {
    const header = req.headers.authorization;

    if (!header || !header.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Access token required"
        });
    }

    try {
        const token = header.split(" ")[1];

        req.user = jwt.verify(token, JWT_SECRET, {
            algorithms: ["HS256"]
        });

        next();
    } catch (error) {
        res.status(401).json({
            message: "Invalid or expired token"
        });
    }
}

// Admin authorization middleware
async function authorizeAdmin(req, res, next) {
    try {
        const user = await prisma.user.findUnique({
            where: { id: req.user.id }
        });

        if (!user || user.role !== "ADMIN") {
            return res.status(403).json({
                message: "Admin access required"
            });
        }

        next();
    } catch (error) {
        res.status(500).json({
            message: "Authorization failed"
        });
    }
}

// User registration
app.post("/register", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (
            typeof name !== "string" ||
            !name.trim() ||
            typeof email !== "string" ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
            typeof password !== "string" ||
            password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "Valid name, email and password required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const existingUser = await prisma.user.findUnique({
            where: { email: normalizedEmail }
        });

        if (existingUser) {
            return res.status(409).json({
                message: "Email already registered"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const user = await prisma.user.create({
            data: {
                name: name.trim(),
                email: normalizedEmail,
                password: hashedPassword,
                role: "USER"
            },
            select: {
                id: true,
                name: true,
                email: true,
                role: true
            }
        });

        res.status(201).json({
            message: "User registered successfully",
            user
        });

    } catch (error) {
        if (error.code === "P2002") {
            return res.status(409).json({
                message: "Email already registered"
            });
        }

        res.status(500).json({
            message: "Registration failed"
        });
    }
});

// User login
app.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        const user = await prisma.user.findUnique({
            where: {
                email: email.trim().toLowerCase()
            }
        });

        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        const token = jwt.sign(
            { id: user.id, role: user.role },
            JWT_SECRET,
            {
                algorithm: "HS256",
                expiresIn: JWT_EXPIRES_IN
            }
        );

        res.json({
            message: "Login successful",
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        res.status(500).json({
            message: "Login failed"
        });
    }
});

// Protected profile route
app.get("/profile", authenticate, async (req, res) => {
    try {
        const user = await prisma.user.findUnique({
            where: { id: req.user.id },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                createdAt: true
            }
        });

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.json(user);

    } catch (error) {
        res.status(500).json({
            message: "Unable to retrieve profile"
        });
    }
});

// Admin-only route
app.get("/admin", authenticate, authorizeAdmin, (req, res) => {
    res.json({
        message: "Welcome to Admin Dashboard"
    });
});

// HOTEL AND ROOM ROUTES WILL BE ADDED HERE
// ===============================
// HOTEL MANAGEMENT
// ===============================

// Create hotel - Admin only
app.post("/hotels", authenticate, authorizeAdmin, async (req, res) => {
    try {
        const { name, location, description } = req.body;

        if (
            typeof name !== "string" || !name.trim() ||
            typeof location !== "string" || !location.trim() ||
            typeof description !== "string" || !description.trim()
        ) {
            return res.status(400).json({
                message: "Name, location and description are required"
            });
        }

        const hotel = await prisma.hotel.create({
            data: {
                name: name.trim(),
                location: location.trim(),
                description: description.trim()
            }
        });

        res.status(201).json({
            message: "Hotel created successfully",
            hotel
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to create hotel"
        });
    }
});

// Get all hotels
app.get("/hotels", async (req, res) => {
    try {
        const hotels = await prisma.hotel.findMany({
            include: {
                rooms: {
                    where: { isActive: true }
                }
            }
        });

        res.json(hotels);

    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve hotels"
        });
    }
});

// Get hotel by ID
app.get("/hotels/:id", async (req, res) => {
    try {
        const hotel = await prisma.hotel.findUnique({
            where: { id: req.params.id },
            include: {
                rooms: {
                    where: { isActive: true }
                }
            }
        });

        if (!hotel) {
            return res.status(404).json({
                message: "Hotel not found"
            });
        }

        res.json(hotel);

    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve hotel"
        });
    }
});

// ===============================
// ROOM MANAGEMENT
// ===============================

// Create room - Admin only
app.post("/rooms", authenticate, authorizeAdmin, async (req, res) => {
    try {
        const {
            hotelId,
            roomNumber,
            roomType,
            price,
            capacity
        } = req.body;

        const validTypes = [
            "SINGLE", "DOUBLE", "DELUXE", "SUITE"
        ];

        if (
            typeof hotelId !== "string" ||
            typeof roomNumber !== "string" ||
            !roomNumber.trim() ||
            !validTypes.includes(roomType) ||
            typeof price !== "number" ||
            !Number.isFinite(price) ||
            price <= 0 ||
            price > 99999999.99 ||
            !Number.isInteger(capacity) ||
            capacity <= 0 ||
            capacity > 100
        ) {
            return res.status(400).json({
                message: "Invalid room details"
            });
        }

        const hotel = await prisma.hotel.findUnique({
            where: { id: hotelId }
        });

        if (!hotel) {
            return res.status(404).json({
                message: "Hotel not found"
            });
        }

        const room = await prisma.room.create({
            data: {
                hotelId,
                roomNumber: roomNumber.trim(),
                roomType,
                price,
                capacity
            }
        });

        res.status(201).json({
            message: "Room created successfully",
            room
        });

    } catch (error) {
        if (error.code === "P2002") {
            return res.status(409).json({
                message: "Room number already exists in this hotel"
            });
        }

        res.status(500).json({
            message: "Failed to create room"
        });
    }
});

// Get all active rooms
app.get("/rooms", async (req, res) => {
    try {
        const rooms = await prisma.room.findMany({
            where: { isActive: true },
            include: { hotel: true }
        });

        res.json(rooms);

    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve rooms"
        });
    }
});

// Update room price and capacity - Admin only
app.put("/rooms/:id", authenticate, authorizeAdmin, async (req, res) => {
    try {
        const { price, capacity } = req.body;

        if (
            typeof price !== "number" ||
            !Number.isFinite(price) ||
            price <= 0 ||
            price > 99999999.99 ||
            !Number.isInteger(capacity) ||
            capacity <= 0 ||
            capacity > 100
        ) {
            return res.status(400).json({
                message: "Invalid price or capacity"
            });
        }

        const room = await prisma.room.update({
            where: { id: req.params.id },
            data: { price, capacity }
        });

        res.json({
            message: "Room updated successfully",
            room
        });

    } catch (error) {
        if (error.code === "P2025") {
            return res.status(404).json({
                message: "Room not found"
            });
        }

        res.status(500).json({
            message: "Failed to update room"
        });
    }
});

// BOOKING ROUTES WILL BE ADDED HERE
// ===============================
// BOOKING MANAGEMENT
// ===============================

// Validate booking dates
function parseDate(value) {
    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        return null;
    }

    const date = new Date(value + "T00:00:00.000Z");

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
    ) {
        return null;
    }

    return date;
}

function validDates(checkIn, checkOut) {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    return checkIn &&
        checkOut &&
        checkIn >= today &&
        checkOut > checkIn;
}

// Search available rooms
app.get("/available-rooms", async (req, res) => {
    try {
        const checkIn = parseDate(req.query.checkIn);
        const checkOut = parseDate(req.query.checkOut);

        if (!validDates(checkIn, checkOut)) {
            return res.status(400).json({
                message: "Invalid check-in or check-out dates"
            });
        }

        const rooms = await prisma.room.findMany({
            where: {
                isActive: true,
                bookings: {
                    none: {
                        status: "CONFIRMED",
                        checkIn: { lt: checkOut },
                        checkOut: { gt: checkIn }
                    }
                }
            },
            include: { hotel: true }
        });

        res.json({
            message: "Available rooms retrieved successfully",
            count: rooms.length,
            rooms
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to search available rooms"
        });
    }
});

// Create booking
app.post("/bookings", authenticate, async (req, res) => {
    try {
        const { roomId } = req.body;
        const checkIn = parseDate(req.body.checkIn);
        const checkOut = parseDate(req.body.checkOut);

        if (
            typeof roomId !== "string" ||
            !roomId.trim() ||
            !validDates(checkIn, checkOut)
        ) {
            return res.status(400).json({
                message: "Valid room ID and booking dates required"
            });
        }

        const nights = Math.round(
            (checkOut - checkIn) / 86400000
        );

        const result = await prisma.$transaction(
            async (tx) => {

                // Lock room to prevent concurrent bookings
                const lockedRoom = await tx.$queryRaw`
                    SELECT id FROM rooms
                    WHERE id = ${roomId}
                    FOR UPDATE
                `;

                if (lockedRoom.length === 0) {
                    return { error: "Room not found", status: 404 };
                }

                const room = await tx.room.findUnique({
                    where: { id: roomId }
                });

                if (!room || !room.isActive) {
                    return { error: "Room not available", status: 404 };
                }

                // Check overlapping reservations
                const existingBooking = await tx.booking.findFirst({
                    where: {
                        roomId,
                        status: "CONFIRMED",
                        checkIn: { lt: checkOut },
                        checkOut: { gt: checkIn }
                    }
                });

                if (existingBooking) {
                    return {
                        error: "Room is already booked for these dates",
                        status: 409
                    };
                }

                const totalPrice = room.price.mul(nights);

                if (totalPrice.gt("99999999.99")) {
                    return {
                        error: "Booking total exceeds allowed limit",
                        status: 400
                    };
                }

                const booking = await tx.booking.create({
                    data: {
                        userId: req.user.id,
                        roomId,
                        checkIn,
                        checkOut,
                        totalPrice,
                        status: "CONFIRMED"
                    },
                    include: {
                        room: {
                            include: { hotel: true }
                        }
                    }
                });

                return { booking };
            },
            { isolationLevel: "ReadCommitted" }
        );

        if (result.error) {
            return res.status(result.status).json({
                message: result.error
            });
        }

        res.status(201).json({
            message: "Booking confirmed successfully",
            nights,
            booking: result.booking
        });

    } catch (error) {
        if (error.code === "P2034") {
            return res.status(409).json({
                message: "Booking conflict. Please try again."
            });
        }

        res.status(500).json({
            message: "Booking failed"
        });
    }
});

// View personal bookings
app.get("/bookings", authenticate, async (req, res) => {
    try {
        const bookings = await prisma.booking.findMany({
            where: { userId: req.user.id },
            include: {
                room: {
                    include: { hotel: true }
                }
            },
            orderBy: { createdAt: "desc" }
        });

        res.json(bookings);

    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve bookings"
        });
    }
});

// Cancel personal booking
app.patch("/bookings/:id/cancel", authenticate, async (req, res) => {
    try {
        const result = await prisma.booking.updateMany({
            where: {
                id: req.params.id,
                userId: req.user.id,
                status: "CONFIRMED"
            },
            data: {
                status: "CANCELLED"
            }
        });

        if (result.count === 0) {
            return res.status(404).json({
                message: "Active booking not found"
            });
        }

        res.json({
            message: "Booking cancelled successfully"
        });

    } catch (error) {
        res.status(500).json({
            message: "Cancellation failed"
        });
    }
});

// View all bookings - Admin only
app.get("/admin/bookings", authenticate, authorizeAdmin, async (req, res) => {
    try {
        const bookings = await prisma.booking.findMany({
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true
                    }
                },
                room: {
                    include: { hotel: true }
                }
            },
            orderBy: { createdAt: "desc" }
        });

        res.json(bookings);

    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve bookings"
        });
    }
});

// Start server
async function startServer() {
    try {
        await prisma.$connect();

        console.log("MySQL database connected successfully");

        app.listen(PORT, "127.0.0.1", () => {
            console.log(`Server running at http://localhost:${PORT}`);
            console.log("Hotel Booking API is ready");
        });

    } catch (error) {
        console.error("Database connection failed:", error.message);
        process.exit(1);
    }
}

startServer();
