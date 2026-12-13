const router = require('express').Router();
const prisma = require('../config/db');
const { requireAuth, requireRole } = require('../middlewares/auth');
const { upload, compressImage } = require('../middlewares/upload');

router.get('/my-journeys', requireAuth, async (req, res) => {
  res.json(await prisma.cropJourney.findMany({
    where: { userId: req.user.id },
    include: { farm: { select: { name: true, address: true, provinceCode: true } }, logs: { orderBy: { createdAt: 'desc' } } },
    orderBy: { createdAt: 'desc' },
  }));
});

router.post('/:id/logs', requireAuth, requireRole('FARMER', 'ADMIN'), upload.single('photo'), compressImage, async (req, res) => {
  const j = await prisma.cropJourney.findUnique({ where: { id: req.params.id }, include: { farm: true } });
  if (!j || j.farm.ownerId !== req.user.id) return res.status(403).json({ message: 'Không có quyền' });
  const [log] = await prisma.$transaction([
    prisma.journeyLog.create({ data: { journeyId: j.id, loggedBy: req.user.id, stage: req.body.stage || j.currentStage, note: req.body.note || '', photoUrl: req.savedImageUrl || '' } }),
    prisma.cropJourney.update({ where: { id: j.id }, data: { currentStage: req.body.stage || j.currentStage, ...(req.body.deliveryStatus && { deliveryStatus: req.body.deliveryStatus }) } }),
  ]);
  res.status(201).json(log);
});

module.exports = router;