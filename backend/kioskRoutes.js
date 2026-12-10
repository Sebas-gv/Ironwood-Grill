// backend/kioskRoutes.js
import express from "express";
import rateLimit from "express-rate-limit";
import path from "path";
import mongoose from "mongoose";
import { Product, Order, Transaction } from "./models.js";

const router = express.Router();
const viewsPath = path.join(import.meta.dirname, "../frontend/views");

const orderLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  message: { message: "Too many orders. Please ask our staff for help." },
});

router.get("/kiosk", (req, res) => {
  res.sendFile(path.join(viewsPath, "kiosk.html"));
});

// Create an in-store order (no customer account)
router.post("/api/kiosk/orders", orderLimiter, async (req, res) => {
  const invalid = () => res.status(400).json({ message: "Invalid order data" });

  try {
    const { customerName, items } = req.body || {};
    const name = typeof customerName === "string" ? customerName.trim() : "";

    if (!name || name.length > 30) {
      return res.status(400).json({ message: "Please enter your name (max 30 characters)." });
    }
    if (!Array.isArray(items) || items.length === 0 || items.length > 30) {
      return invalid();
    }

    let subtotalCents = 0;
    const orderItems = [];
    const seen = new Set();

    for (const item of items) {
      const { productId, quantity } = item || {};

      if (
        !mongoose.isObjectIdOrHexString(productId) ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 20
      ) {
        return invalid();
      }

      const id = String(productId).toLowerCase();
      if (seen.has(id)) return invalid();
      seen.add(id);

      // Prices always come from the database, never from the kiosk
      const product = await Product.findById(id);
      if (!product || !product.available) {
        return res.status(400).json({ message: "A product is no longer available." });
      }

      subtotalCents += Math.round(product.price * 100) * quantity;
      orderItems.push({ productId: product._id, quantity, price: product.price });
    }

    const gstCents = Math.round(subtotalCents * 0.05);
    const totalAmount = (subtotalCents + gstCents) / 100;

    const session = await mongoose.startSession();
    let order;

    try {
      await session.withTransaction(async () => {
        [order] = await Order.create(
          [{ source: "kiosk", customerName: name, items: orderItems, totalAmount }],
          { session },
        );

        await Transaction.create(
          [{
            orderId: order._id,
            amount: totalAmount,
            paymentStatus: "Paid",
            paymentMethod: "Simulated",
          }],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }

    return res.status(201).json({
      // Short number to call at the counter; staff can search it in the dashboard
      ticket: order._id.toString().slice(-4).toUpperCase(),
      totalAmount,
    });
  } catch (error) {
    console.error("Kiosk order error:", error.message);
    return res.status(500).json({ message: "Failed to create order" });
  }
});

export default router;