const cron = require('node-cron');
const prisma = require('../config/db');

cron.schedule('*/2 * * * *', async () => {
  const expired = await prisma.booking.findMany({ where: { paymentStatus: 'PENDING', expiresAt: { lt: new Date() } } });
  for (const b of expired) {
    await prisma.$transaction([
      prisma.booking.update({ where: { id: b.id }, data: { paymentStatus: 'CANCELLED', bookingStatus: 'CANCELLED' } }),
      prisma.farmSlot.update({ where: { id: b.slotId }, data: { bookedCount: { decrement: b.guestsAdult + b.guestsChild }, status: 'OPEN' } }),
    ]);
  }
});