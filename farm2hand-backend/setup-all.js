const fs = require('fs');
const path = require('path');

const files = {
  'prisma/seed.js': `require('dotenv').config();
const bcrypt = require('bcryptjs');
const prisma = require('../src/config/db');

async function main() {
  const passHash = await bcrypt.hash('123456', 10);

  const farmer = await prisma.user.upsert({
    where: { email: 'chuvuon@farm2hand.vn' },
    update: {},
    create: {
      email: 'chuvuon@farm2hand.vn',
      passwordHash: passHash,
      fullName: 'Bác Sơn Hợi (Chủ Vườn)',
      phone: '0912345678',
      role: 'FARMER',
    },
  });

  await prisma.user.upsert({
    where: { email: 'khachhang@farm2hand.vn' },
    update: {},
    create: {
      email: 'khachhang@farm2hand.vn',
      passwordHash: passHash,
      fullName: 'Nguyễn Minh Anh',
      phone: '0987654321',
      role: 'GUEST',
    },
  });

  await prisma.province.createMany({
    data: [
      { code: 'HD', name: 'Hải Dương', region: 'Đồng bằng sông Hồng', isActive: true },
      { code: 'HP', name: 'Hải Phòng', region: 'Đồng bằng sông Hồng', isActive: true },
    ],
    skipDuplicates: true,
  });

  const farm = await prisma.farm.upsert({
    where: { slug: 'vuon-vai-thieu-ong-son-hoi' },
    update: {},
    create: {
      ownerId: farmer.id,
      provinceCode: 'HD',
      name: 'Vườn Vải Thiều Sinh Thái Ông Sơn Hợi',
      slug: 'vuon-vai-thieu-ong-son-hoi',
      cropType: 'Vải thiều Thanh Hà',
      seasonMonths: [5, 6],
      address: 'Thanh Sơn, Thanh Hà, Hải Dương',
      allergyWarning: 'Khu vực vườn có trồng xen lạc đỏ và nuôi ong lấy mật tự nhiên.',
      description: 'Trải nghiệm tự tay thu hái vải thiều chuẩn VietGAP và nhận nuôi cây vải theo mùa.',
      images: [],
      packages: {
        create: [
          {
            title: '1 Ngày Làm Nông Dân & Nhận Nuôi Cây Vải',
            durationHours: 6,
            priceAdult: 350000,
            priceChild: 180000,
            includes: ['Vé vào vườn & dụng cụ thu hái', 'Bữa trưa cơm quê đặc sản', 'Gắn thẻ tên 1 cây vải & nhận 5kg quả cuối vụ'],
            hasJourney: true,
          },
        ],
      },
    },
  });

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);

  await prisma.farmSlot.upsert({
    where: { farmId_date_startTime: { farmId: farm.id, date: tomorrow, startTime: '08:00' } },
    update: {},
    create: { farmId: farm.id, date: tomorrow, startTime: '08:00', endTime: '15:00', capacity: 20 },
  });

  console.log('Seed dữ liệu Farm2hand thành công!');
}

main().catch(console.error).finally(() => prisma.$disconnect());`,

  'src/config/db.js': `const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
module.exports = prisma;`,

  'src/middlewares/auth.js': `const jwt = require('jsonwebtoken');

const requireAuth = (req, res, next) => {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) return res.status(401).json({ message: 'Vui lòng đăng nhập' });
  try {
    req.user = jwt.verify(h.split(' ')[1], process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: 'Token không hợp lệ hoặc đã hết hạn' });
  }
};

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ message: 'Không có quyền truy cập' });
  next();
};

module.exports = { requireAuth, requireRole };`,

  'src/middlewares/upload.js': `const multer = require('multer');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const dir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const compressImage = async (req, res, next) => {
  if (!req.file) return next();
  const name = \`\${Date.now()}-\${Math.round(Math.random() * 1e6)}.webp\`;
  await sharp(req.file.buffer).resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 80 }).toFile(path.join(dir, name));
  req.savedImageUrl = \`/uploads/\${name}\`;
  next();
};

module.exports = { upload, compressImage };`,

  'src/routes/auth.routes.js': `const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/db');
const { requireAuth } = require('../middlewares/auth');

router.post('/register', async (req, res) => {
  try {
    const { email, password, fullName, phone, role } = req.body;
    if (!email || !password || !fullName) return res.status(400).json({ message: 'Thiếu thông tin bắt buộc' });
    if (await prisma.user.findUnique({ where: { email } })) return res.status(400).json({ message: 'Email đã tồn tại' });
    const user = await prisma.user.create({
      data: { email, passwordHash: await bcrypt.hash(password, 10), fullName, phone, role: role === 'FARMER' ? 'FARMER' : 'GUEST' },
      select: { id: true, email: true, fullName: true, phone: true, role: true },
    });
    const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ user, token });
  } catch (e) { res.status(500).json({ message: e.message }); }
});

router.post('/login', async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { email: req.body.email } });
    if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) return res.status(401).json({ message: 'Sai tài khoản hoặc mật khẩu' });
    const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
    const { passwordHash, ...safeUser } = user;
    res.json({ user: safeUser, token });
  } catch (e) { res.status(500).json({ message: e.message }); }
});

router.get('/me', requireAuth, async (req, res) => {
  res.json(await prisma.user.findUnique({ where: { id: req.user.id }, select: { id: true, email: true, fullName: true, phone: true, role: true, avatarUrl: true } }));
});

module.exports = router;`,

  'src/routes/farm.routes.js': `const router = require('express').Router();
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

module.exports = router;`,

  'src/routes/booking.routes.js': `const router = require('express').Router();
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
          bookingCode: \`F2H\${Date.now().toString().slice(-6)}\`,
          userId: req.user.id, farmId, slotId, packageId,
          guestsAdult: Number(guestsAdult), guestsChild: Number(guestsChild),
          totalAmount: pkg.priceAdult * guestsAdult + pkg.priceChild * guestsChild,
          note, expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        },
        include: { farm: true, slot: true, package: true },
      });
    });
    const qrUrl = \`https://img.vietqr.io/image/MB-0987654321-compact2.png?amount=\${booking.totalAmount}&addInfo=\${booking.bookingCode}\`;
    res.status(201).json({ booking, qrUrl });
  } catch (e) { res.status(400).json({ message: e.message }); }
});

module.exports = router;`,

  'src/routes/payment.routes.js': `const router = require('express').Router();
const prisma = require('../config/db');

router.post('/webhook', async (req, res) => {
  if (req.headers['authorization'] !== \`Apikey \${process.env.PAYMENT_WEBHOOK_SECRET}\`) return res.status(401).json({ message: 'Unauthorized' });
  const match = req.body.content?.match(/F2H\\d{6}/);
  if (!match) return res.json({ received: true });

  try {
    await prisma.$transaction(async (tx) => {
      const b = await tx.booking.findUnique({ where: { bookingCode: match[0] }, include: { package: true, farm: true } });
      if (!b || b.paymentStatus === 'PAID' || req.body.transferAmount < b.totalAmount) return;
      await tx.booking.update({ where: { id: b.id }, data: { paymentStatus: 'PAID', bookingStatus: 'CONFIRMED' } });
      if (b.package.hasJourney) {
        await tx.cropJourney.create({
          data: { bookingId: b.id, userId: b.userId, farmId: b.farmId, plantName: b.farm.cropType, treeCode: \`\${b.farm.provinceCode}-\${Math.floor(100 + Math.random() * 900)}\` },
        });
      }
    });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ message: e.message }); }
});

module.exports = router;`,

  'src/routes/journey.routes.js': `const router = require('express').Router();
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

module.exports = router;`,

  'src/jobs/expireBookings.js': `const cron = require('node-cron');
const prisma = require('../config/db');

cron.schedule('*/2 * * * *', async () => {
  const expired = await prisma.booking.findMany({ where: { paymentStatus: 'PENDING', expiresAt: { lt: new Date() } } });
  for (const b of expired) {
    await prisma.$transaction([
      prisma.booking.update({ where: { id: b.id }, data: { paymentStatus: 'CANCELLED', bookingStatus: 'CANCELLED' } }),
      prisma.farmSlot.update({ where: { id: b.slotId }, data: { bookedCount: { decrement: b.guestsAdult + b.guestsChild }, status: 'OPEN' } }),
    ]);
  }
});`,

  'src/app.js': `require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');

require('./jobs/expireBookings');

const app = express();
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({ origin: process.env.CLIENT_URL || '*', credentials: true }));
app.use(morgan('dev'));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/farms', require('./routes/farm.routes'));
app.use('/api/bookings', require('./routes/booking.routes'));
app.use('/api/journeys', require('./routes/journey.routes'));
app.use('/api/payments', require('./routes/payment.routes'));

app.listen(process.env.PORT || 5000, () => console.log('Farm2hand Backend running on port', process.env.PORT || 5000));`
};

for (const [relPath, content] of Object.entries(files)) {
  const fullPath = path.join(__dirname, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, 'utf8');
  console.log('Created:', relPath);
}