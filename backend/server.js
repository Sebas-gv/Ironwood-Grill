import express from 'express';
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
} from "./services/emailService.js"; 

// Connect to the database
await connectDB();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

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
app.get("/dashboard", requireLogin, requireStaff, sendView("dashboard.html"));
app.get("/login", sendView("login.html"));
app.get("/register", sendView("register.html"));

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

// ==========================================
// MANAGEMENT DASHBOARD API ENDPOINTS
// ==========================================


// ---------- MENU INVENTORY ----------

// GET all menu items
// Access: Admin and Employee

app.get('/api/products', requireStaffAPI, async (req, res) => {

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

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
