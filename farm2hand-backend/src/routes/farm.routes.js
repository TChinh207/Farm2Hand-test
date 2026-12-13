const router = require('express').Router();
const prisma = require('../config/db');
const { requireAuth, requireRole } = require('../middlewares/auth');

router.get('/provinces', async (_, res) => {
  res.json(await prisma.province.findMany({ include: { _count: { select: { farms: true } } }, orderBy: { name: 'asc' } }));
});

router.get('/', async (req, res) => {
  const { province, q } = req.query;
  const m = new Date().getMonth() + 1;
  const farms = await prisma.farm.findMany({
    where: {
      isActive: true,
      ...(province && { provinceCode: province }),
      ...(q && { OR: [{ name: { contains: q, mode: 'insensitive' } }, { cropType: { contains: q, mode: 'insensitive' } }] }),
    },
    include: { province: true, packages: true },
  });
  res.json(farms.map(f => ({
    ...f,
    isInSeason: f.seasonMonths.includes(m),
    seasonNotice: f.seasonMonths.includes(m) ? 'Đang chính vụ thu hoạch' : 'Trái vụ (đang chăm sóc / ra hoa)',
  })));
});

router.get('/:slug', async (req, res) => {
  const farm = await prisma.farm.findUnique({
    where: { slug: req.params.slug },
    include: { province: true, owner: { select: { fullName: true, phone: true } }, packages: true, slots: { where: { date: { gte: new Date() }, status: 'OPEN' }, orderBy: { date: 'asc' } } },
  });
  if (!farm) return res.status(404).json({ message: 'Không tìm thấy vườn' });
  res.json(farm);
});

router.post('/:farmId/slots', requireAuth, requireRole('FARMER', 'ADMIN'), async (req, res) => {
  try {
    const farm = await prisma.farm.findUnique({ where: { id: req.params.farmId } });
    if (!farm || farm.ownerId !== req.user.id) return res.status(403).json({ message: 'Không có quyền' });
    const slot = await prisma.farmSlot.create({
      data: { farmId: farm.id, date: new Date(req.body.date), startTime: req.body.startTime, endTime: req.body.endTime, capacity: Number(req.body.capacity) },
    });
    res.status(201).json(slot);
  } catch { res.status(400).json({ message: 'Khung giờ trùng hoặc không hợp lệ' }); }
});

module.exports = router;