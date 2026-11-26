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

export { sendWelcomeEmail };