# Ironwood Grill 2.0

## 1. Project Overview

Ironwood Grill 2.0 is a restaurant management and online food ordering web application developed as a group project at Bow Valley College.

The application aims to provide customers with a convenient online ordering experience while helping restaurant staff manage orders, products, inventory, and transactions.

The project includes a customer-facing website, a planned management interface, backend services, and a database.

## 2. Project Objectives

- Provide an easy-to-use online food ordering system.
- Allow customers to browse menu items and manage their shopping carts.
- Support order placement and order status tracking.
- Help restaurant staff manage incoming orders.
- Allow management to monitor products and inventory.
- Maintain organized records of customers, orders, and transactions.
- Develop a responsive interface for desktop, mobile, and iPad/tablet devices.

## 3. Main Features

### Customer Interface

**Currently implemented in the frontend:**
- Homepage with restaurant branding.
- Featured dishes image carousel.
- Food menu with images, names, and prices.
- Quantity controls for menu items.
- Shopping cart and order summary.
- Automatic subtotal and 5% GST calculations.
- Receipt generation and printing.

**Planned features:**
- Customer registration and login.
- Online checkout and order submission.
- Order confirmation.
- Order status tracking.
- Responsive tablet and mobile layouts.

### Management Interface — Planned

- View and manage restaurant products.
- Add or update menu items.
- Manage product availability.
- Monitor inventory and stock levels.
- Identify low-stock and out-of-stock products.
- Review customer orders.
- Update order status.
- Review payment and transaction information.

## 4. Technologies

| Technology | Purpose |
|---|---|
| HTML5 | Structure of the web pages |
| CSS3 | Styling, layout, and responsive design |
| JavaScript | Frontend interactions and calculations |
| Node.js | Backend JavaScript runtime |
| Express.js | Backend server and API routes |
| Git | Version control |
| GitHub | Repository, issues, pull requests, and collaboration |

Database technology and any additional libraries will be documented once confirmed by the team.

## 5. Team Members and Responsibilities

### Franly — Customer Interface Development

Responsibilities:
- Design the customer-facing interface.
- Create the homepage and restaurant menu.
- Implement quantity controls and shopping cart functionality.
- Calculate order subtotals, taxes, and totals.
- Implement receipt generation.
- Create customer interface wireframes and mockups.
- Design desktop and iPad/tablet layouts.
- Work on planned checkout and order tracking features.
- Collaborate with the team on frontend and backend integration.

### Sebastian — Repository and API Planning

Responsibilities currently identified:
- Set up and organize the GitHub repository.
- Create and manage GitHub Issues.
- Document the planned API endpoints.
- Define example API requests and responses.
- Coordinate the repository structure and development workflow.

Additional backend responsibilities should be confirmed with Sebastian.

### Pallavi — Management Interface Design

Responsibilities currently identified:
- Design management interface wireframes and mockups.
- Plan the menu inventory management screens.
- Design inventory monitoring and stock management views.
- Coordinate the management interface design with the team.

Additional implementation responsibilities should be confirmed with Pallavi.

## 6. Project Structure

```text
Ironwood-Grill/
├── frontend/
│   ├── images/
│   ├── index.html
│   ├── menu.html
│   ├── main.js
│   ├── style.css
│   └── favicon.svg
├── backend/
│   ├── server.js
│   ├── package.json
│   └── package-lock.json
├── .gitignore
├── .gitattributes
└── README.md
```

The frontend contains the customer website. The backend contains the Node.js server and its dependencies.

## 7. Database Design

The proposed database contains five main collections:

| Collection | Purpose |
|---|---|
| Users | Stores customer and management account information |
| Products | Stores menu item information, prices, categories, and availability |
| Orders | Stores customer orders, selected products, quantities, totals, and order status |
| Inventory | Tracks available stock quantities |
| Transactions | Stores payment amounts, methods, and payment status |

The database design supports relationships between customers, products, orders, inventory, and transactions.

## 8. Planned Customer Workflow

1. Customer opens the Ironwood Grill homepage.
2. Customer browses the restaurant menu.
3. Customer selects food items and quantities.
4. Customer reviews the shopping cart.
5. Customer proceeds to checkout.
6. Customer submits an order.
7. The system displays an order confirmation.
8. Customer views the order status.

The full online ordering workflow is planned and will require backend integration.

## 9. API Integration

The backend will provide API endpoints for communication between the frontend and database.

Planned API responsibilities include:
- Customer authentication.
- Retrieving menu products.
- Creating customer orders.
- Retrieving order details and statuses.
- Managing inventory.
- Processing or recording transaction information.

The API specifications are being documented separately in the project's GitHub Issues.

## 10. GitHub Collaboration and Branching

The team uses GitHub to organize development and track progress.

The proposed workflow is:

1. Create or select a GitHub Issue.
2. Create a feature branch for the assigned task.
3. Implement and test the changes.
4. Commit and push the changes.
5. Open a pull request.
6. Request a team review.
7. Merge approved changes into the main branch.
8. Close the associated issue when its acceptance criteria are satisfied.

The `main` branch represents the shared project code. Feature branches allow developers to work independently.

## 11. Running the Project

### Frontend

Open the `frontend` folder in VS Code and run `index.html` using a local development server, such as Live Server.

### Backend

The backend uses Node.js and Express.

From the backend directory, install dependencies:

```bash
npm install
```

Start the server using the command configured in `backend/package.json`.

Additional environment variables and database setup instructions will be added when confirmed.

## 12. Project Status

The project is currently in development.

The initial customer frontend and customer interface mockups have been created. API planning, management interface design, database planning, and additional ordering features are being developed or coordinated by the team.

## 13. Project Milestones

### Planning and UI Design

- Define the project scope and responsibilities.
- Set up the GitHub repository.
- Create customer and management interface designs.
- Plan the database and API structure.
- Document the initial project architecture.

### Development and Integration

- Implement remaining frontend features.
- Develop backend endpoints.
- Connect the frontend and backend.
- Integrate the database.
- Implement order and inventory workflows.

### Testing and Delivery

- Test customer and management workflows.
- Resolve bugs and integration issues.
- Validate responsive layouts.
- Complete documentation.
- Prepare the final project demonstration.

## 14. Project Team

Ironwood Grill 2.0 is being developed collaboratively by Franly, Sebastian, and Pallavi as part of a Bow Valley College course project.
