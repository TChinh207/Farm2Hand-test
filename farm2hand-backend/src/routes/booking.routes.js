const router = require('express').Router();
const prisma = require('../config/db');
const { requireAuth } = require('../middlewares/auth');

router.post('/', requireAuth, async (req, res) => {
  const { farmId, slotId, packageId, guestsAdult, guestsChild = 0, note } = req.body;
  const total = Number(guestsAdult) + Number(guestsChild);
  if (total <= 0) return res.status(400).json({ message: 'Số khách phải > 0' });

  try {
    const booking = await prisma.$transaction(async (tx) => {
      const slot = await tx.farmSlot.findUnique({ where: { id: slotId } });
      if (!slot || slot.farmId !== farmId || slot.status !== 'OPEN' || slot.capacity - slot.bookedCount < total) throw new Error('Hết chỗ hoặc khung giờ không hợp lệ');
      const pkg = await tx.tourPackage.findUnique({ where: { id: packageId } });
      if (!pkg) throw new Error('Gói tour không tồn tại');

      const newCount = slot.bookedCount + total;
      await tx.farmSlot.update({ where: { id: slotId }, data: { bookedCount: newCount, status: newCount >= slot.capacity ? 'FULL' : 'OPEN' } });

      return tx.booking.create({
        data: {
          bookingCode: `F2H${Date.now().toString().slice(-6)}`,
          userId: req.user.id, farmId, slotId, packageId,
          guestsAdult: Number(guestsAdult), guestsChild: Number(guestsChild),
          totalAmount: pkg.priceAdult * guestsAdult + pkg.priceChild * guestsChild,
          note, expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        },
        include: { farm: true, slot: true, package: true },
      });
    });
    const qrUrl = `https://img.vietqr.io/image/MB-0987654321-compact2.png?amount=${booking.totalAmount}&addInfo=${booking.bookingCode}`;
    res.status(201).json({ booking, qrUrl });
  } catch (e) { res.status(400).json({ message: e.message }); }
});

module.exports = router;