import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { seedDemoData } from './seed-demo';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Restaurant
  const restaurant = await prisma.restaurant.upsert({
    where: { email: 'admin@restaurant.com' },
    update: {},
    create: {
      name: 'The Grand Restaurant',
      email: 'admin@restaurant.com',
      phone: '+91-9999999999',
      address: '123 Main Street, City, State - 400001',
      gstNumber: '27AABCU9603R1ZX',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
    },
  });
  console.log('✅ Restaurant created:', restaurant.name);

  // Settings
  await prisma.settings.upsert({
    where: { restaurantId: restaurant.id },
    update: {},
    create: {
      restaurantId: restaurant.id,
      cgstRate: 9,
      sgstRate: 9,
      serviceCharge: 0,
      currency: 'INR',
      currencySymbol: '₹',
      receiptFooter: 'Thank you for dining with us!',
      loyaltyRate: 1,
    },
  });

  // Branch
  const branch = await prisma.branch.upsert({
    where: { id: 'branch-main-001' },
    update: {},
    create: {
      id: 'branch-main-001',
      restaurantId: restaurant.id,
      name: 'Main Branch',
      address: '123 Main Street, City, State - 400001',
      phone: '+91-9999999999',
      email: 'main@restaurant.com',
    },
  });
  console.log('✅ Branch created:', branch.name);

  // Users
  const passwordHash = await bcrypt.hash('admin123', 12);

  const superAdmin = await prisma.user.upsert({
    where: { email: 'admin@restaurant.com' },
    update: {},
    create: {
      name: 'Super Admin',
      email: 'admin@restaurant.com',
      passwordHash,
      role: 'SUPER_ADMIN',
      branchId: branch.id,
    },
  });
  console.log('✅ Super Admin created:', superAdmin.email);

  await prisma.user.upsert({
    where: { email: 'manager@restaurant.com' },
    update: {},
    create: {
      name: 'Branch Manager',
      email: 'manager@restaurant.com',
      passwordHash: await bcrypt.hash('Manager@123', 12),
      role: 'MANAGER',
      branchId: branch.id,
    },
  });

  await prisma.user.upsert({
    where: { email: 'cashier@restaurant.com' },
    update: {},
    create: {
      name: 'Cashier One',
      email: 'cashier@restaurant.com',
      passwordHash: await bcrypt.hash('Cashier@123', 12),
      role: 'CASHIER',
      branchId: branch.id,
    },
  });

  await prisma.user.upsert({
    where: { email: 'kitchen@restaurant.com' },
    update: {},
    create: {
      name: 'Kitchen Staff',
      email: 'kitchen@restaurant.com',
      passwordHash: await bcrypt.hash('Kitchen@123', 12),
      role: 'KITCHEN_STAFF',
      branchId: branch.id,
    },
  });
  console.log('✅ Users created');

  // Floor & Tables
  const floor = await prisma.floor.upsert({
    where: { id: 'floor-ground-001' },
    update: {},
    create: {
      id: 'floor-ground-001',
      branchId: branch.id,
      name: 'Ground Floor',
      sortOrder: 1,
    },
  });

  const tableCapacities = [2, 2, 4, 4, 4, 6, 6, 8, 2, 4, 4, 6, 8, 4, 2];
  for (let i = 1; i <= tableCapacities.length; i++) {
    await prisma.table.upsert({
      where: { id: `table-${i.toString().padStart(3, '0')}` },
      update: {},
      create: {
        id: `table-${i.toString().padStart(3, '0')}`,
        floorId: floor.id,
        number: `T${i.toString().padStart(2, '0')}`,
        capacity: tableCapacities[i - 1],
      },
    });
  }
  console.log('✅ Floor and 15 tables created');

  // Menu Categories
  const starters = await prisma.category.upsert({
    where: { id: 'cat-starters' },
    update: {},
    create: { id: 'cat-starters', name: 'Starters', sortOrder: 1 },
  });
  const pizza = await prisma.category.upsert({
    where: { id: 'cat-pizza' },
    update: {},
    create: { id: 'cat-pizza', name: 'Pizza', sortOrder: 2 },
  });
  const burger = await prisma.category.upsert({
    where: { id: 'cat-burger' },
    update: {},
    create: { id: 'cat-burger', name: 'Burger', sortOrder: 3 },
  });
  const pasta = await prisma.category.upsert({
    where: { id: 'cat-pasta' },
    update: {},
    create: { id: 'cat-pasta', name: 'Pasta', sortOrder: 4 },
  });
  const biryani = await prisma.category.upsert({
    where: { id: 'cat-biryani' },
    update: {},
    create: { id: 'cat-biryani', name: 'Biryani', sortOrder: 5 },
  });
  const mainCourse = await prisma.category.upsert({
    where: { id: 'cat-main' },
    update: {},
    create: { id: 'cat-main', name: 'Main Course', sortOrder: 6 },
  });
  const coldDrinks = await prisma.category.upsert({
    where: { id: 'cat-cold-drinks' },
    update: {},
    create: { id: 'cat-cold-drinks', name: 'Cold Drinks', sortOrder: 7 },
  });
  const coffee = await prisma.category.upsert({
    where: { id: 'cat-coffee' },
    update: {},
    create: { id: 'cat-coffee', name: 'Coffee', sortOrder: 8 },
  });
  const beverages = await prisma.category.upsert({
    where: { id: 'cat-beverages' },
    update: {},
    create: { id: 'cat-beverages', name: 'Beverages', sortOrder: 9 },
  });
  const desserts = await prisma.category.upsert({
    where: { id: 'cat-desserts' },
    update: {},
    create: { id: 'cat-desserts', name: 'Desserts', sortOrder: 10 },
  });
  console.log('✅ Categories created');

  // Menu Items
  const menuItems = [
    // Starters
    { id: 'item-001', categoryId: starters.id, name: 'Paneer Tikka', basePrice: 220, taxRate: 5, isVeg: true },
    { id: 'item-002', categoryId: starters.id, name: 'Chicken Wings', basePrice: 280, taxRate: 5, isVeg: false },
    { id: 'item-003', categoryId: starters.id, name: 'Veg Spring Rolls', basePrice: 160, taxRate: 5, isVeg: true },
    // Pizza
    { id: 'item-017', categoryId: pizza.id, name: 'Margherita Pizza', basePrice: 299, taxRate: 5, isVeg: true },
    { id: 'item-018', categoryId: pizza.id, name: 'Pepperoni Pizza', basePrice: 399, taxRate: 5, isVeg: false },
    { id: 'item-019', categoryId: pizza.id, name: 'BBQ Chicken Pizza', basePrice: 449, taxRate: 5, isVeg: false },
    { id: 'item-020', categoryId: pizza.id, name: 'Paneer Tikka Pizza', basePrice: 349, taxRate: 5, isVeg: true },
    // Burger
    { id: 'item-021', categoryId: burger.id, name: 'Classic Veg Burger', basePrice: 149, taxRate: 5, isVeg: true },
    { id: 'item-022', categoryId: burger.id, name: 'Chicken Burger', basePrice: 199, taxRate: 5, isVeg: false },
    { id: 'item-023', categoryId: burger.id, name: 'Double Patty Burger', basePrice: 249, taxRate: 5, isVeg: false },
    // Pasta
    { id: 'item-024', categoryId: pasta.id, name: 'Penne Arrabbiata', basePrice: 229, taxRate: 5, isVeg: true },
    { id: 'item-025', categoryId: pasta.id, name: 'Chicken Alfredo', basePrice: 299, taxRate: 5, isVeg: false },
    { id: 'item-026', categoryId: pasta.id, name: 'Spaghetti Bolognese', basePrice: 319, taxRate: 5, isVeg: false },
    // Biryani
    { id: 'item-007', categoryId: biryani.id, name: 'Chicken Biryani', basePrice: 350, taxRate: 5, isVeg: false },
    { id: 'item-008', categoryId: biryani.id, name: 'Veg Biryani', basePrice: 260, taxRate: 5, isVeg: true },
    { id: 'item-027', categoryId: biryani.id, name: 'Mutton Biryani', basePrice: 420, taxRate: 5, isVeg: false },
    { id: 'item-028', categoryId: biryani.id, name: 'Prawn Biryani', basePrice: 450, taxRate: 5, isVeg: false },
    // Main Course
    { id: 'item-004', categoryId: mainCourse.id, name: 'Butter Chicken', basePrice: 320, taxRate: 5, isVeg: false },
    { id: 'item-005', categoryId: mainCourse.id, name: 'Dal Makhani', basePrice: 240, taxRate: 5, isVeg: true },
    { id: 'item-006', categoryId: mainCourse.id, name: 'Paneer Butter Masala', basePrice: 280, taxRate: 5, isVeg: true },
    { id: 'item-009', categoryId: mainCourse.id, name: 'Garlic Naan', basePrice: 40, taxRate: 5, isVeg: true },
    { id: 'item-010', categoryId: mainCourse.id, name: 'Steamed Rice', basePrice: 60, taxRate: 5, isVeg: true },
    // Cold Drinks
    { id: 'item-029', categoryId: coldDrinks.id, name: 'Coca Cola', basePrice: 60, taxRate: 12, isVeg: true },
    { id: 'item-030', categoryId: coldDrinks.id, name: 'Pepsi', basePrice: 60, taxRate: 12, isVeg: true },
    { id: 'item-031', categoryId: coldDrinks.id, name: 'Sprite', basePrice: 60, taxRate: 12, isVeg: true },
    { id: 'item-013', categoryId: coldDrinks.id, name: 'Fresh Lime Soda', basePrice: 60, taxRate: 5, isVeg: true },
    // Coffee
    { id: 'item-032', categoryId: coffee.id, name: 'Espresso', basePrice: 80, taxRate: 5, isVeg: true },
    { id: 'item-033', categoryId: coffee.id, name: 'Cappuccino', basePrice: 120, taxRate: 5, isVeg: true },
    { id: 'item-034', categoryId: coffee.id, name: 'Latte', basePrice: 130, taxRate: 5, isVeg: true },
    { id: 'item-014', categoryId: coffee.id, name: 'Cold Coffee', basePrice: 100, taxRate: 5, isVeg: true },
    // Beverages
    { id: 'item-011', categoryId: beverages.id, name: 'Mango Lassi', basePrice: 80, taxRate: 5, isVeg: true },
    { id: 'item-012', categoryId: beverages.id, name: 'Masala Chai', basePrice: 40, taxRate: 5, isVeg: true },
    // Desserts
    { id: 'item-015', categoryId: desserts.id, name: 'Gulab Jamun', basePrice: 80, taxRate: 5, isVeg: true },
    { id: 'item-016', categoryId: desserts.id, name: 'Ice Cream', basePrice: 120, taxRate: 5, isVeg: true },
    { id: 'item-035', categoryId: desserts.id, name: 'Brownie with Ice Cream', basePrice: 160, taxRate: 5, isVeg: true },
    { id: 'item-036', categoryId: desserts.id, name: 'Cheesecake', basePrice: 180, taxRate: 5, isVeg: true },
  ];

  for (const item of menuItems) {
    await prisma.menuItem.upsert({
      where: { id: item.id },
      update: {},
      create: item,
    });
  }
  console.log('✅ Menu items created');

  await seedDemoData(prisma, branch.id, floor.id);

  // Expense Categories
  const expenseCategories = ['Groceries', 'Utilities', 'Salaries', 'Maintenance', 'Marketing', 'Miscellaneous'];
  for (const name of expenseCategories) {
    await prisma.expenseCategory.upsert({
      where: { id: `expcat-${name.toLowerCase()}` },
      update: {},
      create: { id: `expcat-${name.toLowerCase()}`, name },
    });
  }
  console.log('✅ Expense categories created');

  console.log('\n🎉 Database seeded successfully!\n');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('  Login Credentials:');
  console.log('  Super Admin : admin@restaurant.com    / admin123');
  console.log('  Manager     : manager@restaurant.com  / Manager@123');
  console.log('  Cashier     : cashier@restaurant.com  / Cashier@123');
  console.log('  Kitchen     : kitchen@restaurant.com  / Kitchen@123');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
}

main()
  .catch((e) => { console.error('❌ Seed failed:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
