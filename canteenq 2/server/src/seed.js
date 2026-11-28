import './config.js'; // must stay first
import mongoose from 'mongoose';
import MenuItem from './models/MenuItem.js';
import User from './models/User.js';

const accounts = [
  { name: 'Canteen Admin', email: 'admin@canteenq.local', password: 'Admin@123', role: 'admin' },
  { name: 'Canteen Staff', email: 'staff@canteenq.local', password: 'Staff@123', role: 'staff' },
  { name: 'Demo Student', email: 'student@canteenq.local', password: 'Student@123', role: 'student' },
];

const menu = [
  { name: 'Veg Sandwich', category: 'Snacks', price: 40, description: 'Grilled, with green chutney' },
  { name: 'Samosa (2 pcs)', category: 'Snacks', price: 20, description: 'Crisp, with tamarind chutney' },
  { name: 'Maggi', category: 'Snacks', price: 35, description: 'Masala style' },
  { name: 'Paneer Roll', category: 'Snacks', price: 70, description: 'Paneer tikka in a rumali roll' },
  { name: 'Masala Dosa', category: 'Meals', price: 60, description: 'With sambar and two chutneys' },
  { name: 'Chole Bhature', category: 'Meals', price: 70, description: 'Two bhature with chole' },
  { name: 'Veg Thali', category: 'Meals', price: 90, description: 'Dal, sabzi, rice, 3 rotis, salad' },
  { name: 'Masala Chai', category: 'Drinks', price: 15, description: 'Fresh, with ginger' },
  { name: 'Cold Coffee', category: 'Drinks', price: 50, description: 'Thick and chilled' },
  { name: 'Fresh Lime Soda', category: 'Drinks', price: 30, description: 'Sweet or salted' },
  { name: 'Brownie', category: 'Desserts', price: 45, description: 'Warm chocolate brownie' },
];

try {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });

  for (const account of accounts) {
    if (await User.exists({ email: account.email })) {
      console.log(`Skipped (already exists): ${account.email}`);
    } else {
      await User.create(account);
      console.log(`Created ${account.role}: ${account.email} / ${account.password}`);
    }
  }

  if ((await MenuItem.countDocuments()) === 0) {
    await MenuItem.insertMany(menu);
    console.log(`Added ${menu.length} menu items`);
  } else {
    console.log('Menu already has items, left as it is');
  }
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
