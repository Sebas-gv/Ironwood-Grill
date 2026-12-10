import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const ObjectId = Schema.Types.ObjectId;

// Adds createdAt automatically
const withCreatedAt = { timestamps: { createdAt: true, updatedAt: false } };

// Reusable field types
const text = { type: String, required: true };
const amount = { type: Number, required: true, min: 0 };
const linkTo = (name) => ({ type: ObjectId, ref: name, required: true });

export const User = model('User', new Schema({
    username: { ...text, unique: true },
    email: { ...text, unique: true },
    salt: text,
    hashedPassword: text,
    resetTokenHash: { type: String, default: null },
    resetTokenExpires: { type: Date, default: null },
    role: { type: String, enum: ['user', 'employee', 'admin'], default: 'user' }
}, withCreatedAt));

export const Product = model('Product', new Schema({
    name: text,
    description: text,
    price: amount,
    category: text,
    imageUrl: text,
    available: { type: Boolean, default: true }
}, withCreatedAt));

export const Order = model('Order', new Schema({
    source: { type: String, enum: ['online', 'kiosk'], default: 'online' },
    // Only online orders belong to a user account
    customerId: {
        type: ObjectId,
        ref: 'User',
        required: function () { return this.source === 'online'; }
    },
    customerName: { type: String, trim: true, maxlength: 30 }, // kiosk orders
    items: [{
        productId: linkTo('Product'),
        quantity: { type: Number, required: true, min: 1, max: 20 },
        price: amount // price at the moment of the order
    }],
    totalAmount: amount,
    status: { type: String, enum: ['Pending', 'Preparing', 'Ready', 'Completed'], default: 'Pending' }
}, withCreatedAt));

export const Inventory = model('Inventory', new Schema({
    productId: { ...linkTo('Product'), unique: true },
    quantityInStock: amount
}, { timestamps: { createdAt: false, updatedAt: 'lastUpdated' } }), 'inventory');

export const Transaction = model('Transaction', new Schema({
    orderId: { ...linkTo('Order'), unique: true },
    customerId: { type: ObjectId, ref: 'User' }, // empty for kiosk orders
    amount,
    paymentStatus: text,
    paymentMethod: text
}, { timestamps: { createdAt: 'transactionDate', updatedAt: false } }));