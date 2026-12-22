# Source-verified presentation notes

Inspected project: `restaurant-pos/` workspace.

## Verified stack
- Frontend: React 18, TypeScript, Vite, Tailwind CSS; React Router, TanStack Query, Axios, Zustand, Socket.IO client.
- Backend: Node.js, Express, TypeScript; Prisma ORM, JWT authentication, Socket.IO, Swagger UI, PDFKit, QRCode, Nodemailer.
- Database: MySQL, mapped through Prisma models. Redis is an optional cache and startup continues when it is unavailable.
- Desktop packaging: Electron application is present in `electron/`.

## Verified modules
Dashboard, POS, Orders, Kitchen Display, Menu, Tables, Customers, Inventory, Purchase Register, Quick Grocery Purchase, Employees, Reports, Settings, and Login.

## Verified workflow
POS supports DINE_IN, TAKEAWAY, DELIVERY. A DINE_IN order requires an available table. Order creation writes order/items and a KOT transactionally, marks a selected table OCCUPIED, then emits Socket.IO order/KOT events. Kitchen status progression is PENDING → PREPARING → READY → DELIVERED. Billing calculates discounts, service charge, CGST/SGST, rounding and total; payment methods in the schema are CASH, CARD, UPI, WALLET, SPLIT. Receipt printing is available in the frontend.

## Main Prisma models (exact names)
Restaurant, Branch, User, RefreshToken, AuditLog, Floor, Table, Reservation, Category, SubCategory, MenuItem, ItemVariant, ItemAddon, HappyHour, Order, OrderItem, OrderItemAddon, KOT, OrderCoupon, Bill, Payment, Refund, UpiPayment, PaymentLog, PaymentWebhook, Coupon, Supplier, RawMaterial, RecipeItem, PurchaseOrder, PurchaseItem, StockMovement, Customer, Feedback, Employee, Attendance, Shift, ExpenseCategory, Expense, PurchaseRegisterItem, Settings, Notification.

The PPTX intentionally does not claim that an online payment gateway, automated ingredient consumption, or notification delivery is implemented. Future scope items are identified as proposals.
