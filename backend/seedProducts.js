
import mongoose from "mongoose";
import connectDB from "./config/db.js";
import { Product } from "./models.js";

// Initial products for the Ironwood Grill menu
const products = [
    {
        name: "Ribeye Steak",
        description: "A juicy grilled ribeye steak.",
        price: 34.99,
        category: "Steaks",
        imageUrl: "/images/ribeye.png",
        available: true
    },
    {
        name: "Burger",
        description: "A delicious grilled beef burger.",
        price: 18.99,
        category: "Burgers",
        imageUrl: "/images/burger.png",
        available: true
    },
    {
        name: "Grilled Chicken",
        description: "Tender and flavorful grilled chicken.",
        price: 24.99,
        category: "Chicken",
        imageUrl: "/images/grilled-chicken.png",
        available: true
    },
    {
        name: "Grilled Salmon",
        description: "Fresh salmon grilled to perfection.",
        price: 29.99,
        category: "Seafood",
        imageUrl: "/images/salmon.png",
        available: true
    },
    {
        name: "BBQ Ribs",
        description: "Tender ribs covered in BBQ sauce.",
        price: 32.99,
        category: "BBQ",
        imageUrl: "/images/ribs.png",
        available: true
    },
    {
        name: "Filet Mignon",
        description: "A tender and flavorful cut of beef.",
        price: 39.99,
        category: "Steaks",
        imageUrl: "/images/filet-mignon.png",
        available: true
    },
    {
        name: "Loaded Fries",
        description: "Crispy fries with delicious toppings.",
        price: 9.99,
        category: "Sides",
        imageUrl: "/images/loaded-fries.png",
        available: true
    },
    {
        name: "Shrimp Skewers",
        description: "Seasoned shrimp served on grilled skewers.",
        price: 21.99,
        category: "Seafood",
        imageUrl: "/images/shrimp-skewers.png",
        available: true
    },
    {
        name: "Steak Tacos",
        description: "Tacos filled with grilled steak.",
        price: 17.99,
        category: "Tacos",
        imageUrl: "/images/steak-tacos.png",
        available: true
    },
    {
        name: "Chocolate Lava Cake",
        description: "Warm chocolate cake with a molten chocolate center.",
        price: 11.99,
        category: "Desserts",
        imageUrl: "/images/lava-cake.png",
        available: true
    }
];

// This function connects to MongoDB, checks whether
// each product already exists, and inserts missing products.
// It preserves existing products, handles errors,
// and closes the database connection afterward.
async function seedProducts() {
    try {
        await connectDB();

        for (const product of products) {
            const existingProduct = await Product.findOne({
                name: product.name
            });

            // If the product doesn't exist, create it. Otherwise, log that it already exists.
            if (!existingProduct) {
                await Product.create(product);
                console.log(`Inserted product: ${product.name}`);
            } 

            else {
                console.log(`Product already exists: ${product.name}`);
            }
        }

    } catch (error) {
        console.error("Error seeding products:", error.message);
        process.exitCode = 1; // Set exit code to indicate failure
    } finally {
        await mongoose.disconnect();
    }
}

seedProducts();