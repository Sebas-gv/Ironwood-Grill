import mongoose from 'mongoose';

// Shape of each user saved in MongoDB
const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    role: { type: String, enum: ['user', 'employee', 'admin'], default: 'user' },
    salt: String,
    hashedPassword: String
});

export default mongoose.model('User', userSchema);