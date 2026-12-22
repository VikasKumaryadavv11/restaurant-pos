import type { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const categories = [
  ['demo-category-starters', 'Starters'], ['demo-category-indian-main', 'Indian Main Course'], ['demo-category-chinese', 'Chinese'],
  ['demo-category-south-indian', 'South Indian'], ['demo-category-pizza-burger', 'Pizza & Burger'], ['demo-category-biryani-rice', 'Biryani & Rice'],
  ['demo-category-breads', 'Breads'], ['demo-category-beverages', 'Beverages'], ['demo-category-desserts', 'Desserts'], ['demo-category-combos', 'Combos'],
] as const;

const catalog = [
  ['Paneer Tikka', 'Starters', 240, true, 'Char-grilled paneer marinated with yogurt and house spices.', 18],
  ['Chicken Tikka', 'Starters', 290, false, 'Tandoor-roasted chicken with a smoky spice marinade.', 20],
  ['Veg Spring Rolls', 'Starters', 170, true, 'Crisp rolls filled with seasoned vegetables.', 12],
  ['Crispy Corn', 'Starters', 180, true, 'Golden corn tossed with chilli, herbs and lime.', 12],
  ['Hara Bhara Kebab', 'Starters', 190, true, 'Spinach and green pea patties with mint chutney.', 16],
  ['Chicken Seekh Kebab', 'Starters', 300, false, 'Minced chicken skewers finished in the tandoor.', 20],
  ['Paneer Butter Masala', 'Indian Main Course', 310, true, 'Paneer simmered in a silky tomato, butter and cream gravy.', 22],
  ['Shahi Paneer', 'Indian Main Course', 320, true, 'Paneer in a rich cashew and saffron sauce.', 22],
  ['Kadai Paneer', 'Indian Main Course', 300, true, 'Paneer, peppers and onions in freshly ground kadai masala.', 20],
  ['Dal Makhani', 'Indian Main Course', 260, true, 'Slow-cooked black lentils finished with butter and cream.', 25],
  ['Dal Tadka', 'Indian Main Course', 210, true, 'Yellow lentils tempered with cumin, garlic and chilli.', 18],
  ['Butter Chicken', 'Indian Main Course', 350, false, 'Tandoor chicken in a smooth tomato and butter gravy.', 22],
  ['Chicken Curry', 'Indian Main Course', 330, false, 'Home-style chicken curry with ginger and warming spices.', 25],
  ['Palak Paneer', 'Indian Main Course', 280, true, 'Paneer cubes folded through a fresh spinach gravy.', 20],
  ['Chana Masala', 'Indian Main Course', 220, true, 'Chickpeas simmered with tomato, coriander and amchur.', 18],
  ['Veg Manchurian', 'Chinese', 220, true, 'Vegetable dumplings tossed in a savoury Indo-Chinese sauce.', 18],
  ['Chilli Paneer', 'Chinese', 260, true, 'Paneer with peppers in a tangy chilli-garlic glaze.', 18],
  ['Fried Rice', 'Chinese', 210, true, 'Wok-tossed rice with vegetables and spring onion.', 14],
  ['Chicken Fried Rice', 'Chinese', 260, false, 'Wok-tossed rice with chicken, egg and vegetables.', 16],
  ['Hakka Noodles', 'Chinese', 210, true, 'Stir-fried noodles with crunchy vegetables and soy.', 14],
  ['Chicken Hakka Noodles', 'Chinese', 270, false, 'Wok-fried noodles with chicken and crisp vegetables.', 16],
  ['Masala Dosa', 'South Indian', 180, true, 'Crisp rice-lentil crepe filled with spiced potato.', 15],
  ['Plain Dosa', 'South Indian', 140, true, 'Golden, crisp rice and lentil crepe with chutneys.', 12],
  ['Idli Sambhar', 'South Indian', 150, true, 'Steamed rice cakes served with sambhar and chutneys.', 12],
  ['Medu Vada', 'South Indian', 140, true, 'Crisp lentil doughnuts with coconut chutney.', 14],
  ['Uttapam', 'South Indian', 170, true, 'Soft rice-lentil pancake topped with onion and tomato.', 15],
  ['Veg Burger', 'Pizza & Burger', 190, true, 'Crisp vegetable patty, lettuce and house burger sauce.', 14],
  ['Chicken Burger', 'Pizza & Burger', 240, false, 'Grilled chicken patty with lettuce and pepper mayo.', 16],
  ['Cheese Pizza', 'Pizza & Burger', 330, true, 'Stone-baked pizza with tomato, mozzarella and herbs.', 20],
  ['Margherita Pizza', 'Pizza & Burger', 300, true, 'Classic tomato, mozzarella and basil pizza.', 18],
  ['French Fries', 'Pizza & Burger', 140, true, 'Crisp seasoned fries with tomato dip.', 10],
  ['Chicken Biryani', 'Biryani & Rice', 380, false, 'Fragrant basmati and spiced chicken cooked dum-style.', 28],
  ['Veg Biryani', 'Biryani & Rice', 290, true, 'Basmati rice layered with vegetables and saffron.', 25],
  ['Jeera Rice', 'Biryani & Rice', 150, true, 'Basmati rice tempered with cumin and ghee.', 14],
  ['Steamed Rice', 'Biryani & Rice', 120, true, 'Fluffy long-grain basmati rice.', 12],
  ['Butter Naan', 'Breads', 65, true, 'Tandoor-baked naan brushed with butter.', 10],
  ['Garlic Naan', 'Breads', 80, true, 'Soft naan topped with garlic, coriander and butter.', 10],
  ['Tandoori Roti', 'Breads', 45, true, 'Whole wheat roti cooked in the clay oven.', 8],
  ['Lachha Paratha', 'Breads', 75, true, 'Flaky layered whole wheat paratha.', 12],
  ['Cold Coffee', 'Beverages', 150, true, 'Chilled coffee blended with milk and a touch of cocoa.', 5],
  ['Masala Chai', 'Beverages', 55, true, 'Freshly brewed tea with ginger and Indian spices.', 7],
  ['Fresh Lime Soda', 'Beverages', 85, true, 'Fresh lime, soda and a choice of sweet or salted.', 4],
  ['Mango Lassi', 'Beverages', 120, true, 'Yogurt blended with ripe mango and cardamom.', 5],
  ['Gulab Jamun', 'Desserts', 100, true, 'Warm milk-solid dumplings in cardamom syrup.', 5],
  ['Ice Cream', 'Desserts', 130, true, 'Two scoops of seasonal ice cream.', 3],
  ['Rasmalai', 'Desserts', 140, true, 'Soft chenna cakes in chilled saffron milk.', 5],
  ['Brownie with Ice Cream', 'Desserts', 190, true, 'Warm chocolate brownie with vanilla ice cream.', 8],
  ['Paneer Dinner Combo', 'Combos', 399, true, 'Paneer curry, two butter naan and a lime soda.', 22],
  ['Chicken Biryani Combo', 'Combos', 449, false, 'Chicken biryani, raita and a chilled beverage.', 28],
  ['South Indian Breakfast Combo', 'Combos', 299, true, 'Masala dosa, two idli, sambhar and filter coffee.', 18],
] as const;

export async function seedDemoData(prisma: PrismaClient, branchId: string, floorId: string) {
  const categoryIds = new Map<string, string>();
  for (const [index, [id, name]] of categories.entries()) {
    const existing = await prisma.category.upsert({
      where: { id }, update: {},
      create: { id, name, sortOrder: index + 1 },
    });
    categoryIds.set(name, existing.id);
  }
  const legacyCategoryMap: Record<string, string> = {
    'cat-starters': 'Starters', 'cat-main': 'Indian Main Course',
    'cat-chinese': 'Chinese', 'cat-south-indian': 'South Indian',
    'cat-pizza': 'Pizza & Burger', 'cat-burger': 'Pizza & Burger', 'cat-pasta': 'Pizza & Burger',
    'cat-biryani': 'Biryani & Rice', 'cat-breads': 'Breads', 'cat-beverages': 'Beverages',
    'cat-cold-drinks': 'Beverages', 'cat-coffee': 'Beverages', 'cat-desserts': 'Desserts', 'cat-combos': 'Combos',
  };
  const menuIds = new Map<string, string>();
  for (const [index, [name, category, basePrice, isVeg, description, preparationTime]] of catalog.entries()) {
    const keyword = name.toLowerCase().replace(/[^a-z0-9]+/g, ',').replace(/^,|,$/g, '');
    const existing = await prisma.menuItem.findFirst({ where: { name } });
    const image = existing?.image || `https://loremflickr.com/640/480/indianfood,${keyword}?lock=${index + 100}`;
    const data = {
      categoryId: categoryIds.get(category)!, description, basePrice, taxRate: 5,
      isVeg, preparationTime, image, sortOrder: index + 1,
    };
    const item = existing
      ? await prisma.menuItem.update({ where: { id: existing.id }, data: {
          ...(legacyCategoryMap[existing.categoryId] ? { categoryId: categoryIds.get(legacyCategoryMap[existing.categoryId]) } : {}),
          ...(existing.description ? {} : { description }),
          ...(existing.image ? {} : { image }),
        } })
      : await prisma.menuItem.create({ data: { id: `demo-menu-${String(index + 1).padStart(3, '0')}`, name, ...data } });
    menuIds.set(name, item.id);
  }

  const unillustrated = await prisma.menuItem.findMany({ where: { image: null }, select: { id: true, name: true } });
  for (const [index, item] of unillustrated.entries()) {
    const keyword = item.name.toLowerCase().replace(/[^a-z0-9]+/g, ',').replace(/^,|,$/g, '');
    await prisma.menuItem.update({
      where: { id: item.id },
      data: { image: `https://loremflickr.com/640/480/indianfood,${keyword}?lock=${index + 1000}` },
    });
  }

  const demoCustomers = [
    ['Aarav Sharma', '9876501001'], ['Diya Patel', '9876501002'], ['Kabir Mehta', '9876501003'],
    ['Ananya Iyer', '9876501004'], ['Rohan Kapoor', '9876501005'], ['Meera Nair', '9876501006'],
    ['Arjun Rao', '9876501007'], ['Sana Khan', '9876501008'], ['Vivaan Shah', '9876501009'],
    ['Aisha Verma', '9876501010'], ['Ishaan Gupta', '9876501011'], ['Myra Joshi', '9876501012'],
    ['Reyansh Das', '9876501013'], ['Tara Menon', '9876501014'], ['Aditya Bose', '9876501015'],
  ] as const;
  const customers = [];
  for (const [index, [name, phone]] of demoCustomers.entries()) {
    customers.push(await prisma.customer.upsert({
      where: { phone }, update: {},
      create: { name, phone, email: `demo.customer.${index + 1}@example.com`, membershipTier: index % 4 === 0 ? 'SILVER' : 'BRONZE' },
    }));
  }

  const suppliers = [
    { id: 'demo-supplier-produce', name: 'Fresh Farms Produce', phone: '+91-9000000101', email: 'produce@example.com' },
    { id: 'demo-supplier-dairy', name: 'Dairy Valley Foods', phone: '+91-9000000102', email: 'dairy@example.com' },
    { id: 'demo-supplier-protein', name: 'City Protein Market', phone: '+91-9000000103', email: 'protein@example.com' },
  ];
  for (const supplier of suppliers) await prisma.supplier.upsert({ where: { id: supplier.id }, update: {}, create: supplier });

  const stock = [
    ['Rice', 'kg', 38, 20, 72, 'demo-supplier-produce'], ['Wheat Flour', 'kg', 22, 15, 48, 'demo-supplier-produce'],
    ['Paneer', 'kg', 7, 10, 360, 'demo-supplier-dairy'], ['Milk', 'litre', 24, 12, 62, 'demo-supplier-dairy'],
    ['Butter', 'kg', 5, 6, 510, 'demo-supplier-dairy'], ['Cheese', 'kg', 8, 5, 420, 'demo-supplier-dairy'],
    ['Potatoes', 'kg', 35, 15, 34, 'demo-supplier-produce'], ['Onions', 'kg', 19, 12, 42, 'demo-supplier-produce'],
    ['Tomatoes', 'kg', 9, 12, 46, 'demo-supplier-produce'], ['Cooking Oil', 'litre', 18, 10, 155, 'demo-supplier-produce'],
    ['Spices', 'kg', 4, 5, 680, 'demo-supplier-produce'], ['Chicken', 'kg', 6, 10, 285, 'demo-supplier-protein'],
  ] as const;
  const materialIds = new Map<string, string>();
  for (const [index, [name, unit, currentStock, minStock, costPerUnit, supplierId]] of stock.entries()) {
    const id = `demo-stock-${String(index + 1).padStart(3, '0')}`;
    const material = await prisma.rawMaterial.upsert({
      where: { id }, update: {},
      create: { id, name, unit, currentStock, minStock, costPerUnit, supplierId },
    });
    materialIds.set(name, material.id);
  }

  const recipes: [string, string, number][] = [
    ['Paneer Butter Masala', 'Paneer', 0.2], ['Shahi Paneer', 'Paneer', 0.2], ['Kadai Paneer', 'Paneer', 0.2],
    ['Butter Chicken', 'Chicken', 0.25], ['Chicken Curry', 'Chicken', 0.25], ['Chicken Biryani', 'Rice', 0.18],
    ['Chicken Biryani', 'Chicken', 0.22], ['Veg Biryani', 'Rice', 0.18], ['Masala Dosa', 'Potatoes', 0.12],
    ['Butter Naan', 'Wheat Flour', 0.12], ['Garlic Naan', 'Wheat Flour', 0.12], ['Cheese Pizza', 'Cheese', 0.15],
  ];
  for (const [name, materialName, quantity] of recipes) {
    const menuItemId = menuIds.get(name) ?? (await prisma.menuItem.findFirst({ where: { name }, select: { id: true } }))?.id;
    const rawMaterialId = materialIds.get(materialName);
    if (menuItemId && rawMaterialId) await prisma.recipeItem.upsert({
      where: { menuItemId_rawMaterialId: { menuItemId, rawMaterialId } },
      update: { quantity }, create: { menuItemId, rawMaterialId, quantity },
    });
  }

  const staff = [
    { name: 'Priya Nair', email: 'demo.waiter@restaurant.com', role: 'WAITER' as const, code: 'DEMO-EMP-01', title: 'Senior Waiter', department: 'Front of House', salary: 28000 },
    { name: 'Rahul Das', email: 'demo.chef@restaurant.com', role: 'KITCHEN_STAFF' as const, code: 'DEMO-EMP-02', title: 'Sous Chef', department: 'Kitchen', salary: 36000 },
    { name: 'Neha Rao', email: 'demo.cashier@restaurant.com', role: 'CASHIER' as const, code: 'DEMO-EMP-03', title: 'Cashier', department: 'Front of House', salary: 26000 },
  ];
  const staffUsers = [];
  for (const person of staff) {
    const user = await prisma.user.upsert({
      where: { email: person.email }, update: {},
      create: { name: person.name, email: person.email, passwordHash: await bcrypt.hash('Staff@123', 12), role: person.role, branchId },
    });
    await prisma.employee.upsert({
      where: { userId: user.id }, update: {},
      create: { userId: user.id, branchId, employeeCode: person.code, designation: person.title, department: person.department, salary: person.salary, joinedAt: new Date('2025-01-15T00:00:00.000Z') },
    });
    staffUsers.push(user);
  }

  const sampleOrders = [
    ['Paneer Butter Masala', 'Garlic Naan'], ['Chicken Biryani', 'Fresh Lime Soda'], ['Masala Dosa', 'Masala Chai'],
    ['Cheese Pizza', 'French Fries'], ['Dal Makhani', 'Butter Naan'], ['Chicken Tikka', 'Butter Chicken'],
    ['Veg Biryani', 'Gulab Jamun'], ['Hakka Noodles', 'Veg Manchurian'], ['Shahi Paneer', 'Tandoori Roti'],
    ['Chicken Curry', 'Steamed Rice'], ['Chilli Paneer', 'Fried Rice'], ['Idli Sambhar', 'Cold Coffee'],
    ['Kadai Paneer', 'Lachha Paratha'], ['Chicken Burger', 'French Fries'], ['Dal Tadka', 'Butter Naan'],
    ['Paneer Tikka', 'Mango Lassi'], ['Chicken Hakka Noodles', 'Gulab Jamun'], ['Uttapam', 'Medu Vada'],
    ['Palak Paneer', 'Steamed Rice'], ['Paneer Dinner Combo'],
  ];
  const orderStatuses = ['COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'PENDING', 'PREPARING', 'READY', 'SERVED', 'PENDING'] as const;
  const kotStatuses = ['DELIVERED', 'DELIVERED', 'DELIVERED', 'DELIVERED', 'DELIVERED', 'DELIVERED', 'DELIVERED', 'DELIVERED', 'DELIVERED', 'DELIVERED', 'DELIVERED', 'DELIVERED', 'DELIVERED', 'DELIVERED', 'DELIVERED', 'PENDING', 'PREPARING', 'READY', 'READY', 'PENDING'] as const;
  for (let index = 0; index < sampleOrders.length; index++) {
    const id = `demo-order-${String(index + 1).padStart(3, '0')}`;
    const status = orderStatuses[index];
    const tableId = index < 15 ? `table-${String(index + 1).padStart(3, '0')}` : undefined;
    const createdAt = new Date(Date.now() - (index + 1) * 90 * 60 * 1000);
    const itemRows = [];
    let subtotal = 0;
    let taxAmount = 0;
    for (const itemName of sampleOrders[index]) {
      const item = await prisma.menuItem.findFirst({ where: { name: itemName } });
      if (!item) continue;
      const unitPrice = Number(item.basePrice);
      const taxRate = Number(item.taxRate);
      const quantity = index % 3 === 0 ? 2 : 1;
      const lineTax = unitPrice * quantity * taxRate / 100;
      const totalPrice = unitPrice * quantity + lineTax;
      subtotal += unitPrice * quantity;
      taxAmount += lineTax;
      itemRows.push({ menuItemId: item.id, quantity, unitPrice, taxRate, taxAmount: lineTax, totalPrice, kotStatus: kotStatuses[index] });
    }
    const totalAmount = subtotal + taxAmount;
    await prisma.order.upsert({
      where: { id }, update: {},
      create: {
        id, branchId, tableId, customerId: customers[index % customers.length].id,
        userId: staffUsers[index % staffUsers.length].id, orderNumber: `DEMO-${String(index + 1).padStart(4, '0')}`,
        type: tableId ? 'DINE_IN' : 'TAKEAWAY', status, guestCount: 2,
        subtotal, taxAmount, totalAmount, createdAt,
        items: { create: itemRows },
        kots: { create: { kotNumber: `DEMO-KOT-${String(index + 1).padStart(4, '0')}`, status: kotStatuses[index], createdAt } },
        bill: { create: {
          billNumber: `DEMO-BILL-${String(index + 1).padStart(4, '0')}`, subtotal,
          cgst: taxAmount / 2, sgst: taxAmount / 2, totalAmount,
          paidAmount: status === 'COMPLETED' ? totalAmount : 0,
          status: status === 'COMPLETED' ? 'PAID' : 'PENDING', createdAt,
          payments: status === 'COMPLETED' ? { create: { method: index % 2 === 0 ? 'UPI' : 'CASH', amount: totalAmount } } : undefined,
        } },
      },
    });
  }

}
