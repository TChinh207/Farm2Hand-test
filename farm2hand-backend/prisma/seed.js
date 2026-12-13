require('dotenv').config();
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

main().catch(console.error).finally(() => prisma.$disconnect());