import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Business
  const business = await prisma.business.upsert({
    where: { id: 'business-1' },
    update: {},
    create: {
      id: 'business-1',
      name: 'Foodics Demo Restaurant',
      currency: 'SAR',
      taxRate: 15,
    },
  });

  // Branch
  const branch = await prisma.branch.upsert({
    where: { id: 'branch-1' },
    update: {},
    create: {
      id: 'branch-1',
      businessId: business.id,
      name: 'Main Branch',
      address: 'Riyadh, Saudi Arabia',
      phone: '+966-11-000-0000',
      timezone: 'Asia/Riyadh',
    },
  });

  // Owner user
  const passwordHash = await bcrypt.hash('admin123', 10);
  await prisma.user.upsert({
    where: { email: 'admin@foodics.demo' },
    update: {},
    create: {
      businessId: business.id,
      branchId: branch.id,
      name: 'Admin Owner',
      email: 'admin@foodics.demo',
      passwordHash,
      role: UserRole.OWNER,
    },
  });

  // Cashier user
  const cashierHash = await bcrypt.hash('cashier123', 10);
  await prisma.user.upsert({
    where: { email: 'cashier@foodics.demo' },
    update: {},
    create: {
      businessId: business.id,
      branchId: branch.id,
      name: 'Demo Cashier',
      email: 'cashier@foodics.demo',
      passwordHash: cashierHash,
      role: UserRole.CASHIER,
    },
  });

  // Kitchen user
  const kitchenHash = await bcrypt.hash('kitchen123', 10);
  await prisma.user.upsert({
    where: { email: 'kitchen@foodics.demo' },
    update: {},
    create: {
      businessId: business.id,
      branchId: branch.id,
      name: 'Kitchen Staff',
      email: 'kitchen@foodics.demo',
      passwordHash: kitchenHash,
      role: UserRole.KITCHEN,
    },
  });

  // Categories
  const burgers = await prisma.category.upsert({
    where: { id: 'cat-burgers' },
    update: {},
    create: { id: 'cat-burgers', name: 'Burgers', sortOrder: 1 },
  });
  const beverages = await prisma.category.upsert({
    where: { id: 'cat-beverages' },
    update: {},
    create: { id: 'cat-beverages', name: 'Beverages', sortOrder: 2 },
  });
  const sides = await prisma.category.upsert({
    where: { id: 'cat-sides' },
    update: {},
    create: { id: 'cat-sides', name: 'Sides', sortOrder: 3 },
  });
  const desserts = await prisma.category.upsert({
    where: { id: 'cat-desserts' },
    update: {},
    create: { id: 'cat-desserts', name: 'Desserts', sortOrder: 4 },
  });

  // Modifier groups
  const sizeGroup = await prisma.modifierGroup.upsert({
    where: { id: 'mg-size' },
    update: {},
    create: {
      id: 'mg-size',
      name: 'Choose Size',
      minSelect: 1,
      maxSelect: 1,
      modifiers: {
        createMany: {
          skipDuplicates: true,
          data: [
            { id: 'mod-small', name: 'Small', priceDelta: -5 },
            { id: 'mod-medium', name: 'Medium', priceDelta: 0 },
            { id: 'mod-large', name: 'Large', priceDelta: 7 },
          ],
        },
      },
    },
  });

  const extrasGroup = await prisma.modifierGroup.upsert({
    where: { id: 'mg-extras' },
    update: {},
    create: {
      id: 'mg-extras',
      name: 'Add Extras',
      minSelect: 0,
      maxSelect: 3,
      modifiers: {
        createMany: {
          skipDuplicates: true,
          data: [
            { id: 'mod-cheese', name: 'Extra Cheese', priceDelta: 3 },
            { id: 'mod-bacon', name: 'Bacon', priceDelta: 5 },
            { id: 'mod-avocado', name: 'Avocado', priceDelta: 8 },
          ],
        },
      },
    },
  });

  // Products
  await prisma.product.upsert({
    where: { sku: 'BRG-001' },
    update: {},
    create: {
      id: 'prod-classic-burger',
      categoryId: burgers.id,
      name: 'Classic Burger',
      sku: 'BRG-001',
      price: 35,
      cost: 12,
      modifierGroups: {
        create: [
          { modifierGroupId: sizeGroup.id },
          { modifierGroupId: extrasGroup.id },
        ],
      },
    },
  });

  await prisma.product.upsert({
    where: { sku: 'BRG-002' },
    update: {},
    create: {
      categoryId: burgers.id,
      name: 'Crispy Chicken Burger',
      sku: 'BRG-002',
      price: 38,
      cost: 14,
      modifierGroups: {
        create: [{ modifierGroupId: extrasGroup.id }],
      },
    },
  });

  await prisma.product.upsert({
    where: { sku: 'BEV-001' },
    update: {},
    create: {
      categoryId: beverages.id,
      name: 'Soft Drink',
      sku: 'BEV-001',
      price: 10,
      cost: 2,
      modifierGroups: {
        create: [{ modifierGroupId: sizeGroup.id }],
      },
    },
  });

  await prisma.product.upsert({
    where: { sku: 'BEV-002' },
    update: {},
    create: {
      categoryId: beverages.id,
      name: 'Fresh Juice',
      sku: 'BEV-002',
      price: 18,
      cost: 5,
    },
  });

  await prisma.product.upsert({
    where: { sku: 'SID-001' },
    update: {},
    create: {
      categoryId: sides.id,
      name: 'French Fries',
      sku: 'SID-001',
      price: 18,
      cost: 4,
      modifierGroups: {
        create: [{ modifierGroupId: sizeGroup.id }],
      },
    },
  });

  await prisma.product.upsert({
    where: { sku: 'SID-002' },
    update: {},
    create: {
      categoryId: sides.id,
      name: 'Onion Rings',
      sku: 'SID-002',
      price: 20,
      cost: 5,
    },
  });

  await prisma.product.upsert({
    where: { sku: 'DES-001' },
    update: {},
    create: {
      categoryId: desserts.id,
      name: 'Chocolate Lava Cake',
      sku: 'DES-001',
      price: 25,
      cost: 8,
    },
  });

  // Table sections
  const indoor = await prisma.tableSection.upsert({
    where: { id: 'sec-indoor' },
    update: {},
    create: { id: 'sec-indoor', branchId: branch.id, name: 'Indoor' },
  });

  const outdoor = await prisma.tableSection.upsert({
    where: { id: 'sec-outdoor' },
    update: {},
    create: { id: 'sec-outdoor', branchId: branch.id, name: 'Outdoor' },
  });

  // Tables
  for (let i = 1; i <= 8; i++) {
    await prisma.table.upsert({
      where: { id: `table-indoor-${i}` },
      update: {},
      create: {
        id: `table-indoor-${i}`,
        sectionId: indoor.id,
        name: `T${i}`,
        capacity: i <= 4 ? 2 : 4,
      },
    });
  }

  for (let i = 1; i <= 4; i++) {
    await prisma.table.upsert({
      where: { id: `table-outdoor-${i}` },
      update: {},
      create: {
        id: `table-outdoor-${i}`,
        sectionId: outdoor.id,
        name: `O${i}`,
        capacity: 4,
      },
    });
  }

  // Ingredients
  await prisma.ingredient.upsert({
    where: { id: 'ing-beef' },
    update: {},
    create: {
      id: 'ing-beef',
      name: 'Ground Beef',
      unit: 'KG',
      currentStock: 20,
      lowStockAlert: 5,
    },
  });

  await prisma.ingredient.upsert({
    where: { id: 'ing-bun' },
    update: {},
    create: {
      id: 'ing-bun',
      name: 'Burger Bun',
      unit: 'PIECE',
      currentStock: 100,
      lowStockAlert: 20,
    },
  });

  await prisma.ingredient.upsert({
    where: { id: 'ing-potato' },
    update: {},
    create: {
      id: 'ing-potato',
      name: 'Potatoes',
      unit: 'KG',
      currentStock: 15,
      lowStockAlert: 3,
    },
  });

  // Recipes
  const classicBurger = await prisma.product.findUnique({ where: { sku: 'BRG-001' } });
  const frenchFries = await prisma.product.findUnique({ where: { sku: 'SID-001' } });

  if (classicBurger) {
    await prisma.recipe.upsert({
      where: { productId_ingredientId: { productId: classicBurger.id, ingredientId: 'ing-beef' } },
      update: {},
      create: { productId: classicBurger.id, ingredientId: 'ing-beef', quantityUsed: 0.2 },
    });
    await prisma.recipe.upsert({
      where: { productId_ingredientId: { productId: classicBurger.id, ingredientId: 'ing-bun' } },
      update: {},
      create: { productId: classicBurger.id, ingredientId: 'ing-bun', quantityUsed: 1 },
    });
  }

  if (frenchFries) {
    await prisma.recipe.upsert({
      where: { productId_ingredientId: { productId: frenchFries.id, ingredientId: 'ing-potato' } },
      update: {},
      create: { productId: frenchFries.id, ingredientId: 'ing-potato', quantityUsed: 0.25 },
    });
  }

  console.log('✅ Seed completed!');
  console.log('📧 Login credentials:');
  console.log('   Owner:   admin@foodics.demo    / admin123');
  console.log('   Cashier: cashier@foodics.demo  / cashier123');
  console.log('   Kitchen: kitchen@foodics.demo  / kitchen123');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
