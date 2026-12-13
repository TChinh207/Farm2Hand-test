const router = require('express').Router();
const prisma = require('../config/db');

router.post('/webhook', async (req, res) => {
  if (req.headers['authorization'] !== `Apikey ${process.env.PAYMENT_WEBHOOK_SECRET}`) return res.status(401).json({ message: 'Unauthorized' });
  const match = req.body.content?.match(/F2H\d{6}/);
  if (!match) return res.json({ received: true });

  try {
    await prisma.$transaction(async (tx) => {
      const b = await tx.booking.findUnique({ where: { bookingCode: match[0] }, include: { package: true, farm: true } });
      if (!b || b.paymentStatus === 'PAID' || req.body.transferAmount < b.totalAmount) return;
      await tx.booking.update({ where: { id: b.id }, data: { paymentStatus: 'PAID', bookingStatus: 'CONFIRMED' } });
      if (b.package.hasJourney) {
        await tx.cropJourney.create({
          data: { bookingId: b.id, userId: b.userId, farmId: b.farmId, plantName: b.farm.cropType, treeCode: `${b.farm.provinceCode}-${Math.floor(100 + Math.random() * 900)}` },
        });
      }
    });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ message: e.message }); }
});

module.exports = router;