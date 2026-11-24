import express from 'express'; // this is the main framework for building the server
import connectDB from './config/db.js';

// Connect to the database
await connectDB();

const app = express(); // create an instance of the express application
const PORT = 3000; // define the port number for the server to listen on

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`); // log a message when the server starts
});