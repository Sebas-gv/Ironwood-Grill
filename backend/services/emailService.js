import nodemailer from "nodemailer";
import 'dotenv/config';

// Create a transporter for sending emails.
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

  // Function to send a welcome email to a new user.
 async function sendWelcomeEmail(username, email) {
    const to = email;
    const subject = 'Welcome to Ironwood Grill!';
    const text = `Hello ${username},\n\nThank you for registering at Ironwood Grill! We're excited to have you on board.\n\nBest regards,\nThe Ironwood Grill Team`;
    try {
        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to,
            subject,
            text
        });
        console.log(`Welcome email sent to ${username} (${to})`);
    } catch (error) {
        console.error('Error sending welcome email:', error.message);
    }

}

async function sendOrderConfirmationEmail(username, email, order) {
    const to = email;
    const subject = 'Order Confirmation - Ironwood Grill';
    const orderItems = order.items.map(item => 
        `- ${item.quantity} x ${item.name} at $${item.price.toFixed(2)} each = $${(item.price * item.quantity).toFixed(2)}`).join('\n');

    const text = `Hello ${username},

 Thank you for your order!

 Order ID: ${order._id}

 Order summary:
 ${orderItems}

 Total amount: $${order.totalAmount.toFixed(2)} CAD
 Order status: ${order.status}

 Thank you for choosing Ironwood Grill!

 Best regards,
 The Ironwood Grill Team`;

    try {
        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to,
            subject,
            text
        });

        console.log(`Order confirmation email sent to ${username} (${to})`);

    } catch (error) {
        console.error('Error sending order confirmation email:', error.message);
    }
}
// Function to notify customers when their order is ready.
async function sendOrderReadyEmail(username, email, order) {
    const to = email;
    const subject = 'Your Order is Ready - Ironwood Grill';
    const text = `Hello ${username},

Your order with ID ${order._id} is now ready for pickup!

Please come to the restaurant to collect your order.

Best regards,
The Ironwood Grill Team`;

    try {
        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to,
            subject,
            text
        });

        console.log(`Order ready email sent to ${username} (${to})`);

    } catch (error) {
        console.error('Error sending order ready email:', error.message);
        throw error; // Rethrow the error to be handled by the caller
    }
}

// Function to send a password reset email to a user.
async function sendPasswordResetEmail(username, email, resetLink) {
    const to = email;
    const subject = 'Password Reset Request - Ironwood Grill';

    const text = `Hello ${username},

You have requested a password reset for your Ironwood Grill account.

Please click the link below to reset your password:

${resetLink}

This link will expire in 15 minutes.

If you did not request this, please ignore this email.

Best regards,
The Ironwood Grill Team`;

    try {
        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to,
            subject,
            text
        });

        console.log(`Password reset email sent to ${username} (${to})`);

    } catch (error) {
        console.error('Error sending password reset email:', error.message);
        throw error;
    }
}

export {
    sendWelcomeEmail,
    sendOrderConfirmationEmail,
    sendOrderReadyEmail,
    sendPasswordResetEmail
};