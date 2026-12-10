import express from 'express';
import rateLimit from 'express-rate-limit';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
import jwt from 'jsonwebtoken';
import connectDB from './config/db.js';
import {
    User,
    Product,
    Order,
    Inventory,
    Transaction
} from './models.js';
import mongoose from "mongoose";
import {
  sendWelcomeEmail,
  sendOrderConfirmationEmail,
  sendOrderReadyEmail,
  sendPasswordResetEmail
} from "./services/emailService.js"; 
import kioskRoutes from "./kioskRoutes.js";

// Connect to the database
await connectDB();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(kioskRoutes);

// Password recovery rate limiter
const forgotPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many password reset requests. Please try again later."
    }
});

// Password reset email rate limiter
const forgotPasswordEmailLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 3,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many password reset emails. Please try again later."
    },
    keyGenerator: (req) => {
    const { email } = req.body || {};

    return typeof email === "string"
        ? email.trim().toLowerCase()
        : "";
},
skip: (req) => {
    const { email } = req.body || {};

    return typeof email !== "string" || email.trim() === "";
}
});

// Password reset submission rate limiter
const resetPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many password reset attempts. Please try again later."
    }
});

const publicPath = path.join(import.meta.dirname, "../frontend/public");
const viewsPath = path.join(import.meta.dirname, "../frontend/views");
//const usersFile = path.join(import.meta.dirname, 'users.json');

//app.use(express.static(publicPath));

// ---------- HELPERS ----------
function hashPassword(password, salt) {
  return crypto
    .pbkdf2Sync(password, salt, 210000, 64, "sha512")
    .toString("hex");
}

// Reads the token cookie and returns the user data, or null if invalid or expired
function getUser(req) {
  const cookie = (req.headers.cookie || "")
    .split("; ")
    .find((c) => c.startsWith("token="));
  if (!cookie) return null;
  try {
    return jwt.verify(cookie.slice("token=".length), process.env.JWT_SECRET);
  } catch {
    return null;
  }
}

const isStaff = (role) => role === "employee" || role === "admin";

// ---------- MIDDLEWARE ----------
function requireLogin(req, res, next) {
  req.user = getUser(req);
  if (!req.user) return res.redirect("/login");
  next();
}

function requireStaff(req, res, next) {
  if (!isStaff(req.user.role) || req.user.loginAs !== "staff")
    return res.redirect("/");
  next();
}

// ==========================================
// MANAGEMENT API AUTHORIZATION
// ==========================================

// Allow employees and admins to access staff APIs
async function requireStaffAPI(req, res, next) {

    const sessionUser = getUser(req);

    // Check if the user is logged in
    if (!sessionUser) {
        return res.status(401).json({
            message: 'Authentication required.'
        });
    }

    // Check if the user logged in as staff
    if (sessionUser.loginAs !== 'staff') {
        return res.status(403).json({
            message: 'Staff access required.'
        });
    }

    try {

        // Retrieve the current role from MongoDB
        const user = await User.findOne({
            username: sessionUser.username
        }).select('_id username role');

        if (!user || !isStaff(user.role)) {
            return res.status(403).json({
                message: 'Staff access denied.'
            });
        }

        req.user = user;

        next();

    } catch (error) {

        console.error('Staff authorization error:', error);

        res.status(500).json({
            message: 'Unable to verify staff permissions.'
        });

    }
}


// Allow only admins to access restricted APIs
function requireAdminAPI(req, res, next) {

    if (!req.user || req.user.role !== 'admin') {

        return res.status(403).json({
            message: 'Administrator access required.'
        });

    }

    next();

}

// ---------- PAGES ----------
const sendView = (file) => (req, res) =>
  res.sendFile(path.join(viewsPath, file));

app.get(["/", "/index.html"], requireLogin, sendView("index.html"));
app.get(["/menu", "/menu.html"], requireLogin, sendView("menu.html"));
app.get(["/order", "/order.html"], requireLogin, sendView("order.html"));
app.get("/dashboard", requireLogin, requireStaff, sendView("dashboard.html"));
app.get("/login", sendView("login.html"));
app.get("/register", sendView("register.html"));

// Password recovery pages
app.get("/forgot-password", sendView("forgot-password.html"));

app.get("/reset-password", (req, res) => {
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cache-Control", "no-store");

    res.sendFile(path.join(viewsPath, "reset-password.html"));
});

// CSS, JavaScript and images
app.use(express.static(publicPath));

// ---------- API ----------
app.get("/api/me", requireLogin, (req, res) => {
  res.json(req.user);
});

//--------- Returns all available products--------
app.get("/api/products", async (req, res) => {
  try {
    const products = await Product.find({ available: true });

    res.status(200).json(products);
  } catch (error) {
    console.error("Error retrieving products:", error.message);

    res.status(500).json({
      message: "Failed to retrieve products",
    });
  }
});

//--------- Create a new customer order --------
app.post("/api/orders", async (req, res) => {
  try {
    // Check if the customer is logged in
    const user = getUser(req);

    if (!user) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }

    // Find the customer in MongoDB
    const customer = await User.findOne({
      username: user.username,
    });

    if (!customer) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    // Retrieve and validate order items
    const { items } = req.body || {};

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        message: "Invalid order data",
      });
    }

    let subtotalCents = 0;
    const orderItems = [];
    const emailItems = [];
    const seenProducts = new Set();

    // Validate and process each product
    for (const item of items) {
      if (!item) {
        return res.status(400).json({
          message: "Invalid order data",
        });
      }

      const { productId, quantity } = item;

      // Validate product ID and quantity
      if (
        !mongoose.isObjectIdOrHexString(productId) ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 20
      ) {
        return res.status(400).json({
          message: "Invalid order data",
        });
      }

      // Prevent duplicate products
      const normalizedId = productId.toString().toLowerCase();

      if (seenProducts.has(normalizedId)) {
        return res.status(400).json({
          message: "Duplicate product in order",
        });
      }

      seenProducts.add(normalizedId);

      // Retrieve the product from MongoDB
      const product = await Product.findById(productId);

      if (!product || !product.available) {
        return res.status(400).json({
          message: `Product with ID ${productId} is not available`,
        });
      }

      // Calculate the subtotal using database prices
      const priceCents = Math.round(product.price * 100);

      subtotalCents += priceCents * quantity;

      // Add the validated product to the order
      orderItems.push({
        productId: product._id,
        quantity: quantity,
        price: product.price,
      });

      // Prepare product details for the confirmation email
      emailItems.push({
        name: product.name,
        quantity: quantity,
        price: product.price,
      });
    }
    // Calculate GST and total amount
    const gstCents = Math.round(subtotalCents * 0.05);
    const totalCents = subtotalCents + gstCents;
    const totalAmount = totalCents / 100;

    // Create a MongoDB session
    const session = await mongoose.startSession();

    let order;
    let transaction;

    try {
      await session.withTransaction(async () => {
        // Create the order in MongoDB
        [order] = await Order.create(
          [
            {
              customerId: customer._id,
              items: orderItems,
              totalAmount: totalAmount,
              status: "Pending",
            },
          ],
          { session },
        );

        // Create a simulated payment transaction
        [transaction] = await Transaction.create(
          [
            {
              orderId: order._id,
              customerId: customer._id,
              amount: totalAmount,
              paymentStatus: "Paid",
              paymentMethod: "Simulated",
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }

    // Send the order confirmation email
    try {
      await sendOrderConfirmationEmail(customer.username, customer.email, {
        _id: order._id,
        items: emailItems,
        totalAmount: order.totalAmount,
        status: order.status,
      });
    } catch (emailError) {
      console.error("Order confirmation email failed:", emailError.message);
    }

    // Return the order and transaction details
    return res.status(201).json({
      message: "Order created successfully",
      orderId: order._id,
      transactionId: transaction._id,
      items: emailItems,
      subtotal: subtotalCents / 100,
      gst: gstCents / 100,
      totalAmount: totalAmount,
      status: order.status,
    });
  } catch (error) {
    console.error("Error creating order:", error.message);

    return res.status(500).json({
      message: "Failed to create order",
    });
  }
});

// ==========================================
// CUSTOMER ORDER TRACKING
// ==========================================

// GET orders belonging to the logged-in customer
app.get("/api/customer/orders", async (req, res) => {

    res.set("Cache-Control", "no-store");

    try {

        // Verify the logged-in user
        const sessionUser = getUser(req);

        if (!sessionUser) {
            return res.status(401).json({
                message: "Please log in to view your orders."
            });
        }

        // Only allow customer sessions
        if (sessionUser.loginAs !== "customer") {
            return res.status(403).json({
                message: "Customer access required."
            });
        }

        // Find the customer in MongoDB
        const customer = await User.findOne({
            username: sessionUser.username
        }).select("_id");

        if (!customer) {
            return res.status(404).json({
                message: "Customer not found."
            });
        }

        // Retrieve only this customer's orders
        const orders = await Order.find({
            customerId: customer._id
        })
            .select("_id items totalAmount status createdAt")
            .populate("items.productId", "name")
            .sort({ createdAt: -1 })
            .lean();

        // Return the orders
        return res.status(200).json(orders);

    } catch (error) {

        console.error("Customer order tracking error:", error);

        return res.status(500).json({
            message: "Unable to retrieve your orders."
        });

    }

});


//--------- Register a new user --------
app.post("/register", async (req, res) => {
  const { username, email, password } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ message: "Missing fields" });
  }

  // Always check on the server too
  if (
    password.length < 8 ||
    !/[A-Z]/.test(password) ||
    !/[^a-zA-Z0-9]/.test(password)
  ) {
    return res
      .status(400)
      .json({ message: "Please meet all password requirements." });
  }

  const salt = crypto.randomBytes(16).toString("hex");

  try {
    // Every new account starts with the "user" role
    await User.create({
      username: String(username),
      email: String(email).toLowerCase(),
      salt,
      hashedPassword: hashPassword(String(password), salt),
    });
  } catch (error) {
    // 11000 is MongoDB's "duplicate value" error
    if (error.code === 11000) {
      return res.status(409).json({ message: "User already exists" });
    }
    throw error;
  }

  // Send a welcome email to the new user
  console.log("Registration successful. Sending welcome email...");

  await sendWelcomeEmail(username, email);

  res.status(201).json({ message: "User registered successfully!" });
});

app.post("/login", async (req, res) => {
  const { email, password, loginAs } = req.body;

  // String() stops people from sending objects as a database query
  const user = await User.findOne({ email: String(email).toLowerCase() });

  if (
    !user ||
    hashPassword(String(password), user.salt) !== user.hashedPassword
  ) {
    return res.status(401).json({ message: "Invalid email or password" });
  }

  if (loginAs === "staff" && !isStaff(user.role)) {
    return res
      .status(403)
      .json({ message: "This account does not have staff access." });
  }

  // Create the JWT (valid for 1 hour)
  const token = jwt.sign(
    { username: user.username, role: user.role, loginAs },
    process.env.JWT_SECRET,
    { expiresIn: "1h" },
  );

  // HttpOnly: browser JavaScript cannot read the token
  res.setHeader(
    "Set-Cookie",
    `token=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=3600`,
  );
  res.json({ redirect: loginAs === "staff" ? "/dashboard" : "/" });
});

app.post("/logout", (req, res) => {
  // Delete the cookie
  res.setHeader(
    "Set-Cookie",
    "token=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0",
  );
  res.json({ message: "Logged out" });
});

// ---------- PASSWORD RECOVERY ----------

// Request a password reset email
app.post(  "/api/forgot-password", forgotPasswordLimiter, forgotPasswordEmailLimiter, async (req, res) => {

    const message = "If an account exists with that email, a password reset link will be sent.";

    try {
        // Retrieve and validate the email
        const { email } = req.body || {};

        if (typeof email !== "string" || email.trim() === "") {
            return res.status(400).json({
                message: "A valid email address is required."
            });
        }

        // Find the user in MongoDB
        const user = await User.findOne({
            email: email.trim().toLowerCase()
        });

        // Prevent account enumeration
        if (!user) {
            return res.status(200).json({ message });
        }

        // Generate a secure random reset token
        const resetToken = crypto.randomBytes(32).toString("hex");

        // Hash the reset token
        const resetTokenHash = crypto
            .createHash("sha256")
            .update(resetToken)
            .digest("hex");

        // Set the token expiration to 15 minutes
        const resetTokenExpires = new Date(
            Date.now() + 15 * 60 * 1000
        );

        // Construct the password reset link
        const resetLink = new URL(
            "/reset-password",
            process.env.FRONTEND_URL
        );

        resetLink.searchParams.set("token", resetToken);

        // Save the hashed token and expiration in MongoDB
        user.resetTokenHash = resetTokenHash;
        user.resetTokenExpires = resetTokenExpires;

        await user.save();

        // Send the password reset email without waiting for delivery
        sendPasswordResetEmail(
          user.username,
          user.email,
          resetLink.toString()

     ).catch((emailError) => {
    console.error("Password reset email delivery failed.");
    });

        // Return a generic response
        return res.status(200).json({ message });

    } catch (error) {
        console.error("Error processing password reset request.");

        return res.status(500).json({
            message: "Unable to process password reset request."
        });
    }
});

// Reset the user's password
app.post("/api/reset-password", resetPasswordLimiter, async (req, res) => {
    try {
        // 1. Retrieve the token and new password
        const { token, newPassword } = req.body || {};

        // 2. Validate the reset token
        if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
            return res.status(400).json({
                message: "A valid reset token is required."
            });
        }

        // 3. Validate the new password
        if (typeof newPassword !== "string" || newPassword.trim() === "") {
            return res.status(400).json({
                message: "A valid new password is required."
            });
        }

        // 4. Check password requirements
        if (
            newPassword.length < 8 ||
            newPassword.length > 128 ||
            !/[A-Z]/.test(newPassword) ||
            !/[^a-zA-Z0-9]/.test(newPassword)
        ) {
            return res.status(400).json({
                message: "Please meet all password requirements."
            });
        }

        // 5. Hash the received reset token
        const resetTokenHash = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        // 6. Find the user with a valid, unexpired token
        const user = await User.findOne({
            resetTokenHash,
            resetTokenExpires: { $gt: new Date() }
        }).select("_id");

        if (!user) {
            return res.status(400).json({
                message: "Invalid or expired password reset token."
            });
        }

        // 7. Generate a new salt
        const salt = crypto.randomBytes(16).toString("hex");

        // 8. Hash the new password
        const hashedPassword = hashPassword(newPassword, salt);

        // 9. Update the password and invalidate the token
        const updatedUser = await User.findOneAndUpdate(
            {
                _id: user._id,
                resetTokenHash,
                resetTokenExpires: { $gt: new Date() }
            },
            {
                $set: {
                    salt,
                    hashedPassword,
                    resetTokenHash: null,
                    resetTokenExpires: null
                }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        ).select("_id");

        // 10. Ensure the token was still valid during the update
        if (!updatedUser) {
            return res.status(400).json({
                message: "Invalid or expired password reset token."
            });
        }

        // 11. Return a successful response
        console.log("Password reset completed successfully.");

        return res.status(200).json({
            message: "Password reset successfully. You can now log in with your new password."
        });

    } catch (error) {
        console.error("Error processing password reset request.");

        return res.status(500).json({
            message: "Unable to process password reset request."
        });
    }
});

// ==========================================
// MANAGEMENT DASHBOARD API ENDPOINTS
// ==========================================


// ---------- MENU INVENTORY ----------

// GET all menu items
// Access: Admin and Employee

// ---------- MENU INVENTORY ----------

// GET all menu items
// Access: Admin and Employee

app.get('/api/management/products', requireStaffAPI, async (req, res) => {

    try {

        const products = await Product.find()
            .sort({ name: 1 });

        res.status(200).json(products);

    } catch (error) {

        console.error('Error retrieving products:', error);

        res.status(500).json({
            message: 'Unable to retrieve menu items.'
        });

    }

});
// POST - Create a new menu item
// Access: Admin only

app.post('/api/products',
    requireStaffAPI,
    requireAdminAPI,
    async (req, res) => {

    try {

        const {
            name,
            description,
            price,
            category,
            imageUrl,
            available = true
        } = req.body;

        // Validate required text fields
        if (![name, description, category, imageUrl]
            .every(value =>
                typeof value === 'string' &&
                value.trim() !== ''
            )) {

            return res.status(400).json({
                message: 'All product fields are required.'
            });
        }

        // Validate price
        if (
            typeof price !== 'number' ||
            !Number.isFinite(price) ||
            price < 0
        ) {
            return res.status(400).json({
                message: 'Price must be a non-negative number.'
            });
        }

        // Validate availability
        if (typeof available !== 'boolean') {
            return res.status(400).json({
                message: 'Availability must be true or false.'
            });
        }

        // Create product in MongoDB
        const product = await Product.create({
            name: name.trim(),
            description: description.trim(),
            price,
            category: category.trim(),
            imageUrl: imageUrl.trim(),
            available
        });

        res.status(201).json({
            message: 'Menu item created successfully.',
            product
        });

    } catch (error) {

        console.error('Error creating product:', error);

        res.status(500).json({
            message: 'Unable to create menu item.'
        });

    }

});
// PATCH - Update an existing menu item
// Access: Admin only

app.patch('/api/products/:id',
    requireStaffAPI,
    requireAdminAPI,
    async (req, res) => {

    try {

        const { id } = req.params;

        const allowedFields = [
            'name',
            'description',
            'price',
            'category',
            'imageUrl',
            'available'
        ];

        const updates = {};

        // Accept only permitted product fields
        for (const field of allowedFields) {

            if (Object.hasOwn(req.body, field)) {

                updates[field] = req.body[field];

            }

        }

        if (Object.keys(updates).length === 0) {

            return res.status(400).json({
                message: 'No valid fields provided.'
            });

        }

        // Validate text fields
        for (const field of [
            'name',
            'description',
            'category',
            'imageUrl'
        ]) {

            if (Object.hasOwn(updates, field)) {

                if (
                    typeof updates[field] !== 'string' ||
                    updates[field].trim() === ''
                ) {
                    return res.status(400).json({
                        message: `${field} must not be empty.`
                    });
                }

                updates[field] = updates[field].trim();

            }

        }

        // Validate price if provided
        if (Object.hasOwn(updates, 'price')) {

            if (
                typeof updates.price !== 'number' ||
                !Number.isFinite(updates.price) ||
                updates.price < 0
            ) {
                return res.status(400).json({
                    message: 'Invalid product price.'
                });
            }

        }

        // Validate availability if provided
        if (
            Object.hasOwn(updates, 'available') &&
            typeof updates.available !== 'boolean'
        ) {
            return res.status(400).json({
                message: 'Availability must be true or false.'
            });
        }

        // Update the product
        const product = await Product.findByIdAndUpdate(
            id,
            { $set: updates },
            {
                new: true,
                runValidators: true
            }
        );

        if (!product) {

            return res.status(404).json({
                message: 'Menu item not found.'
            });

        }

        res.status(200).json({
            message: 'Menu item updated successfully.',
            product
        });

    } catch (error) {

        console.error('Error updating product:', error);

        if (
            error.name === 'CastError' ||
            error.name === 'ValidationError'
        ) {

            return res.status(400).json({
                message: 'Invalid product information.'
            });

        }

        res.status(500).json({
            message: 'Unable to update menu item.'
        });

    }

});
// ==========================================
// MANAGEMENT DASHBOARD API
// ==========================================

const LOW_STOCK = 5;

const orderStates = [
    "Pending",
    "Preparing",
    "Ready",
    "Completed"
];

// ==========================================
// CURRENT STAFF USER
// ==========================================

app.get(
    "/api/management/me",
    requireStaffAPI,
    (req, res) => {
        res.json({
            username: req.user.username,
            role: req.user.role,
            loginAs: "staff"
        });
    }
);

// ==========================================
// REUSABLE MANAGEMENT ROUTE HELPER
// ==========================================

function managementRoute(method, route, admin, handler) {

    app[method](
        "/api/management/" + route,
        requireStaffAPI,
        ...(admin ? [requireAdminAPI] : []),

        async (req, res) => {

            try {

                await handler(req, res);

            } catch (error) {

                console.error("Management API:", error);

                const status =
                    error.code === 11000
                        ? 409
                        : ["CastError", "ValidationError"]
                            .includes(error.name)
                            ? 400
                            : 500;

                res.status(status).json({
                    message:
                        status === 409
                            ? "Record already exists."
                            : status === 400
                                ? "Invalid record."
                                : "Management request failed."
                });

            }

        }
    );
}

// ==========================================
// SALES CALCULATION HELPER
// ==========================================

// Use Calgary's local date
const restaurantDay = date =>
    new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Edmonton",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(date);

async function paidSales(range) {

    const rows = await Transaction.find({
        paymentStatus: "Paid"
    })
        .select("orderId customerId amount transactionDate")
        .populate("customerId", "username")
        .sort({ transactionDate: -1 })
        .lean();

    const now = new Date();
    const today = restaurantDay(now);

    const start = new Date(today + "T12:00:00Z");

    start.setUTCDate(
        start.getUTCDate() -
        (range === "week" ? 6 :
            range === "month" ? 29 : 0)
    );

    const first = restaurantDay(start);

    const selected = rows.filter(transaction =>

        range === "all" ||

        (
            transaction.transactionDate &&
            restaurantDay(transaction.transactionDate) >= first &&
            restaurantDay(transaction.transactionDate) <= today
        )

    );

    const cents = selected.reduce(
        (sum, transaction) =>
            sum + Math.round(transaction.amount * 100),
        0
    );

    return {
        transactions: selected,
        revenue: cents / 100,
        totalOrders: selected.length,

        average: selected.length
            ? Math.round(cents / selected.length) / 100
            : 0
    };
}

// ==========================================
// DASHBOARD OVERVIEW
// Access: Admin and Employee
// ==========================================

managementRoute(
    "get",
    "dashboard",
    false,

    async (req, res) => {

        const [
            totalOrders,
            menuItems,
            lowStock
        ] = await Promise.all([

            Order.countDocuments(),

            Product.countDocuments(),

            Inventory.countDocuments({
                quantityInStock: {
                    $lte: LOW_STOCK
                }
            })

        ]);

        const data = {
            totalOrders,
            menuItems,
            lowStock
        };

        // Only administrators can retrieve sales
        if (req.user.role === "admin") {

            const sales = await paidSales("today");

            data.todaySales = sales.revenue;

        }

        res.json(data);

    }
);

// ==========================================
// ORDER MANAGEMENT
// ==========================================

// GET all customer orders
// Access: Admin and Employee

managementRoute(
    "get",
    "orders",
    false,

    async (req, res) => {

        const orders = await Order.find()
            .populate("customerId", "username")
            .sort({ createdAt: -1 })
            .lean();

        res.json(orders);

    }
);

// PATCH order status
// Access: Admin and Employee

managementRoute(
    "patch",
    "orders/:id/status",
    false,

    async (req, res) => {

        const index = orderStates.indexOf(
            req.body?.status
        );

        // Prevent invalid status transitions
        if (index < 1) {

            return res.status(400).json({
                message: "Invalid next status."
            });

        }

        const order = await Order.findOneAndUpdate(

            {
                _id: req.params.id,
                status: orderStates[index - 1]
            },

            {
                $set: {
                    status: orderStates[index]
                }
            },

            {
                returnDocument: 'after',
                runValidators: true
            }

        );

        if (!order) {

            return res.status(409).json({
                message:
                    "Order status changed or transition is invalid. Refresh orders."
            });

        }

        // Send pickup notification when the order is ready
if (order.status === "Ready") {
    try {
        const customer = await User.findById(order.customerId);

        if (customer) {
            await sendOrderReadyEmail(
                customer.username,
                customer.email,
                order
            );
        }
    } catch (error) {
        console.error("Error sending notification:", error);
    }
}

        res.json(order);

    }
);

// ==========================================
// INVENTORY MANAGEMENT
// ==========================================

// GET all inventory records
// Access: Admin and Employee

managementRoute(
    "get",
    "inventory",
    false,

    async (req, res) => {

        const items = await Inventory.find()
            .populate("productId", "name")
            .lean();

        res.json({
            items,
            threshold: LOW_STOCK
        });

    }
);

// Validate stock quantity

const validStock = quantity =>
    Number.isSafeInteger(quantity) &&
    quantity >= 0;

// POST - Add inventory record
// Access: Admin only

managementRoute(
    "post",
    "inventory",
    true,

    async (req, res) => {

        const {
            productId,
            quantityInStock
        } = req.body || {};

        if (
            !mongoose.isObjectIdOrHexString(productId) ||
            !validStock(quantityInStock)
        ) {

            return res.status(400).json({
                message:
                    "Select a product and enter a non-negative whole number."
            });

        }

        const productExists = await Product.exists({
            _id: productId
        });

        if (!productExists) {

            return res.status(404).json({
                message: "Product not found."
            });

        }

        const inventory = await Inventory.create({
            productId,
            quantityInStock
        });

        res.status(201).json(inventory);

    }
);

// PATCH - Update inventory quantity
// Access: Admin and Employee

managementRoute(
    "patch",
    "inventory/:id",
    false,

    async (req, res) => {

        const {
            quantityInStock
        } = req.body || {};

        if (!validStock(quantityInStock)) {

            return res.status(400).json({
                message:
                    "Enter a non-negative whole number."
            });

        }

        const item = await Inventory.findByIdAndUpdate(

            req.params.id,

            {
                $set: {
                    quantityInStock
                }
            },

            {
                new: true,
                runValidators: true
            }

        );

        if (!item) {

            return res.status(404).json({
                message: "Inventory record not found."
            });

        }

        res.json(item);

    }
);

// DELETE - Remove inventory record
// Access: Admin only

managementRoute(
    "delete",
    "inventory/:id",
    true,

    async (req, res) => {

        const item = await Inventory.findByIdAndDelete(
            req.params.id
        );

        if (!item) {

            return res.status(404).json({
                message: "Inventory record not found."
            });

        }

        res.json({
            message: "Inventory record removed."
        });

    }
);

// ==========================================
// SALES REPORTING
// Access: Admin only
// ==========================================

managementRoute(
    "get",
    "sales",
    true,

    async (req, res) => {

        const range = req.query.range || "today";

        const allowedRanges = [
            "today",
            "week",
            "month",
            "all"
        ];

        if (!allowedRanges.includes(range)) {

            return res.status(400).json({
                message: "Invalid date range."
            });

        }

        const sales = await paidSales(range);

        res.json(sales);

    }
);

// ==========================================
// STAFF MANAGEMENT
// Access: Admin only
// ==========================================

// GET user accounts

managementRoute(
    "get",
    "staff",
    true,

    async (req, res) => {

        const users = await User.find()
            .select("username email role")
            .sort({ username: 1 })
            .lean();

        res.json(users);

    }
);

// PATCH - Update user role

managementRoute(
    "patch",
    "staff/:id/role",
    true,

    async (req, res) => {

        const role = req.body?.role;

        const allowedRoles = [
            "user",
            "employee",
            "admin"
        ];

        if (!allowedRoles.includes(role)) {

            return res.status(400).json({
                message: "Invalid role."
            });

        }

        // Prevent administrators from changing
        // their own role

        if (
            String(req.user._id) ===
            req.params.id.toLowerCase()
        ) {

            return res.status(403).json({
                message:
                    "You cannot change your own role."
            });

        }

        const user = await User.findByIdAndUpdate(

            req.params.id,

            {
                $set: {
                    role
                }
            },

            {
                new: true,
                runValidators: true
            }

        ).select("username email role");

        if (!user) {

            return res.status(404).json({
                message: "User not found."
            });

        }

        res.json(user);

    }
);

// what this does is it allows staff to view all orders in the system. It uses the requireStaffAPI middleware to ensure that only authenticated staff members can access this endpoint. 
// The orders are retrieved from the database and populated with user and product details before being sent back in the response. If there's an error during the process, it logs the error and returns a 500 status code with an appropriate message.
app.get('/api/orders', requireStaffAPI, async (req, res) => { 
    try {
        const orders = await Order.find()
            .populate('customerId', 'username')
            .populate('items.productId', 'name category')
            .sort({ createdAt: -1 });
        res.status(200).json({ orders });
        console.log('Orders fetched successfully.');
        
    } catch (error) {
        console.error('Error fetching orders:', error);
        res.status(500).json({ message: 'Unable to fetch orders.' });
    }
});

// what this does is it allows staff members to update the status of a specific order. 
// It uses the requireStaffAPI middleware to ensure that only authenticated staff members can access this endpoint. 
// The order ID is extracted from the request parameters, and the new status is taken from the request body. 
// The order is then updated in the database, and the updated order is returned in the response. 
// If the order is not found or if there's an error during the process, appropriate error messages are returned.
app.patch('/api/orders/:id/status', requireStaffAPI, async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body || {};

        // Validate order ID and status
        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({
                message: 'Invalid order ID.'
            });
        }

        // Validate order status
        const validStatuses = ['Pending', 'Preparing', 'Ready', 'Completed'];

        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                message: 'Invalid order status.'
            });
        }

        // Retrieve the existing order
        const existingOrder = await Order.findById(id);

        if (!existingOrder) {
            return res.status(404).json({
                message: 'Order not found.'
          });
        }

        const allowedTransitions = {
            Pending: ['Preparing'],
            Preparing: ['Ready'],
            Ready: ['Completed'],
            Completed: [] // No further transitions allowed
        };

        if (!allowedTransitions[existingOrder.status]?.includes(status)) {
          return res.status(400).json({
            message: `Order status cannot be changed from ${existingOrder.status} to ${status}.`
          });
        }

        // Update the order status in the database
        const order = await Order.findOneAndUpdate(
            { 
              _id: id, 
              status: existingOrder.status
            },

            { $set: { status } },
            { returnDocument: 'after', runValidators: true }
        );

        // Handle concurrent order status changes
        if (!order) {
          return res.status(409).json({
            message: 'Order status has changed. Please refresh and try again.'
          });
        }

        // If the order status is updated to "Ready", send an email notification to the customer
        if (order.status === 'Ready') {
            try {
                const customer = await User.findById(order.customerId);
                if (customer) {
                    await sendOrderReadyEmail(customer.username, customer.email, order);
                }
            } catch (error) {
                console.error('Error sending order ready email:', error);
            }
        }

        // Return the updated order in the response
        res.status(200).json({
            message: 'Order status updated successfully.',
            order
        });
        // Log the successful update
        console.log(`Order ${id} status updated to ${status}.`);

    } catch (error) {
        console.error('Error updating order status:', error);
        res.status(500).json({
            message: 'Unable to update order status.'
        });
    }
});

// ==========================================
// ASSIGNMENT 2 - FRANLY
// ==========================================

app.post("/api/assignment2/franly", (req, res) => {
const instructor = req.body?.instructor;
const password = req.body?.password;
const expectedPassword = process.env.ASSIGNMENT2_FRANLY_PASSWORD;

if (expectedPassword && instructor === "Will" && password === expectedPassword) {
res.status(200).type("text/plain").send("Franly Enmanuel Javier Rodriguez");
} else {
    res.status(401).json({ message: "Invalid credentials." });
}

});


// ==========================================
// ASSIGNMENT 2 - SEBASTIAN
// ==========================================

app.post("/api/assignment2/sebastian", (req, res) => {
    const { instructor, password } = req.body || {};
    const expectedPassword = process.env.ASSIGNMENT2_SEBASTIAN_PASSWORD;
    
    // TEMPORARY: remove after testing
    console.log("DEBUG", JSON.stringify({
        contentType: req.headers["content-type"],
        fields: Object.keys(req.body || {}),
        instructor,
        passwordLength: password?.length,
        variableLength: expectedPassword?.length
    }));

    // Reject if the variable is not set or any value is wrong or missing
    if (!expectedPassword || instructor !== "Will" || password !== expectedPassword) {
        return res.status(401).json({ message: "Invalid credentials." });
    }
    
    res.status(200).type("text/plain").send("Sebastian Garcia Velez");
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});