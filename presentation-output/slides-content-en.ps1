# Slide 1 — Title
Start-Slide 1 'Restaurant POS Management System' 'COLLEGE PROJECT PRESENTATION  •  2026'
Add-Text .7 1.65 7.2 1.1 'An Integrated Restaurant Operations and Billing Platform' 25 'F7F8FA' $true 'l' '0C121F' $false
Add-Text .72 3.05 6.8 .62 'Orders  ·  Kitchen  ·  Tables  ·  Inventory  ·  Reports' 17 'B9C2CE' $false 'l' '0C121F' $false
Add-Card .75 4.65 5.6 1.15 'PRESENTED BY' 'Student name: ____________________`nCollege name: ____________________' 'FF9137' 16 13
Add-Card 8.15 1.55 4.35 4.55 'LIVE OPERATIONS' 'POS → KOT → BILL`n`nA source-verified software project`nReact • Express • MySQL' 'FF9137' 22 17
Save-Slide 1

# Slide 2 — Introduction
Start-Slide 2 'Project Introduction'
Cards @(@('What is a Restaurant POS?','A Point of Sale system connects order entry, billing and restaurant operations in one digital workflow.','FF9137'),@('Project purpose','Manage a branch menu, tables, orders, kitchen tickets and payments through software.','405CF5'),@('Unified workspace','Dashboard for daily operations; reports and settings for operating insight and configuration.','19B68A'))
Save-Slide 2

# Slide 3 — Problem statement
Start-Slide 3 'Problem Statement: Challenges in Manual Operations'
Cards @(@('Order hand-off','Paper orders can be delayed on the way to the kitchen or contain item-entry mistakes.','FF9137'),@('Manual billing effort','Adding item totals, tax, discounts and service charge by hand makes reconciliation harder.','E36B4B'),@('Table visibility','It is difficult to see at a glance which tables are available, occupied or reserved.','405CF5'),@('Stock tracking','Low stock and purchase records need timely attention.','19B68A'),@('Scattered records','Reviewing sales, payment methods and expenses together can take extra effort.','8A68D7'),@('Order traceability','Finding the latest order status and bill details can require extra steps.','C99136')) 3 1.6 1.5
Save-Slide 3

# Slide 4 — Objectives
Start-Slide 4 'Project Objectives'
Cards @(@('Faster order entry','Record dine-in, takeaway and delivery orders through the POS.','FF9137'),@('Clear kitchen flow','Digitally hand off an order as a KOT and track preparation status.','E36B4B'),@('Consistent billing','Keep tax, discount, service charge and payment entry on one bill.','405CF5'),@('Manage resources','Manage menu, floors and tables, stock, suppliers and purchases.','19B68A'),@('Operational visibility','Review revenue, tax and expenses through the dashboard and reports.','8A68D7'),@('Protected workspace','Use role-protected screens and backend APIs for restaurant operations.','C99136')) 3 1.6 1.5
Save-Slide 4

# Slide 5 — Existing vs proposed
Start-Slide 5 'Manual Process vs Developed POS System'
Add-Card .65 1.65 5.85 .65 'MANUAL PROCESS' 'FF9137' 17 14
Add-Card 6.8 1.65 5.85 .65 'DEVELOPED RESTAURANT POS' '405CF5' 17 14
$rows=@(@('Orders written on paper','POS order and item entry'),@('Verbal or written kitchen hand-off','KOT creation and Socket.IO event on order'),@('Bill totals added by hand','Tax and discount calculation in billing API'),@('Table status tracked informally','Floors, table status and reservations'),@('Sales records kept separately','Dashboard and date-range reports'))
for($i=0;$i -lt $rows.Count;$i++){ $y=2.5+$i*.75; Add-Card .65 $y 5.85 .62 $rows[$i][0] '' '31405A' 14 12; Add-Card 6.8 $y 5.85 .62 $rows[$i][1] '' '31405A' 14 12 }
Save-Slide 5

# Slide 6 — Modules
Start-Slide 6 'Implemented Project Modules'
Cards @(@('Dashboard','Revenue and order overview','FF9137'),@('POS + Orders','Order entry, list and detail','E36B4B'),@('Kitchen','KOT status board','C99136'),@('Menu','Categories and items','19B68A'),@('Tables','Floors, tables and reservations','405CF5'),@('Customers','Customer profiles and feedback','8A68D7'),@('Inventory','Materials, stock and suppliers','19B68A'),@('Purchases','Purchase register and grocery','C99136'),@('Employees','Employee and attendance records','405CF5'),@('Reports','Sales, item, tax and expense','8A68D7'),@('Settings','Restaurant configuration','E36B4B'),@('Login','JWT-backed protected application','FF9137')) 4 1.55 1.48
Save-Slide 6

# Slide 7 — Workflow
Start-Slide 7 'Actual Order Workflow: From Customer to Payment'
$flow=@(@('01','Customer / type','Dine-in • Takeaway • Delivery'),@('02','POS order','Items • Quantity • Table'),@('03','Kitchen KOT','Pending → Preparing'),@('04','Food ready','Ready → Delivered'),@('05','Bill + payment','Tax • Discount • Receipt'))
for($i=0;$i -lt 5;$i++){ $x=.48+$i*2.58; Add-Card $x 2.05 2.3 2.0 $flow[$i][1] "$($flow[$i][0])  ·  $($flow[$i][2])" 'FF9137' 17 12; if($i -lt 4){ Add-Text ($x+2.28) 2.72 .35 .45 '→' 22 'FF9137' $true 'ctr' '0C121F' $false } }
Add-Text .8 4.85 11.7 .75 'Order creation writes the order, items and KOT in one transaction. A dine-in table becomes OCCUPIED. Kitchen updates reach branch screens through Socket.IO events.' 16 'D6DCE5' $false 'ctr' '172031' $true
Save-Slide 7

# Slide 8 — POS
Start-Slide 8 'POS Billing and Order Management'
Add-Card .7 1.55 5.75 4.35 'Verified POS Capabilities' 'Order type: DINE_IN / TAKEAWAY / DELIVERY`n`nFind menu items and adjust cart quantity`n`nChoose an available table for dine-in`n`nApply discount and service charge`n`nPayment: CASH • CARD • UPI • WALLET`nSplit-bill option available' 'FF9137' 20 15
Add-Card 6.75 1.55 5.8 2.0 'Bill calculation' 'Subtotal → discount → service charge → CGST / SGST → round-off → total' '405CF5' 18 15
Add-Card 6.75 3.9 5.8 2.0 'Order records' 'Orders list/detail APIs • Bill print route • Frontend receipt and print flow' '19B68A' 18 15
Add-Text .85 6.15 11.5 .35 'Screen details were verified from source code. An authenticated application screenshot is not available in this output.' 11 '9BA5B5' $false 'ctr' '0C121F' $false
Save-Slide 8

# Slide 9 — Menu
Start-Slide 9 'Menu Management'
Cards @(@('Category structure','Category and SubCategory, sort order and active flag.','FF9137'),@('Menu item','Name, description, image path, base price and tax rate.','405CF5'),@('Preparation','Preparation time plus vegetarian and availability flags.','19B68A'),@('Variants','Named variants with prices linked to a menu item.','C99136'),@('Add-ons','Item add-ons and their prices.','8A68D7'),@('POS integration','Order API accepts only available menu items.','E36B4B')) 3 1.75 1.55
Add-Text .9 6.25 11.6 .35 'Fields and relationships verified in the Prisma schema and menu routes.' 11 '9BA5B5' $false 'ctr' '0C121F' $false
Save-Slide 9

# Slide 10 — Tables
Start-Slide 10 'Table and Floor Management'
Add-Card .7 1.65 3.8 3.9 'Floor → Tables' 'Each floor belongs to a branch`n`nTable number, capacity and active flag`n`nOptional position and QR fields' 'FF9137' 19 15
Add-Card 4.78 1.65 3.8 3.9 'Table states' 'AVAILABLE`nOCCUPIED`nRESERVED`nCLEANING`n`nTable status API and floor listing' '405CF5' 19 15
Add-Card 8.86 1.65 3.8 3.9 'Order connection' 'Dine-in orders require a table`n`nTable becomes OCCUPIED on order creation`n`nReservations use a separate model and API' '19B68A' 19 15
Save-Slide 10

# Slide 11 — Kitchen
Start-Slide 11 'Kitchen Display and KOT Workflow'
$steps=@(@('PENDING','New KOT'),@('PREPARING','Preparation underway'),@('READY','Ready to serve'),@('DELIVERED','KOT completed'))
for($i=0;$i -lt 4;$i++){ $x=.75+$i*3.1; Add-Card $x 1.9 2.7 1.65 $steps[$i][0] $steps[$i][1] 'FF9137' 17 14; if($i -lt 3){Add-Text ($x+2.7) 2.48 .4 .35 '→' 21 'FF9137' $true 'ctr' '0C121F' $false} }
Add-Card .8 4.2 5.65 1.45 'Order creation → KOT' 'Creates a KOT; the backend emits new-order / new-kot events to branch and kitchen rooms.' '405CF5' 17 13
Add-Card 6.85 4.2 5.65 1.45 'Kitchen screen' 'Active KOT list, elapsed timer and status actions; data refreshes every 8 seconds.' '19B68A' 17 13
Save-Slide 11

# Slide 12 — Inventory, payments, reports
Start-Slide 12 'Inventory, Payments and Reports'
Cards @(@('Inventory','Raw materials, low-stock list, stock report and IN / OUT / WASTAGE / ADJUSTMENT.','19B68A'),@('Suppliers + Purchase Orders','Supplier records, purchase-order creation and receiving flow.','C99136'),@('Purchase Register','Separate purchase entries, summary and payment method.','405CF5'),@('Billing payments','Cash, Card, UPI and Wallet; multiple payment entries per bill.','FF9137'),@('Reports','Sales, tax, item, category and expense endpoints.','8A68D7'),@('Date filters + export','Reports UI supports date ranges and CSV export.','E36B4B')) 3 1.65 1.55
Save-Slide 12

# Slide 13 — Technology stack
Start-Slide 13 'Technology Stack'
Cards @(@('Frontend','React 18 • TypeScript`nVite • Tailwind CSS`nReact Router • TanStack Query','FF9137'),@('API / Backend','Node.js • Express • TypeScript`nJWT authentication • Socket.IO`nSwagger UI • PDFKit','405CF5'),@('Data','MySQL`nPrisma ORM`nRedis optional cache','19B68A'),@('UI / Network','Axios • Zustand`nSocket.IO client`nVite API proxy','8A68D7'),@('Payments / Utilities','QRCode • Decimal.js`nMulter • Nodemailer`nWinston logging','C99136'),@('Desktop packaging','Electron application`nBuild scripts included in project','E36B4B')) 3 1.65 1.55
Save-Slide 13

# Slide 14 — Architecture and database
Start-Slide 14 'System Architecture and Database Design'
Add-Card .6 1.55 3.0 1.2 'React Web UI' 'Pages • Axios • Query' 'FF9137' 16 12
Add-Card 4.0 1.55 3.0 1.2 'Express API' '/api/v1 • Auth • Modules' '405CF5' 16 12
Add-Card 7.4 1.55 2.4 1.2 'Prisma' 'Models + relations' '19B68A' 16 12
Add-Card 10.2 1.55 2.5 1.2 'MySQL' 'Relational data' 'C99136' 16 12
Add-Text 3.55 1.92 .45 .3 '→' 20 'FF9137' $true 'ctr' '0C121F' $false; Add-Text 6.95 1.92 .45 .3 '→' 20 'FF9137' $true 'ctr' '0C121F' $false; Add-Text 9.8 1.92 .35 .3 '→' 20 'FF9137' $true 'ctr' '0C121F' $false
Add-Card .6 3.15 5.9 2.65 'Core relational entities' 'Restaurant → Branch → User`nBranch → Floor → Table → Order`nCategory → MenuItem → Variant / Add-on`nOrder → OrderItem → KOT → Bill → Payment' 'FF9137' 19 15
Add-Card 6.8 3.15 5.9 2.65 'Operational entities' 'Supplier → RawMaterial → PurchaseOrder`nRawMaterial → StockMovement`nCustomer → Order / Reservation`nBranch → Employee / Expense / Reports' '405CF5' 19 15
Add-Text .85 6.15 11.5 .35 'Editable architecture diagram source: architecture-diagram.mmd' 11 '9BA5B5' $false 'ctr' '0C121F' $false
Save-Slide 14

# Slide 15 — Conclusion
Start-Slide 15 'Conclusion and Questions' 'THANK YOU  •  QUESTIONS & ANSWERS'
Add-Card .8 1.6 5.7 3.7 'Project achievements' 'Order entry, kitchen KOT flow, table states, billing, inventory and reports in one system.`n`nReact frontend + Express APIs + Prisma / MySQL data model.' 'FF9137' 21 16
Add-Card 6.85 1.6 5.7 3.7 'Future scope · proposals' 'Multi-device application screenshots`n`nAutomated ingredient deduction`n`nPayment gateway integration`n`nThese are proposed future enhancements, not current claims.' '405CF5' 21 15
Add-Text 1.3 6.0 10.6 .55 'Thank you  •  Questions?' 25 'F7F8FA' $true 'ctr' '0C121F' $false
Save-Slide 15
